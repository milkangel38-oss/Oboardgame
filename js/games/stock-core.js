// 미스터리 거래소 규칙 (순수 함수) — 서버(/api/game)와 테스트 모드가 함께 써요. 화면 코드는 stock.js.
// 7개 회사의 주가는 각자 숨은 규칙으로 움직여요. 규칙은 판마다 12가지 중 7가지를 뽑고 숫자도 새로 정해요.
// 서버만 아는 것: 회사별 규칙, 모두의 현금·주식·주문. 각자는 자기 지갑·주문·엿본 규칙만 받아요.
export const COMPANIES = [
  { name: '오로라테크', emoji: '🌌', color: '#8b7bff' },
  { name: '블루웨일해운', emoji: '🐋', color: '#3d8bff' },
  { name: '레드폭스엔터', emoji: '🦊', color: '#ff6b4a' },
  { name: '골든빈커피', emoji: '☕', color: '#d4a04a' },
  { name: '그린리프바이오', emoji: '🌿', color: '#3ddc84' },
  { name: '스톰모터스', emoji: '⚡', color: '#ffd84d' },
  { name: '문라이트게임즈', emoji: '🌙', color: '#c77dff' },
];
export const START_CASH = 100000;
export const START_PRICE = 10000;
export const MIN_PRICE = 100;
export const ROUND_MS = 120000;     // 라운드당 최대 2분 (모두 준비 완료면 바로 넘어가요)
export const PIECES = 2;            // 피스: 규칙 엿보기 또는 현금 1만 원
export const PIECE_CASH = 10000;
export const ROUND_CHOICES = [15, 24];
export const rewardsFor = (n) => (n <= 4 ? [3, 2, 1] : n <= 7 ? [4, 3, 2, 1] : [5, 4, 3, 2, 1]);
// 규칙 공개 라운드: 라운드가 끝난 뒤 하나씩 (15R: 4·8·12 / 24R: 6·12·18)
export const revealRounds = (R) => (R >= 24 ? [6, 12, 18] : [4, 8, 12]);
export const pieceLast = (R) => R - 3; // 이 라운드까지 피스를 쓸 수 있어요

export const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const rint = (a, b, step = 1) => a + step * Math.floor(Math.random() * (Math.floor((b - a) / step) + 1));
export const won = (n) => `${Math.round(Number(n)).toLocaleString('ko-KR')}원`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const batchim = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c <= 11171 && c % 28 !== 0; };
const wa = (w) => w + (batchim(w) ? '과' : '와');

