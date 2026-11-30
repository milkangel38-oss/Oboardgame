// 알쏭달쏭 거래소 규칙 (순수 함수) — 서버(/api/game)와 테스트 모드가 함께 써요. 화면 코드는 stock.js.
// · 회사 7곳: 판마다 이름이 새로 정해져요 (4글자, 앞글자는 모두 다르고 업종 14개 중 7개)
// · 회사마다 숨은 주가 규칙: 21가지 틀 중 7가지를 뽑고 숫자·짝 회사도 판마다 새로
// · 규칙 문장은 낱말(띄어쓰기) 단위로 가려져 있다가 정해진 라운드에 하나씩 공개돼요
// 서버만 아는 것: 규칙 전체, 모두의 현금·주식·주문. 각자는 자기 지갑·주문만 받아요.

export const START_CASH = 100000;
export const START_PRICE = 10000;
export const MIN_PRICE = 100;
export const ROUND_MS = 120000;   // 라운드당 최대 2분 (모두 준비 완료면 바로)
export const ROUND_CHOICES = [15, 24];
export const MIN_P = 4, MAX_P = 8;
// 인장: 1등은 인원수만큼, 그다음부터 1개씩 줄어요 (8명이면 8·7·6·…·1)
export const rewardsFor = (n) => Array.from({ length: n }, (_, i) => n - i);
// 규칙 하나가 통째로 공개되는 라운드 (그 라운드가 끝나면) + 마지막 라운드 전 라운드가 끝나면 전부 공개
export const revealRounds = (R) => (R >= 24 ? [5, 10, 15, 20] : [4, 8, 12]);
export const allRevealRound = (R) => R - 1;
export const SECRET_LEN = 2; // 시크릿: 쓴 다음 라운드부터 2라운드 동안 그 회사 정보 비공개
// 지금 라운드에 가려진 회사들 (게임이 끝나면 모두 공개)
export const hiddenCos = (s) => (s.phase === 'done' ? [] : [...new Set((s.secrets || []).filter((x) => s.round >= x.from && s.round <= x.to).map((x) => x.c))]);

export const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const rint = (a, b, step = 1) => a + step * Math.floor(Math.random() * (Math.floor((b - a) / step) + 1));
export const won = (n) => `${Math.round(Number(n)).toLocaleString('ko-KR')}원`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ── 조사 (받침에 따라 이/가, 은/는, 와/과, 을/를) ──
const batchim = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c <= 11171 && c % 28 !== 0; };
const J = { 가: ['이', '가'], 는: ['은', '는'], 와: ['과', '와'], 를: ['을', '를'] };
const jo = (w, k) => w + J[k][batchim(w) ? 0 : 1];

// ── 회사 이름: 앞 2글자 + 업종 2글자 ──
const PREFIX = ['한빛', '푸른', '금빛', '새솔', '다온', '별빛', '누리', '하늘', '바다', '은하', '다솜', '가람', '마루', '아라', '해솔', '한결', '온새', '미르'];
// 업종 14개 중 판마다 7개를 뽑고, 회사마다 앞글자는 모두 달라요 (이름만 봐서는 관계를 알 수 없게)
// 대신 업종끼리 은근한 연관이 있어서, 다른 회사를 보고 움직이는 규칙은 연관 업종 회사를 우선으로 골라요
// (예: 철강이 오르면 조선이 오른다, 은행이 내리면 건설이 내린다)
const INDS = ['테크', '전자', '해운', '조선', '제과', '식품', '건설', '철강', '제약', '생명', '게임', '엔터', '은행', '증권'];
// 업종 로고 그림 (img/stock/co/*.webp)
export const LOGO = { 테크: 'tech', 전자: 'elec', 해운: 'ship', 조선: 'yard', 제과: 'snack', 식품: 'food', 건설: 'build', 철강: 'steel', 제약: 'pharma', 생명: 'bio', 게임: 'game', 엔터: 'ent', 은행: 'bank', 증권: 'sec' };
export const RELATED = {
  테크: ['전자', '게임', '증권'], 전자: ['테크', '게임', '조선'], 해운: ['조선', '식품', '철강'], 조선: ['철강', '해운', '전자'],
  제과: ['식품', '엔터'], 식품: ['제과', '해운', '생명'], 건설: ['철강', '은행'], 철강: ['조선', '건설', '해운'],
  제약: ['생명', '식품'], 생명: ['제약', '식품'], 게임: ['엔터', '테크', '전자'], 엔터: ['게임', '제과'],
  은행: ['증권', '건설'], 증권: ['은행', '테크'],
};
export const INDUSTRY = {
  테크: ['💻', '#8b7bff'], 전자: ['📱', '#6b9bff'], 해운: ['🚢', '#3d8bff'], 조선: ['⚓', '#4fb3d9'], 제과: ['🍪', '#d4a04a'], 식품: ['🥫', '#e07a4a'],
  건설: ['🏗️', '#f0a030'], 철강: ['🔩', '#9aa4b2'], 제약: ['💊', '#ff6b8a'], 생명: ['🧬', '#3ddc84'], 게임: ['🎮', '#c77dff'], 엔터: ['🎤', '#ff5ac8'],
  은행: ['🏦', '#4aa3ff'], 증권: ['📊', '#ff6b4a'],
};
export function makeCompanies() {
  const pre = shuffle(PREFIX);
  return shuffle(INDS).slice(0, 7).map((ind, i) => ({ name: pre[i] + ind, ind, emoji: INDUSTRY[ind][0], color: INDUSTRY[ind][1], img: LOGO[ind] }));
}

