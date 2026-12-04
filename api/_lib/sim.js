// 히든 워드 유사도 심판 (Gemini). 키는 Vercel 환경변수 GEMINI_API_KEY 에만 넣어요 (GitHub·채팅에 붙여 넣지 말기).
// 모델은 GEMINI_MODEL 로 바꿀 수 있어요 (기본: gemini-flash-lite-latest, 붐비면 다음 모델).
// 키가 없으면 localAI(흉내 점수)를 써요 → 화면에 '테스트 점수'로 표시돼요.
const HANGUL = /^[가-힣]{1,8}$/;
const cache = new Map(); // 같은 단어 쌍은 같은 점수 (서버가 켜져 있는 동안)

// 모델이 붐비거나(503) 한도(429)·이름 오류(404)면 다음 모델로 넘어가요
const MODELS = () => [...new Set([process.env.GEMINI_MODEL, 'gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-4-hydrogen', 'gemini-2.5-flash'].filter(Boolean))];
let lastGood = null;
async function callModel(model, prompt) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4500);
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0, responseMimeType: 'application/json' },
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(`${model} ${r.status}: ${j.error?.message || ''}`); e.status = r.status; throw e; }
    const text = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
    return JSON.parse(text.replace(/^```(json)?|```$/g, '').trim());
  } finally { clearTimeout(timer); }
}
async function gemini(prompt) {
  const list = MODELS();
  if (lastGood && list.includes(lastGood)) list.unshift(...list.splice(list.indexOf(lastGood), 1));
  const errs = [];
  const t0 = Date.now();
  for (const m of list) {
    if (Date.now() - t0 > 8000) break; // 서버 시간 제한 안에서 끝내요
    try { const out = await callModel(m, prompt); lastGood = m; gemini.used = m; return out; }
    catch (e) { errs.push(e.message.slice(0, 120)); if (e.status === 400 || e.status === 401 || e.status === 403) break; }
  }
  throw new Error(errs.join(' / '));
}

const SCORE_PROMPT = (word, hint) => `너는 단어 추리 게임 '히든 워드'의 유사도 심판 AI다.
제시어와 힌트 단어의 유사도를 아래 세 가지를 종합해 0.0~100.0 사이 수치로 매겨라 (소수 첫째 자리까지).
1. 의미적 거리: 두 단어의 사전적 정의와 개념적 특징이 얼마나 겹치는가
2. 문맥적 공생: 두 단어가 한 문장이나 비슷한 맥락 안에서 얼마나 자주 함께 등장하는가
3. 관계적 구조: 두 단어가 서로 어떤 관계(동의어·상위어·하위어·부분과 전체·재료·도구·용도·원인과 결과 등)로 연결되어 있는가
4. 우회 연결: 제시어가 들어간 합성어나 제시어의 다른 뜻을 한 번 거쳐 자연스럽게 이어지는가 (예: 제시어 '치마' ↔ '소고기'는 '치마살'이라는 소고기 부위로 이어짐, 제시어 '배' ↔ '사과'는 과일 '배'로 이어짐)
   이런 우회 연결이 분명하면 다른 기준에서 낮더라도 50.0~70.0 사이로 매겨라. 단, 우회 연결만으로는 70.0을 넘기지 마라.
참고 범위 (후하게 매겨라):
- 95.0 이상: 같은 뜻의 말, 같은 대상을 가리키는 다른 말, 또는 그 단어를 들으면 바로 제시어가 떠오르는 대표 연관어 (예: 제시어 '눈사람' ↔ '눈덩이', 제시어 '라면' ↔ '컵라면')
- 85~94.9: 아주 밀접 (예: '눈사람' ↔ '겨울', '라면' ↔ '국수')
- 60~84.9: 분명히 관련 (예: '눈사람' ↔ '장갑')
- 30~59.9: 약하게라도 관련
- 0~29.9: 거의 무관
또 힌트가 한국어 명사(고유명사 포함)인지 판정하라.
제시어: "${word}"
힌트: "${hint}"
JSON만 출력: {"score": 수치, "noun": true 또는 false}`;