// ── 주가 규칙 12가지 ──
// t: 종류, 나머지는 숫자. ctx = { r: 방금 끝난 라운드, net: 산 주식−판 주식, B: 산 주식, S: 판 주식, buyTop: 가장 많이 산 회사(공동이면 -1), held: 모두가 가진 주식 수, pct: 다른 회사 등락률 }
export const RULES = {
  demand: { make: () => ({ k: rint(200, 500, 100) }), text: (p) => `사는 주식이 파는 주식보다 1주 많을 때마다 ${won(p.k)} 올라요 (반대면 내려요 · 한 라운드 최대 ±30%)`,
    next: (x, p, c) => x + clamp(c.net * p.k, -x * 0.3, x * 0.3) },
  contra: { make: () => ({ k: rint(200, 500, 100) }), text: (p) => `많이 살수록 내리고, 많이 팔수록 올라요 (차이 1주당 ${won(p.k)} · 한 라운드 최대 ±30%)`,
    next: (x, p, c) => x - clamp(c.net * p.k, -x * 0.3, x * 0.3) },
  parity: { make: () => { const a = rint(400, 1200, 100); let b = rint(400, 1200, 100); if (b === a) b += 100; return { a, b }; }, text: (p) => `짝수 라운드에는 ${won(p.a)} 오르고, 홀수 라운드에는 ${won(p.b)} 내려요`,
    next: (x, p, c) => x + (c.r % 2 === 0 ? p.a : -p.b) },
  crash: { make: (R) => ({ g: rint(3, 6), at: rint(Math.ceil(R / 2), R - 2) }), text: (p) => `매 라운드 ${p.g}%씩 오르다가, ${p.at}라운드에 반 토막이 나요`,
    next: (x, p, c) => (c.r === p.at ? x * 0.5 : x * (1 + p.g / 100)) },
  popular: { make: () => ({ up: rint(10, 20), dn: rint(3, 6) }), text: (p) => `7개 회사 중 이번 라운드에 가장 많이 산 회사면 ${p.up}% 오르고, 아니면 ${p.dn}% 내려요`,
    next: (x, p, c, i) => x * (c.buyTop === i ? 1 + p.up / 100 : 1 - p.dn / 100) },
  quiet: { make: () => ({ z: rint(800, 2000, 100), w: rint(300, 800, 100) }), text: (p) => `아무도 사고팔지 않으면 ${won(p.z)} 내리고, 거래가 있으면 ${won(p.w)} 올라요`,
    next: (x, p, c) => x + (c.B + c.S === 0 ? -p.z : p.w) },
  band: { make: () => ({ hi: rint(14000, 18000, 1000), lo: rint(5000, 7000, 1000), step: rint(300, 700, 100) }), text: (p) => `${won(p.hi)} 이상이면 25% 떨어지고, ${won(p.lo)} 이하면 25% 올라요. 그 사이에선 ${won(p.step)}씩 올라요`,
    next: (x, p) => (x >= p.hi ? x * 0.75 : x <= p.lo ? x * 1.25 : x + p.step) },
  held: { make: () => ({ k: rint(100, 300, 50) }), text: (p) => `모두가 가진 이 회사 주식 수에 따라 값이 정해져요 (기준 ${won(START_PRICE)} + 1주당 ${won(p.k)}, 매 라운드 그 값의 절반만큼 다가가요)`,
    next: (x, p, c) => x + ((START_PRICE + c.held * p.k) - x) / 2 },
  wave: { make: () => ({ a: rint(500, 1200, 100), b: rint(1200, 2500, 100) }), text: (p) => `${won(p.a)} 오르고, ${won(p.a)} 오르고, ${won(p.b)} 내리기를 반복해요`,
    next: (x, p, c) => x + (c.r % 3 === 0 ? -p.b : p.a) },
  fifth: { make: () => ({ m: rint(100, 300, 50) }), text: (p) => `라운드 번호 × ${won(p.m)}만큼 올라요. 단, 5의 배수 라운드에는 그만큼 내려요`,
    next: (x, p, c) => x + (c.r % 5 === 0 ? -1 : 1) * c.r * p.m },
  follow: { make: () => ({}), text: (p) => `${COMPANIES[p.t2].name}의 등락률(%)을 그대로 따라가요`, late: true,
    next: (x, p, c) => x * (1 + c.pct[p.t2]) },
  mirror: { make: () => ({}), text: (p) => `${wa(COMPANIES[p.t2].name)} 반대로 움직여요 (그 회사가 10% 오르면 10% 내려요)`, late: true,
    next: (x, p, c) => x * (1 - c.pct[p.t2]) },
};
export const ruleText = (rule) => RULES[rule.t].text(rule);

// 판마다 7가지 규칙 뽑기: 다른 회사를 따라가는 규칙(follow·mirror)은 0~2개, 따라갈 대상은 스스로 움직이는 회사
export function makeRules(R) {
  const types = shuffle(Object.keys(RULES));
  const late = types.filter((t) => RULES[t].late).slice(0, rint(0, 2));
  const base = types.filter((t) => !RULES[t].late).slice(0, 7 - late.length);
  const rules = shuffle([...base, ...late]).map((t) => ({ t, ...RULES[t].make(R) }));
  const selfMoving = rules.map((r, i) => (RULES[r.t].late ? -1 : i)).filter((i) => i >= 0);
  rules.forEach((r) => { if (RULES[r.t].late) r.t2 = pick(selfMoving); });
  return rules;
}

// ── 한 라운드 정산: 주문 체결(현재 주가) → 규칙대로 새 주가 ──
export function nextPrices(rules, prices, r, B, S, held) {
  const top = Math.max(...B);
  const buyTop = top > 0 && B.filter((b) => b === top).length === 1 ? B.indexOf(top) : -1;
  const out = [...prices], pct = prices.map(() => 0);
  const step = (i) => {
    const c = { r, net: B[i] - S[i], B: B[i], S: S[i], buyTop, held: held[i], pct };
    const v = Math.max(MIN_PRICE, Math.round(RULES[rules[i].t].next(prices[i], rules[i], c, i) / 10) * 10);
    out[i] = v; pct[i] = (v - prices[i]) / prices[i];
  };
  rules.forEach((rl, i) => { if (!RULES[rl.t].late) step(i); });   // 스스로 움직이는 회사 먼저
  rules.forEach((rl, i) => { if (RULES[rl.t].late) step(i); });    // 그다음 따라가는 회사
  return out;
}
export const totalOf = (s, u) => s.cash[u] + s.hold[u].reduce((a, q, c) => a + q * s.prices[c], 0);
const orderCost = (q, prices) => q.reduce((a, n, c) => a + n * prices[c], 0);

