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

const SCORE_PROMPT = (word, hint) => `너는 단어 추리 게임 '히든 워드'의 유사도 심판이다.
정답 단어와 힌트 단어가 얼마나 가까운지 0~100 사이 정수로 매겨라.
기준: 의미가 가까운 정도 40%, 같은 상황·문장에서 함께 쓰이는 정도 30%, 관계(동의어·상위어·하위어·부분·재료·용도 등) 30%.
- 같은 뜻의 말이나 같은 대상을 가리키는 말: 95~100
- 아주 밀접한 연관: 80~94 / 분명히 관련 있음: 50~79 / 약한 관련: 20~49 / 거의 무관: 0~19
또 힌트가 한국어 명사(고유명사 포함)인지 판정하라.
정답: "${word}"
힌트: "${hint}"
JSON만 출력: {"score": 정수, "noun": true 또는 false}`;

const NEAR_PROMPT = (word, avoid) => `너는 단어 추리 게임 '히든 워드'의 진행자다.
정답 단어 "${word}"와 아주 가깝지만(유사도 90~94 정도) 정답 자체나 완전한 동의어는 아닌 한국어 명사 하나를 골라라.
정답의 글자를 그대로 포함하면 안 되고, 다음 단어도 쓰면 안 된다: ${avoid.map((w) => `"${w}"`).join(', ') || '없음'}
JSON만 출력: {"word": "단어"}`;

async function score(word, hint) {
  const k = `${word}|${hint}`;
  if (cache.has(k)) return cache.get(k);
  const j = await gemini(SCORE_PROMPT(word, hint));
  const out = { score: Math.max(0, Math.min(100, Math.round(Number(j.score) || 0))), noun: j.noun !== false };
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
    return { w, s: Math.min(94, Math.max(s, 85)) };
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
    const n = await near(req.word, req.near.avoid || []);
    if (n) out.near = n; else { const l = localAI({ word: req.word, near: req.near }); out.near = l.near; out.test = true; }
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