// ── 주가 규칙 틀 21가지 ──
// lv: 섞인 요소 수(난이도 1~4) · late: 다른 회사의 이번 라운드 등락을 보고 움직여요(그 회사가 먼저 계산돼야 해요)
// text(p, A, X): A=이 회사 이름, X=짝 회사 이름 · next(x, p, c): x=현재 주가, c=이번 라운드 정보
// c = { r, net, B, S, held, buyTop, rankNow, pct, xB, xP, prevUp }
const pc = (v) => `${v}%`;
export const TEMPLATES = {
  demand: { lv: 1, make: () => ({ k: rint(2, 5) * 100 }), text: (p, A) => `${jo(A, '는')} 사는 주식이 파는 주식보다 1주 많을 때마다 ${won(p.k)}씩 오르고 반대면 내린다`,
    next: (x, p, c) => x + clamp(c.net * p.k, -x * 0.35, x * 0.35) },
  contra: { lv: 1, make: () => ({ k: rint(2, 5) * 100 }), text: (p, A) => `${jo(A, '는')} 파는 주식이 사는 주식보다 1주 많을 때마다 ${won(p.k)}씩 오르고 반대면 내린다`,
    next: (x, p, c) => x - clamp(c.net * p.k, -x * 0.35, x * 0.35) },
  grow: { lv: 1, make: () => ({ g: rint(3, 7) }), text: (p, A) => `${jo(A, '는')} 매 라운드 ${pc(p.g)}씩 오른다`,
    next: (x, p) => x * (1 + p.g / 100) },
  parity: { lv: 2, make: () => ({ a: rint(4, 12) * 100, b: rint(4, 12) * 100 }), text: (p, A) => `${jo(A, '는')} 짝수 라운드에 ${won(p.a)} 오르고 홀수 라운드에 ${won(p.b)} 내린다`,
    next: (x, p, c) => x + (c.r % 2 === 0 ? p.a : -p.b) },
  multiple: { lv: 2, make: () => ({ g: rint(3, 6), n: rint(3, 5), d: rint(15, 30) }), text: (p, A) => `${jo(A, '는')} 매 라운드 ${pc(p.g)}씩 오르지만 ${p.n}의 배수 라운드에는 ${pc(p.d)} 내린다`,
    next: (x, p, c) => x * (c.r % p.n === 0 ? 1 - p.d / 100 : 1 + p.g / 100) },
  quiet: { lv: 2, make: () => ({ z: rint(8, 20) * 100, w: rint(3, 8) * 100 }), text: (p, A) => `${jo(A, '는')} 아무도 거래하지 않으면 ${won(p.z)} 내리고 거래가 있으면 ${won(p.w)} 오른다`,
    next: (x, p, c) => x + (c.B + c.S === 0 ? -p.z : p.w) },
  ceiling: { lv: 2, make: () => ({ hi: rint(13, 18) * 1000, d: rint(20, 35), step: rint(3, 8) * 100 }), text: (p, A) => `${jo(A, '는')} 주가가 ${won(p.hi)} 이상이면 ${pc(p.d)} 내리고 그 외에는 ${won(p.step)} 오른다`,
    next: (x, p) => (x >= p.hi ? x * (1 - p.d / 100) : x + p.step) },
  popular: { lv: 2, make: () => ({ up: rint(10, 20), dn: rint(3, 7) }), text: (p, A) => `${jo(A, '는')} 이번 라운드 매수량이 일곱 회사 중 가장 많으면 ${pc(p.up)} 오르고 아니면 ${pc(p.dn)} 내린다`,
    next: (x, p, c, i) => x * (c.buyTop === i ? 1 + p.up / 100 : 1 - p.dn / 100) },
  heldline: { lv: 2, make: () => ({ q: rint(4, 12), up: rint(6, 12), dn: rint(4, 8) }), text: (p, A) => `${jo(A, '는')} 모두의 보유 총량이 ${p.q}주 이상이면 ${pc(p.up)} 오르고 아니면 ${pc(p.dn)} 내린다`,
    next: (x, p, c) => x * (c.held >= p.q ? 1 + p.up / 100 : 1 - p.dn / 100) },
  bounce: { lv: 2, make: () => ({ up: rint(8, 15), dn: rint(5, 12) }), text: (p, A) => `${jo(A, '는')} 직전 라운드에 올랐으면 ${pc(p.dn)} 내리고 내렸거나 그대로였으면 ${pc(p.up)} 오른다`,
    next: (x, p, c) => x * (c.prevUp ? 1 - p.dn / 100 : 1 + p.up / 100) },
  follow: { lv: 3, late: true, make: () => ({ up: rint(5, 15), dn: rint(5, 15) }), text: (p, A, X) => `${jo(A, '는')} ${jo(X, '가')} 오르면 ${pc(p.up)} 오르고 ${jo(X, '가')} 내리면 ${pc(p.dn)} 내린다`,
    next: (x, p, c) => x * (c.pct[p.x] > 0 ? 1 + p.up / 100 : c.pct[p.x] < 0 ? 1 - p.dn / 100 : 1) },
  mirror: { lv: 3, late: true, make: () => ({ v: rint(5, 15) }), text: (p, A, X) => `${jo(A, '는')} ${jo(X, '가')} 오르면 ${pc(p.v)} 내리고 ${jo(X, '가')} 내리면 ${pc(p.v)} 오른다`,
    next: (x, p, c) => x * (c.pct[p.x] > 0 ? 1 - p.v / 100 : c.pct[p.x] < 0 ? 1 + p.v / 100 : 1) },
  paritybuy: { lv: 3, make: () => ({ k: rint(2, 5) * 100 }), text: (p, A) => `${jo(A, '는')} 짝수 라운드에 매수 1주당 ${won(p.k)} 오르고 홀수 라운드에 매도 1주당 ${won(p.k)} 내린다`,
    next: (x, p, c) => x + clamp(c.r % 2 === 0 ? c.B * p.k : -c.S * p.k, -x * 0.35, x * 0.35) },
  vsprice: { lv: 3, make: () => ({ up: rint(6, 14), dn: rint(6, 14) }), text: (p, A, X) => `${jo(A, '는')} 주가가 ${X}보다 높으면 ${pc(p.dn)} 내리고 낮으면 ${pc(p.up)} 오른다`,
    next: (x, p, c) => (x > c.xP ? x * (1 - p.dn / 100) : x < c.xP ? x * (1 + p.up / 100) : x) },
  buyline: { lv: 3, make: () => ({ n: rint(2, 5), up: rint(8, 16), dn: rint(4, 9) }), text: (p, A) => `${jo(A, '는')} 이번 라운드 매수가 ${p.n}주 이상이면 ${pc(p.up)} 오르고 ${p.n}주 미만이면 ${pc(p.dn)} 내린다`,
    next: (x, p, c) => x * (c.B >= p.n ? 1 + p.up / 100 : 1 - p.dn / 100) },
  roundnum: { lv: 3, make: () => ({ m: rint(1, 3) * 100, n: rint(4, 6) }), text: (p, A) => `${jo(A, '는')} 라운드 번호에 ${won(p.m)}을 곱한 만큼 오르지만 ${p.n}의 배수 라운드에는 그만큼 내린다`,
    next: (x, p, c) => x + (c.r % p.n === 0 ? -1 : 1) * c.r * p.m },
  xbuy: { lv: 4, make: () => ({ up: rint(8, 15), dn: rint(5, 10) }), text: (p, A, X) => `${jo(A, '는')} 이번 라운드 ${X}의 매수량이 ${A}의 매수량보다 많으면 ${pc(p.up)} 오르고 적으면 ${pc(p.dn)} 내리며 같으면 그대로다`,
    next: (x, p, c) => (c.xB > c.B ? x * (1 + p.up / 100) : c.xB < c.B ? x * (1 - p.dn / 100) : x) },
  parityfollow: { lv: 4, late: true, make: () => ({ v: rint(6, 14) }), text: (p, A, X) => `${jo(A, '는')} 짝수 라운드에 ${X}와 같은 방향으로 ${pc(p.v)} 움직이고 홀수 라운드에 반대 방향으로 ${pc(p.v)} 움직인다`,
    next: (x, p, c) => { const d = Math.sign(c.pct[p.x]) * (c.r % 2 === 0 ? 1 : -1); return x * (1 + d * p.v / 100); } },
  cheapbuy: { lv: 4, make: () => ({ up: rint(10, 18), dn: rint(4, 9) }), text: (p, A, X) => `${jo(A, '는')} 주가가 ${X}보다 낮고 사는 주식이 파는 주식보다 많으면 ${pc(p.up)} 오르고 아니면 ${pc(p.dn)} 내린다`,
    next: (x, p, c) => x * (x < c.xP && c.net > 0 ? 1 + p.up / 100 : 1 - p.dn / 100) },
  crash: { lv: 4, make: (R) => ({ g: rint(4, 8), at: rint(Math.ceil(R * 0.4), R - 3), d: rint(3, 6) }), text: (p, A) => `${jo(A, '는')} 매 라운드 ${pc(p.g)}씩 오르다가 ${p.at}라운드에 반 토막 나고 그 뒤로는 ${pc(p.d)}씩 내린다`,
    next: (x, p, c) => (c.r < p.at ? x * (1 + p.g / 100) : c.r === p.at ? x * 0.5 : x * (1 - p.d / 100)) },
  rank: { lv: 4, make: () => ({ k: rint(3, 5), up: rint(6, 14), dn: rint(5, 12) }), text: (p, A) => `${jo(A, '는')} 라운드 시작 때 일곱 회사 중 주가 순위가 ${p.k}위보다 낮으면 ${pc(p.up)} 오르고 ${p.k}위 이내면 ${pc(p.dn)} 내린다`,
    next: (x, p, c) => x * (c.rankNow > p.k ? 1 + p.up / 100 : 1 - p.dn / 100) },
};
const NEEDS_X = new Set(['follow', 'mirror', 'vsprice', 'xbuy', 'parityfollow', 'cheapbuy']);