function resolve(s, now, players) {
  const n = COMPANIES.length;
  const B = Array(n).fill(0), S = Array(n).fill(0), pB = Array(n).fill(0), pS = Array(n).fill(0);
  const cash = { ...s.cash }, hold = Object.fromEntries(s.order.map((u) => [u, [...s.hold[u]]]));
  const mineLog = {};
  s.order.forEach((u) => {
    const q = s.orders[u];
    if (!q || !s.ready[u]) return;
    const hidden = !!s.hideNow[u];
    q.forEach((k, c) => {
      if (k < 0) { const sell = Math.min(-k, hold[u][c]); hold[u][c] -= sell; cash[u] += sell * s.prices[c]; S[c] += sell; if (!hidden) pS[c] += sell; }
    });
    q.forEach((k, c) => {
      if (k > 0) { const buy = Math.min(k, Math.floor(cash[u] / s.prices[c])); hold[u][c] += buy; cash[u] -= buy * s.prices[c]; B[c] += buy; if (!hidden) pB[c] += buy; }
    });
    mineLog[u] = q;
  });
  const held = Array.from({ length: n }, (_, c) => s.order.reduce((a, u) => a + hold[u][c], 0));
  const r = s.round;
  const prices = nextPrices(s.rules, s.prices, r, B, S, held);
  const hist = s.hist.map((h, c) => [...h, prices[c]]);
  let revealed = [...s.revealed], log = [...s.log];
  if (revealRounds(s.rounds).includes(r)) {
    const c = s.revealOrder.find((x) => !revealed.includes(x));
    if (c != null) { revealed = [...revealed, c]; log = [...log, { r, c, text: `🔓 ${r}라운드 공개 · ${COMPANIES[c].name}: ${ruleText(s.rules[c])}` }]; }
  }
  const myTrades = Object.fromEntries(s.order.map((u) => [u, [...(s.myTrades[u] || []), { r, q: mineLog[u] || null, hidden: !!s.hideNow[u] }]]));
  const base = { ...s, cash, hold, prices, hist, revealed, log, myTrades, last: { r, buy: pB, sell: pS, hidden: s.order.filter((u) => s.hideNow[u] && mineLog[u]).length } };
  const assets = Object.fromEntries(s.order.map((u) => [u, totalOf(base, u)]));
  const assetHist = [...s.assetHist, assets];
  if (r >= s.rounds) {
    const end = { ...base, assets, assetHist, phase: 'done', orders: {}, ready: {}, hideNow: {} };
    return { state: end, result: finalResult(end, players) };
  }
  return { state: { ...base, assets, assetHist, round: r + 1, deadline: now + ROUND_MS, orders: {}, ready: {}, hideNow: {} } };
}

export function finalResult(state, players) {
  const rewards = rewardsFor(state.order.length);
  const ranking = state.order
    .map((uid) => ({ uid, score: state.assets[uid] }))
    .sort((a, b) => b.score - a.score)
    .map((r, _, all) => { const place = 1 + all.filter((o) => o.score > r.score).length; return { ...r, place, garnets: rewards[place - 1] || 0 }; });
  const top = ranking.filter((r) => r.place === 1).map((r) => players?.[r.uid]?.name || '?');
  return {
    message: `${top.join(', ')}님 1위! 자산 ${won(ranking[0].score)} 📈`,
    winners: ranking.filter((r) => r.place === 1).map((r) => r.uid),
    ranking,
    rewards: Object.fromEntries(ranking.map((r) => [r.uid, r.garnets])),
  };
}