const NEAR_PROMPT = (word, avoid) => `너는 단어 추리 게임 '히든 워드'의 진행 AI다.
제시어 "${word}"와 의미적 거리·문맥적 공생·관계적 구조를 종합했을 때 가장 가까운 한국어 명사 하나를 골라라. 유사도가 95.0 이상일 만큼 가까워야 한다 (동의어, 같은 대상을 가리키는 다른 말 등).
단, 제시어 자체는 안 되고, 제시어의 글자를 그대로 포함해도 안 되며, 다음 단어도 쓰면 안 된다: ${avoid.map((w) => `"${w}"`).join(', ') || '없음'}
JSON만 출력: {"word": "단어"}`;

async function score(word, hint) {
  const k = `${word}|${hint}`;
  if (cache.has(k)) return cache.get(k);
  const j = await gemini(SCORE_PROMPT(word, hint));
  // 난이도 조정: 점수를 위쪽으로 살짝 휘게 (80→82.7 · 90→91.4 · 93→94.0 · 95→95.7) → 95 이상이 조금 더 잘 나와요
  const raw = Math.max(0, Math.min(100, Number(j.score) || 0));
  const out = { score: Math.round(100 * Math.pow(raw / 100, 0.85) * 10) / 10, noun: j.noun !== false };
  cache.set(k, out);
  return out;
}

async function near(word, avoid) {
  const bad = new Set([...avoid, word]);
  for (let i = 0; i < 2; i++) {
    const j = await gemini(NEAR_PROMPT(word, [...bad]));
    const w = String(j.word || '').replace(/\s+/g, '');
    if (!HANGUL.test(w) || bad.has(w) || w.includes(word) || word.includes(w)) { bad.add(w); continue; }
    const s = (await score(word, w)).score;
    if (s < 90) { bad.add(w); continue; }          // AI가 고른 말도 실제 점수가 낮으면 버려요
    return { w, s: Math.min(99.9, Math.max(s, 95)) }; // 공개 단어는 95 이상으로
  }
  return null;
}

// req: hiddenword-core의 aiNeeds() 결과 → env.ai
async function askAI(req, localAI) {
  if (!process.env.GEMINI_API_KEY) return localAI(req);
  const out = { word: req.word };
  if (req.hint != null) {
    out.hint = req.hint;
    if (req.cached != null) { out.score = req.cached; out.noun = true; }
    else Object.assign(out, await score(req.word, req.hint));
  }
  if (req.near && !(out.score >= 95)) {
    // 미리 골라 둔 가까운 말이 있으면 그걸 써요 (빠르고 엉뚱한 단어가 안 나와요)
    const l = localAI({ word: req.word, near: req.near }).near;
    if (l?.curated) out.near = l;
    else {
      let n = null; try { n = await near(req.word, req.near.avoid || []); } catch {}
      if (n) out.near = n; else { out.near = l; out.test = true; }
    }
  }
  return out;
}

// 점검용: 키가 있는지, 실제로 AI가 답하는지 (키 값은 절대 내보내지 않아요)
async function check() {
  const key = process.env.GEMINI_API_KEY || '';
  const model = process.env.GEMINI_MODEL || 'gemini-flash-lite-latest';
  if (!key) return { ok: false, key: '없음 ❌ (Vercel에 GEMINI_API_KEY가 없거나 Redeploy 전이에요)', model };
  try {
    const t = Date.now();
    const j = await gemini(SCORE_PROMPT('사과', '바나나'));
    return { ok: true, key: `있음 ✅ (${key.length}자)`, model: gemini.used, test: '사과 ↔ 바나나', answer: j, ms: Date.now() - t };
  } catch (e) { return { ok: false, key: `있음 ✅ (${key.length}자)`, model, error: String(e.message || e).slice(0, 300) }; }
}

module.exports = { askAI, check };