// 판마다 규칙 7개 뽑기: 난이도 1~4가 고루 섞이게 (1단계 1개, 2단계 2개, 3단계 2개, 4단계 2개 정도)
export function makeRules(cos, R) {
  const byLv = (lv) => shuffle(Object.keys(TEMPLATES).filter((t) => TEMPLATES[t].lv === lv));
  let chosen = [...byLv(1).slice(0, 1), ...byLv(2).slice(0, 2), ...byLv(3).slice(0, 2), ...byLv(4).slice(0, 2)];
  // 다른 회사를 보고 움직이는 규칙(late)은 최대 2개
  const lates = chosen.filter((t) => TEMPLATES[t].late);
  if (lates.length > 2) chosen = chosen.map((t) => (t === lates[2] ? byLv(TEMPLATES[t].lv).find((u) => !TEMPLATES[u].late && !chosen.includes(u)) || 'grow' : t));
  chosen = shuffle(chosen);
  const rules = chosen.map((t) => ({ t, ...TEMPLATES[t].make(R) }));
  // 짝 회사 정하기: 연관 업종 회사 우선, late 규칙의 짝은 스스로 움직이는(late 아닌) 회사
  const selfIdx = rules.map((r, i) => (TEMPLATES[r.t].late ? -1 : i)).filter((i) => i >= 0);
  rules.forEach((r, i) => {
    if (!NEEDS_X.has(r.t)) return;
    const pool = (TEMPLATES[r.t].late ? selfIdx : cos.map((_, j) => j)).filter((j) => j !== i);
    const rel = pool.filter((j) => RELATED[cos[i].ind]?.includes(cos[j].ind)); // 연관 업종 회사가 있으면 그쪽으로
    r.x = pick(rel.length ? rel : pool);
  });
  return rules.map((r, i) => ({ ...r, text: TEMPLATES[r.t].text(r, cos[i].name, r.x != null ? cos[r.x].name : '') }));
}

