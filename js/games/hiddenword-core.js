// 히든 워드 — 서버가 진행 (내 히든 워드는 서버만 알아요)
// 유사도(0~100)는 서버(/api/game)가 AI(Gemini)로 매겨서 env.ai로 넘겨줘요. AI 키가 없거나 테스트 모드면 localAI(흉내 점수)를 써요.
//
// 진행: 2라운드. 라운드마다 모두 한 번씩 출제자.
//  봉투: 색깔 봉투 8개(단어 5개씩) 중 하나를 선플레이어부터 차례로 골라요 (남이 고른 봉투는 못 골라요)
//  고르기: 내 봉투 단어 5개 중 하나를 이번 라운드 제시어(히든 워드)로 (2라운드는 남은 4개 중)
//  힌트(차): 출제자가 한글 명사 힌트를 최대 10개 (힌트마다 유사도 공개). 95 이상이 나오면 바로 끝.
//           95 이상 없이 끝나면 AI가 히든 워드와 가장 가까운 단어(95 이상) 하나를 공개.
//  추리: 출제자 빼고 모두 답을 하나씩 (동시 공개). 맞힌 사람 +1점 → 그 출제자 차례 끝.
//        아무도 못 맞히면 출제자가 1차 1점·2차 2점·3차 3점 → 다음 차 (최대 3차)
//  2라운드는 모든 점수 2배. 시간 안에 힌트를 하나도 안 내거나 답을 안 내면 -1점.
import { HW_WORDS } from './hiddenword-words.js';
import { HW_NEAR } from './hiddenword-near.js';

export const MIN_P = 2, MAX_P = 8;
export const ENVELOPES = 8;
export const MAX_HINTS = 10;
export const STOP_SCORE = 95;
export const STAGES = 3;
export const ENV_MS = 25000, PICK_MS = 40000, HINT_MS = 180000, GUESS_MS = 60000, REVEAL_MS = 7000, RESULT_MS = 5000;
export const rewardsFor = (n) => Array.from({ length: n }, (_, i) => n - i);
export const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const norm = (w) => String(w || '').replace(/\s+/g, '').trim();
export const r1 = (v) => Math.max(0, Math.min(100, Math.round((Number(v) || 0) * 10) / 10)); // 소수 첫째 자리까지
const HANGUL = /^[가-힣]{1,8}$/;