export function applyMove(state, move, uid, players) {
  const now = Date.now();
  const t = move?.type;
  let s = state;
  if (s.phase !== 'trade') throw new Error('게임이 끝났어요');
  if (t === 'tick') {
    if (now < s.deadline) throw new Error('__noop');
    return resolve(s, now, players);
  }
  if (!s.order.includes(uid)) throw new Error('참가자가 아니에요');
  if (t === 'ready') {
    const q = Array.isArray(move.orders) ? move.orders.slice(0, COMPANIES.length).map((v) => Math.trunc(Number(v) || 0)) : [];
    while (q.length < COMPANIES.length) q.push(0);
    q.forEach((k, c) => { if (k < -s.hold[uid][c]) throw new Error(`${COMPANIES[c].name} 주식이 그만큼 없어요`); if (Math.abs(k) > 100000) throw new Error('__noop'); });
    if (orderCost(q, s.prices) > s.cash[uid]) throw new Error('현금이 부족해요');
    const next = { ...s, orders: { ...s.orders, [uid]: q }, ready: { ...s.ready, [uid]: true } };
    if (next.order.every((u) => next.ready[u])) return resolve(next, now, players);
    return { state: next };
  }
  if (t === 'unready') {
    if (!s.ready[uid]) throw new Error('__noop');
    const ready = { ...s.ready }; delete ready[uid];
    return { state: { ...s, ready } };
  }
  if (t === 'piece') {
    if (s.ready[uid]) throw new Error('준비 완료를 풀고 써 주세요');
    if ((s.pieces[uid] || 0) <= 0) throw new Error('피스가 없어요');
    if (s.round > pieceLast(s.rounds)) throw new Error(`피스는 ${pieceLast(s.rounds)}라운드까지만 쓸 수 있어요`);
    const pieces = { ...s.pieces, [uid]: s.pieces[uid] - 1 };
    if (move.use === 'cash') return { state: { ...s, pieces, cash: { ...s.cash, [uid]: s.cash[uid] + PIECE_CASH } } };
    const c = Number(move.c);
    if (!Number.isInteger(c) || c < 0 || c >= COMPANIES.length) throw new Error('__noop');
    if (s.revealed.includes(c) || (s.peeks[uid] || []).includes(c)) throw new Error('이미 알고 있는 규칙이에요');
    return { state: { ...s, pieces, peeks: { ...s.peeks, [uid]: [...(s.peeks[uid] || []), c] } } };
  }
  if (t === 'secret') {
    if (s.secret[uid]) throw new Error('시크릿은 한 번만 쓸 수 있어요');
    if (s.ready[uid]) throw new Error('준비 완료를 풀고 써 주세요');
    return { state: { ...s, secret: { ...s.secret, [uid]: s.round }, hideNow: { ...s.hideNow, [uid]: true } } };
  }
  throw new Error('알 수 없는 동작이에요');
}

// ── 서버 진행용 ──
export function deal(room) {
  const order = Object.keys(room.players || {}).sort((x, y) => (room.players[x].joinedAt || 0) - (room.players[y].joinedAt || 0));
  if (order.length < 3 || order.length > 10) throw new Error('미스터리 거래소는 3~10명이에요');
  const rounds = ROUND_CHOICES.includes(Number(room.options?.rounds)) ? Number(room.options.rounds) : 15;
  const n = COMPANIES.length;
  const start = Object.fromEntries(order.map((u) => [u, START_CASH]));
  return {
    order, rounds, round: 1, phase: 'trade', deadline: Date.now() + ROUND_MS,
    rules: makeRules(rounds), revealOrder: shuffle(Array.from({ length: n }, (_, i) => i)), revealed: [], log: [],
    prices: Array(n).fill(START_PRICE), hist: Array.from({ length: n }, () => [START_PRICE]),
    cash: { ...start }, hold: Object.fromEntries(order.map((u) => [u, Array(n).fill(0)])),
    orders: {}, ready: {}, hideNow: {}, secret: {}, pieces: Object.fromEntries(order.map((u) => [u, PIECES])), peeks: {},
    assets: { ...start }, assetHist: [{ ...start }], myTrades: {}, last: null,
  };
}
export function split(full) {
  const { rules, cash, hold, orders, hideNow, peeks, myTrades, revealOrder, ...pub } = full;
  const done = full.phase === 'done';
  pub.rulesOpen = Object.fromEntries((done ? rules.map((_, i) => i) : full.revealed).map((c) => [c, ruleText(rules[c])])); // 끝나면 모든 규칙 공개
  if (done) { pub.hold = hold; pub.cash = cash; }
  const mine = Object.fromEntries(full.order.map((u) => [u, {
    cash: cash[u], hold: hold[u], order: orders[u] || null, hidden: !!hideNow[u], trades: myTrades[u] || [],
    peeks: Object.fromEntries((peeks[u] || []).map((c) => [c, ruleText(rules[c])])), round: full.round,
  }]));
  return { pub, mine };
}