// ── 문장 가리기: 띄어쓰기 단위 낱말. 처음에는 일부만 보여요 ──
export const words = (text) => text.split(' ');
export function makeMask(text) {
  const w = words(text);
  const k = Math.max(1, Math.round(w.length * (0.25 + Math.random() * 0.1)));
  const open = [0, ...shuffle(w.map((_, i) => i).slice(1)).slice(0, k)]; // 첫 낱말(회사 이름)은 항상 보여요
  return w.map((_, i) => open.includes(i));
}
// 화면에 보낼 모양: 보이는 낱말은 글자 그대로, 가린 낱말은 글자 수(숫자)
export const masked = (text, mask) => words(text).map((wd, i) => (mask[i] ? wd : [...wd].length));
// 남은 공개 횟수(마지막 '전부 공개' 포함): 라운드 r이 끝난 뒤 기준
export const revealsLeft = (R, r) => revealRounds(R).filter((x) => x > r).length + 1;
// 다음 공개 때 열릴 낱말: 회사마다 가려진 낱말을 남은 공개 횟수로 나눈 만큼 무작위로
export function pickNext(masks, left) {
  return masks.map((m) => {
    const hid = m.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
    if (!hid.length) return [];
    const k = Math.max(1, Math.round(hid.length / left));
    return shuffle(hid).slice(0, Math.min(k, hid.length)).sort((a, b) => a - b);
  });
}