// ── 흉내 점수 (AI가 없을 때·테스트 모드): 글자가 겹치면 높고, 나머지는 단어마다 고정된 낮은 점수 ──
const hash = (str) => { let h = 2166136261; for (const ch of str) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export function localScore(word, hint) {
  word = norm(word); hint = norm(hint);
  if (word === hint) return 100;
  const a = new Set(word), b = new Set(hint);
  const common = [...a].filter((c) => b.has(c)).length;
  const base = 8 + (hash(`${word}|${hint}`) % 550) / 10; // 8.0~62.9
  return r1(Math.min(94.9, base + common * 18));
}
export function localNear(word, avoid = []) {
  const bad = new Set([...avoid.map(norm), norm(word)]);
  // 1) 미리 골라 둔 '아주 가까운 말' (치마 → 스커트·원피스 …)
  const list = (HW_NEAR[word] || []).filter((w) => !bad.has(w) && !w.includes(word) && !word.includes(w));
  if (list.length) return { w: list[0], s: r1(98.5 - (HW_NEAR[word].indexOf(list[0])) * 1.1), curated: true };
  // 2) 목록에 없을 때만 예전 방식 (테스트 표시)
  const pool = HW_WORDS.filter((w) => !bad.has(w) && !w.includes(word) && !word.includes(w));
  const w = pool[hash(word) % pool.length];
  return { w, s: r1(95 + (hash(`${word}~`) % 50) / 10) };
}
export function localAI(req) {
  const out = { word: req.word, test: true };
  if (req.hint != null) { out.hint = norm(req.hint); out.score = localScore(req.word, req.hint); out.noun = true; }
  if (req.near && !(out.score >= STOP_SCORE)) out.near = localNear(req.word, req.near.avoid);
  return out;
}

const setterOf = (s) => s.turnOrder[s.ti];
const stageHints = (s) => s.hints.filter((h) => h.stage === s.stage && !h.near);
const totalHinted = (s) => s.hints.filter((h) => !h.near).map((h) => h.w);

// 서버가 AI에게 물어볼 게 있는지: 힌트 채점 / 힌트 단계가 끝날 때 가까운 단어 공개
export function aiNeeds(s, move, uid, now = Date.now()) {
  if (!s || s.phase !== 'hint') return null;
  const setter = setterOf(s), word = s.hidden[setter];
  const avoid = [...totalHinted(s), word];
  const top = stageHints(s).some((h) => h.s >= STOP_SCORE);
  if (move?.type === 'hint' && uid === setter) {
    const w = norm(move.w);
    if (!HANGUL.test(w)) return null;
    return { word, hint: w, near: stageHints(s).length + 1 >= MAX_HINTS ? { avoid: [...avoid, w] } : null, cached: s.sims?.[`${word}|${w}`] };
  }
  if ((move?.type === 'stop' && uid === setter) || (move?.type === 'tick' && now >= s.deadline)) return top ? null : { word, near: { avoid } };
  return null;
}

export function deal(room) {
  const order = Object.keys(room.players || {}).sort((x, y) => (room.players[x].joinedAt || 0) - (room.players[y].joinedAt || 0));
  if (order.length < MIN_P || order.length > MAX_P) throw new Error(`유사도 게임은 ${MIN_P}~${MAX_P}명이에요`);
  const pool = shuffle(HW_WORDS);
  const envelopes = Array.from({ length: ENVELOPES }, (_, i) => pool.slice(i * 5, i * 5 + 5));
  const turnOrder = shuffle(order);
  return {
    order, round: 1, phase: 'env', deadline: Date.now() + ENV_MS, envTurn: 0, envOf: {},
    envelopes, words: {}, used: {}, picks: {}, hidden: {},
    turnOrder, ti: 0, stage: 1, hints: [], guesses: {},
    scores: Object.fromEntries(order.map((u) => [u, 0])),
    log: [], last: null, sims: {},
  };
}

// 봉투 고르기: 선플레이어(출제 순서 첫 사람)부터 차례로
function takeEnv(s, uid, i, now) {
  const envOf = { ...s.envOf, [uid]: i }, words = { ...s.words, [uid]: s.envelopes[i] };
  const envTurn = s.envTurn + 1;
  const next = { ...s, envOf, words, envTurn, deadline: now + ENV_MS };
  if (envTurn < s.turnOrder.length) return next;
  // 모두 골랐으면 제시어 고르기 (이미 고른 사람은 그대로) → 모두 골랐으면 바로 시작
  const p = { ...next, phase: 'pick', deadline: now + PICK_MS };
  return s.order.every((u) => p.picks[u]) ? finishPick(p, now) : p;
}
const freeEnvs = (s) => Array.from({ length: ENVELOPES }, (_, i) => i).filter((i) => !Object.values(s.envOf).includes(i));

const startTurn = (s, now) => ({ ...s, phase: 'hint', stage: 1, hints: [], guesses: {}, wrongs: [], deadline: now + HINT_MS });

function startRound(s, now) {
  // 2라운드 출제 순서: 점수가 낮은 사람부터
  const turnOrder = [...s.order].sort((a, b) => s.scores[a] - s.scores[b] || Math.random() - 0.5);
  return { ...s, round: 2, phase: 'pick', deadline: now + PICK_MS, picks: {}, hidden: {}, turnOrder, ti: 0, stage: 1, hints: [], guesses: {} };
}

function finishPick(s, now) {
  const picks = { ...s.picks };
  s.order.forEach((u) => { if (!picks[u]) { const left = s.words[u].filter((w) => w !== s.used[u]); picks[u] = left[Math.floor(Math.random() * left.length)]; } });
  return startTurn({ ...s, picks, hidden: { ...picks }, used: s.round === 1 ? { ...picks } : s.used }, now);
}

// 힌트 단계 끝 → 추리 (95 이상이 없으면 AI가 고른 가까운 단어를 공개)
function endHints(s, ai, now) {
  let hints = s.hints, scores = s.scores, log = s.log;
  const setter = setterOf(s);
  if (!stageHints(s).length) { scores = { ...scores, [setter]: scores[setter] - 1 }; log = [...log, { r: s.round, t: `${s.stage}차 힌트를 하나도 안 내서 출제자 -1점`, u: setter }]; }
  if (!stageHints(s).some((h) => h.s >= STOP_SCORE)) {
    const near = ai?.near && ai.word === s.hidden[setter] ? ai.near : localNear(s.hidden[setter], [...totalHinted(s)]);
    hints = [...hints, { w: near.w, s: Math.max(95, r1(near.s)), stage: s.stage, near: true, test: !near.curated && (!!ai?.test || !ai?.near) }];
  }
  return { ...s, hints, scores, log, phase: 'guess', guesses: {}, deadline: now + GUESS_MS };
}

function resolveGuess(s, now) {
  const setter = setterOf(s), word = s.hidden[setter], mult = s.round;
  const guessers = s.order.filter((u) => u !== setter);
  const right = guessers.filter((u) => s.guesses[u] && norm(s.guesses[u]) === norm(word));
  const scores = { ...s.scores };
  const miss = guessers.filter((u) => !s.guesses[u]);
  miss.forEach((u) => { scores[u] -= 1; });
  const answers = Object.fromEntries(guessers.map((u) => [u, s.guesses[u] || null]));
  let last, next;
  if (right.length) {
    right.forEach((u) => { scores[u] += mult; });
    last = { r: s.round, setter, stage: s.stage, word, right, pts: mult, answers, miss, end: true };
  } else {
    scores[setter] += s.stage * mult;
    last = { r: s.round, setter, stage: s.stage, word: s.stage >= STAGES ? word : null, right: [], setterPts: s.stage * mult, answers, miss, end: s.stage >= STAGES };
  }
  const log = [...s.log, last.end ? { r: s.round, setter, word, hints: s.hints, right, stage: s.stage } : null].filter(Boolean);
  // 오답 목록 (이번 출제자 차례 동안 모아요)
  const wrongs = [...(s.wrongs || []), ...guessers.filter((u) => s.guesses[u] && !right.includes(u)).map((u) => ({ stage: s.stage, u, w: s.guesses[u] }))];
  // 아무도 못 맞혔으면 결과(오답)를 잠깐 보여 준 뒤 다음 차 힌트로
  if (!last.end) next = { ...s, scores, log, last, wrongs, phase: 'result', deadline: now + RESULT_MS };
  else next = { ...s, scores, log, last, wrongs, phase: 'reveal', guesses: s.guesses, deadline: now + REVEAL_MS };
  return next;
}

function nextTurn(s, now) {
  if (s.ti + 1 < s.turnOrder.length) return startTurn({ ...s, ti: s.ti + 1 }, now);
  if (s.round === 1) return startRound(s, now);
  return { ...s, phase: 'done', deadline: 0 };
}

export function finalResult(state, players) {
  const rewards = rewardsFor(state.order.length);
  const ranking = state.order
    .map((uid) => ({ uid, score: state.scores[uid] }))
    .sort((a, b) => b.score - a.score)
    .map((r, _, all) => { const place = 1 + all.filter((o) => o.score > r.score).length; return { ...r, place, garnets: rewards[place - 1] || 0 }; });
  const top = ranking.filter((r) => r.place === 1).map((r) => players?.[r.uid]?.name || '?');
  return {
    message: `${top.join(', ')}님 1위! 승점 ${ranking[0].score}점 🔍`,
    winners: ranking.filter((r) => r.place === 1).map((r) => r.uid),
    ranking,
    rewards: Object.fromEntries(ranking.map((r) => [r.uid, r.garnets])),
  };
}

const withResult = (s, players) => (s.phase === 'done' ? { state: s, result: finalResult(s, players) } : { state: s });

export function applyMove(state, move, uid, players, env = {}) {
  const now = Date.now();
  const t = move?.type;
  let s = state;
  if (s.phase === 'done') throw new Error('게임이 끝났어요');
  if (t === 'tick') {
    if (now < s.deadline) throw new Error('__noop');
    if (s.phase === 'env') { const f = freeEnvs(s); return withResult(takeEnv(s, s.turnOrder[s.envTurn], f[Math.floor(Math.random() * f.length)], now), players); }
    if (s.phase === 'pick') return withResult(finishPick(s, now), players);
    if (s.phase === 'hint') return withResult(endHints(s, env.ai || localAI(aiNeeds(s, move, uid, now) || { word: s.hidden[setterOf(s)] }), now), players);
    if (s.phase === 'guess') return withResult(resolveGuess(s, now), players);
    if (s.phase === 'result') return { state: { ...s, phase: 'hint', stage: s.stage + 1, guesses: {}, deadline: now + HINT_MS } };
    if (s.phase === 'reveal') return withResult(nextTurn(s, now), players);
    throw new Error('__noop');
  }
  if (!s.order.includes(uid)) throw new Error('참가자가 아니에요');
  if (t === 'env') {
    if (s.phase !== 'env') throw new Error('지금은 봉투를 고를 때가 아니에요');
    if (s.turnOrder[s.envTurn] !== uid) throw new Error('아직 내 차례가 아니에요');
    const i = Number(move.i);
    if (!freeEnvs(s).includes(i)) throw new Error('이미 누가 고른 봉투예요');
    return withResult(takeEnv(s, uid, i, now), players);
  }
  if (t === 'pick') {
    if (!(s.phase === 'pick' || (s.phase === 'env' && s.words[uid]))) throw new Error('지금은 단어를 고를 때가 아니에요');
    if (s.picks[uid]) throw new Error('이미 골랐어요');
    const w = String(move.w || '');
    if (!s.words[uid]?.includes(w)) throw new Error('내 봉투에 없는 단어예요');
    if (s.round === 2 && s.used[uid] === w) throw new Error('1라운드에 쓴 단어는 다시 못 써요');
    s = { ...s, picks: { ...s.picks, [uid]: w } };
    if (s.phase === 'pick' && s.order.every((u) => s.picks[u])) return withResult(finishPick(s, now), players);
    return { state: s };
  }
  const setter = setterOf(s);
  if (t === 'hint') {
    if (s.phase !== 'hint') throw new Error('지금은 힌트를 낼 때가 아니에요');
    if (uid !== setter) throw new Error('출제자만 힌트를 낼 수 있어요');
    const w = norm(move.w), word = s.hidden[setter];
    if (!HANGUL.test(w)) throw new Error('힌트는 한글 명사 한 단어로 내 주세요 (1~8글자)');
    if (w === word || w.includes(word) || word.includes(w)) throw new Error('제시어와 같거나 포함하는 단어는 못 내요');
    if (totalHinted(s).includes(w) || s.hints.some((h) => h.w === w)) throw new Error('이미 나온 단어예요');
    if (stageHints(s).length >= MAX_HINTS) throw new Error(`한 차에 힌트는 ${MAX_HINTS}개까지예요`);
    const key = `${word}|${w}`;
    let ai = env.ai;
    if (!ai || ai.word !== word || ai.hint !== w) ai = localAI(aiNeeds(s, move, uid, now));
    if (ai.noun === false) throw new Error(`'${w}'는 명사가 아니래요. 명사로 내 주세요`);
    const score = s.sims[key] ?? r1(ai.score);
    s = { ...s, sims: { ...s.sims, [key]: score }, hints: [...s.hints, { w, s: score, stage: s.stage, test: !!ai.test }] };
    if (score >= STOP_SCORE || stageHints(s).length >= MAX_HINTS) return withResult(endHints(s, ai, now), players);
    return { state: s };
  }
  if (t === 'stop') {
    if (s.phase !== 'hint' || uid !== setter) throw new Error('출제자만 힌트를 끝낼 수 있어요');
    if (!stageHints(s).length) throw new Error('힌트를 하나 이상 내야 끝낼 수 있어요');
    return withResult(endHints(s, env.ai || localAI(aiNeeds(s, move, uid, now)), now), players);
  }
  if (t === 'guess') {
    if (s.phase !== 'guess') throw new Error('지금은 답을 낼 때가 아니에요');
    if (uid === setter) throw new Error('출제자는 답을 낼 수 없어요');
    if (s.guesses[uid]) throw new Error('이미 답을 냈어요');
    const w = norm(move.w);
    if (!HANGUL.test(w)) throw new Error('답은 한글 한 단어로 내 주세요');
    s = { ...s, guesses: { ...s.guesses, [uid]: w } };
    if (s.order.every((u) => u === setter || s.guesses[u])) return withResult(resolveGuess(s, now), players);
    return { state: s };
  }
  throw new Error('알 수 없는 동작이에요');
}

export function split(full) {
  const { words, picks, hidden, guesses, sims, used, envelopes, ...pub } = full;
  const done = full.phase === 'done';
  pub.picked = Object.fromEntries(full.order.map((u) => [u, !!picks[u]]));
  pub.guessed = Object.fromEntries(full.order.map((u) => [u, !!guesses[u]]));
  // 끝난 차례의 히든 워드는 공개 (log), 진행 중 차례의 단어는 비밀
  if (done) { pub.allWords = words; }
  pub.envOf = full.envOf; // 누가 어느 색 봉투를 골랐는지 (단어는 비밀)
  const mine = Object.fromEntries(full.order.map((u) => [u, {
    words: words[u] || null, used: used[u] || null, pick: picks[u] || null,
    hidden: full.phase !== 'pick' ? hidden[u] || null : null,
    guess: guesses[u] || null, round: full.round,
  }]));
  if (full.phase === 'reveal') pub.answers = { ...guesses };
  return { pub, mine };
}