// ── 한 라운드 정산: 주문 체결(현재 주가) → 규칙대로 새 주가 ──
export function nextPrices(rules, prices, hist, r, B, S, held) {
  const n = prices.length;
  const top = Math.max(...B);
  const buyTop = top > 0 && B.filter((b) => b === top).length === 1 ? B.indexOf(top) : -1;
  const order = [...prices.keys()].sort((a, b) => prices[b] - prices[a]);
  const rankNow = prices.map((_, i) => order.indexOf(i) + 1);
  const out = [...prices], pct = prices.map(() => 0);
  const step = (i) => {
    const rl = rules[i], h = hist[i];
    const prevUp = h.length >= 2 && h[h.length - 1] > h[h.length - 2];
    const x = rl.x ?? i;
    const c = { r, net: B[i] - S[i], B: B[i], S: S[i], held: held[i], buyTop, rankNow: rankNow[i], pct, xB: B[x], xP: prices[x], prevUp };
    let v = TEMPLATES[rl.t].next(prices[i], rl, c, i);
    v = clamp(v, prices[i] * 0.5, prices[i] * 1.6); // 한 라운드에 너무 크게는 안 움직여요 (반 토막이 최대)
    v = Math.max(MIN_PRICE, Math.round(v / 10) * 10);
    out[i] = v; pct[i] = (v - prices[i]) / prices[i];
  };
  for (let i = 0; i < n; i++) if (!TEMPLATES[rules[i].t].late) step(i);
  for (let i = 0; i < n; i++) if (TEMPLATES[rules[i].t].late) step(i);
  return out;
}
export const totalOf = (s, u) => s.cash[u] + s.hold[u].reduce((a, q, c) => a + q * s.prices[c], 0);
const orderCost = (q, prices) => q.reduce((a, n, c) => a + n * prices[c], 0);

function resolve(s, now, players) {
  const n = s.cos.length;
  const B = Array(n).fill(0), S = Array(n).fill(0);
  const cash = { ...s.cash }, hold = Object.fromEntries(s.order.map((u) => [u, [...s.hold[u]]]));
  s.order.forEach((u) => {
    const q = s.orders[u];
    if (!q || !s.ready[u]) return;
    q.forEach((k, c) => { if (k < 0) { const sell = Math.min(-k, hold[u][c]); hold[u][c] -= sell; cash[u] += sell * s.prices[c]; S[c] += sell; } });
    q.forEach((k, c) => { if (k > 0) { const buy = Math.min(k, Math.floor(cash[u] / s.prices[c])); hold[u][c] += buy; cash[u] -= buy * s.prices[c]; B[c] += buy; } });
  });
  const held = Array.from({ length: n }, (_, c) => s.order.reduce((a, u) => a + hold[u][c], 0));
  const r = s.round;
  const prices = nextPrices(s.rules, s.prices, s.hist, r, B, S, held);
  const hist = s.hist.map((h, c) => [...h, prices[c]]);
  // 규칙 공개: 정해진 라운드마다 회사마다 가려진 낱말을 조금씩(nextOpen에 미리 정해 둔 칸) 열어요
  let masks = s.masks.map((m) => [...m]), log = [...s.log], nextOpen = s.nextOpen;
  if (r >= allRevealRound(s.rounds)) {
    if (masks.some((m) => m.some((v) => !v))) log.push({ r, all: true, text: `🔓 ${r}라운드가 끝나 모든 규칙이 공개됐어요` });
    masks = masks.map((m) => m.map(() => true)); nextOpen = null;
  } else if (revealRounds(s.rounds).includes(r) && nextOpen) {
    nextOpen.forEach((idx, c) => idx.forEach((i) => { masks[c][i] = true; }));
    log.push({ r, part: true, text: `🔓 ${r}라운드 공개 · 모든 회사의 규칙이 조금씩 열렸어요` });
    nextOpen = pickNext(masks, revealsLeft(s.rounds, r));
  }
  // 시크릿: 이번 라운드에 쓴 시크릿이 다음 라운드부터 효과 (같은 회사·같은 때 겹쳐도 효과는 하나)
  const secrets = [...(s.secrets || [])];
  Object.values(s.secretReq || {}).forEach((c) => { if (!secrets.some((x) => x.c === c && x.from === r + 1)) secrets.push({ c, from: r + 1, to: r + SECRET_LEN }); });
  const base = { ...s, cash, hold, prices, hist, masks, log, nextOpen, secrets, secretReq: {}, last: { r, buy: B, sell: S, held } };
  const assets = Object.fromEntries(s.order.map((u) => [u, totalOf(base, u)]));
  if (r >= s.rounds) {
    const end = { ...base, assets, phase: 'done', orders: {}, ready: {} };
    return { state: end, result: finalResult(end, players) };
  }
  return { state: { ...base, assets, round: r + 1, deadline: now + ROUND_MS, orders: {}, ready: {} } };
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
  const s = state;
  if (s.phase !== 'trade') throw new Error('게임이 끝났어요');
  if (t === 'tick') {
    if (now < s.deadline) throw new Error('__noop');
    return resolve(s, now, players);
  }
  if (!s.order.includes(uid)) throw new Error('참가자가 아니에요');
  const n = s.cos.length;
  if (t === 'ready') {
    const q = Array.isArray(move.orders) ? move.orders.slice(0, n).map((v) => Math.trunc(Number(v) || 0)) : [];
    while (q.length < n) q.push(0);
    q.forEach((k, c) => { if (k < -s.hold[uid][c]) throw new Error(`${s.cos[c].name} 주식이 그만큼 없어요`); if (Math.abs(k) > 100000) throw new Error('__noop'); });
    const hid = new Set(hiddenCos(s)); // 가격이 가려진 회사는 살 수 있는 만큼만 체결돼요
    if (orderCost(q.map((k, c) => (hid.has(c) && k > 0 ? 0 : k)), s.prices) > s.cash[uid]) throw new Error('현금이 부족해요');
    const next = { ...s, orders: { ...s.orders, [uid]: q }, ready: { ...s.ready, [uid]: true } };
    if (next.order.every((u) => next.ready[u])) return resolve(next, now, players);
    return { state: next };
  }
  if (t === 'secret') {
    const c = Number(move.c);
    if (!Number.isInteger(c) || c < 0 || c >= n) throw new Error('회사를 골라 주세요');
    if (s.secretUsed?.[uid]) throw new Error('시크릿은 한 번만 쓸 수 있어요');
    if (s.round >= s.rounds) throw new Error('마지막 라운드에는 시크릿을 쓸 수 없어요');
    return { state: { ...s, secretUsed: { ...(s.secretUsed || {}), [uid]: { c, r: s.round } }, secretReq: { ...(s.secretReq || {}), [uid]: c } } };
  }
  if (t === 'unready') {
    if (!s.ready[uid]) throw new Error('__noop');
    const ready = { ...s.ready }; delete ready[uid];
    return { state: { ...s, ready } };
  }
  throw new Error('알 수 없는 동작이에요');
}

// ── 서버 진행용 ──
export function deal(room) {
  const order = Object.keys(room.players || {}).sort((x, y) => (room.players[x].joinedAt || 0) - (room.players[y].joinedAt || 0));
  if (order.length < MIN_P || order.length > MAX_P) throw new Error(`알쏭달쏭 거래소는 ${MIN_P}~${MAX_P}명이에요`);
  const rounds = ROUND_CHOICES.includes(Number(room.options?.rounds)) ? Number(room.options.rounds) : 15;
  const cos = makeCompanies();
  const rules = makeRules(cos, rounds);
  const n = cos.length;
  const masks = rules.map((r) => makeMask(r.text));
  const start = Object.fromEntries(order.map((u) => [u, START_CASH]));
  return {
    order, rounds, round: 1, phase: 'trade', deadline: Date.now() + ROUND_MS,
    cos, rules, masks, nextOpen: pickNext(masks, revealsLeft(rounds, 0)), log: [],
    prices: Array(n).fill(START_PRICE), hist: Array.from({ length: n }, () => [START_PRICE]),
    cash: { ...start }, hold: Object.fromEntries(order.map((u) => [u, Array(n).fill(0)])),
    orders: {}, ready: {}, assets: { ...start }, last: null,
    secrets: [], secretUsed: {}, secretReq: {},
  };
}
export function split(full) {
  const { rules, masks, cash, hold, orders, secretUsed, secretReq, ...pub } = full;
  const done = full.phase === 'done';
  pub.ruleView = rules.map((r, i) => masked(r.text, done ? masks[i].map(() => true) : masks[i])); // 가린 낱말은 글자 수만
  pub.ruleLv = rules.map((r) => TEMPLATES[r.t].lv);
  // 시크릿이 걸린 회사: 주가·그래프·매매 현황·보유총량을 안 보내요. 걸린 동안은 자산 금액도 숨기고 순위만
  const hid = hiddenCos(full);
  pub.hidden = hid;
  if (hid.length) {
    pub.prices = full.prices.map((p, c) => (hid.includes(c) ? null : p));
    pub.hist = full.hist.map((h, c) => { if (!hid.includes(c)) return h; const from = Math.min(...full.secrets.filter((x) => x.c === c && full.round >= x.from && full.round <= x.to).map((x) => x.from)); return h.slice(0, from - 1); });
    if (full.last) pub.last = { ...full.last, buy: full.last.buy.map((v, c) => (hid.includes(c) ? null : v)), sell: full.last.sell.map((v, c) => (hid.includes(c) ? null : v)), held: full.last.held.map((v, c) => (hid.includes(c) ? null : v)) };
    pub.rankOrder = [...full.order].sort((a, b) => (full.assets[b] || 0) - (full.assets[a] || 0));
    pub.assets = null;
  }
  if (done) { pub.hold = hold; pub.cash = cash; }
  const mine = Object.fromEntries(full.order.map((u) => [u, { cash: cash[u], hold: hold[u], order: orders[u] || null, round: full.round, secret: secretUsed?.[u] || null }]));
  return { pub, mine };
}
