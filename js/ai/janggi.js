// 장기 AI
// - 알파베타 탐색을 시간 안에서 한 수씩 더 깊게 (반복 심화) 읽어요. 휴대폰이 느리면 덜 깊게, 빠르면 더 깊게.
// - 끝에서는 '잡는 수'만 더 따라가 봐서(정적 탐색) 말을 그냥 내주는 실수를 줄여요.
// - 잡는 수를 먼저(비싼 말을 싼 말로 잡는 순서) 보고, 직전 탐색에서 가장 좋았던 수를 먼저 봐요.
import { legalFrom, inCheck, hasMove, FORMS, pseudo } from '../games/janggi.js';

const W = 9;
const VAL = { R: 13, C: 7, H: 5, E: 3, A: 3, P: 2, K: 0 };
const KING = 10000;
const TIME_MS = 700; // 생각하는 시간 (휴대폰이 느리면 덜 깊게 읽어요)
const apply = (b, from, to) => { const n = b.slice(); n[to] = n[from]; n[from] = ''; return n; };

function evalBoard(b, side) {
  let s = 0;
  for (let i = 0; i < b.length; i++) {
    const p = b[i]; if (!p) continue;
    const r = Math.floor(i / W), c = i % W;
    let v = VAL[p[1]];
    if (p[1] === 'P') { const adv = p[0] === 'c' ? 6 - r : r - 3; v += adv * 0.18 + (adv >= 3 && c >= 3 && c <= 5 ? 0.4 : 0); }
    if (p[1] === 'H' || p[1] === 'C') v += (4 - Math.abs(c - 4)) * 0.06;
    if (p[1] === 'R') v += (p[0] === 'c' ? 9 - r : r) * 0.03; // 차는 앞으로 나와야 힘을 써요
    s += p[0] === side ? v : -v;
  }
  return s;
}
function genMoves(b, side, capturesOnly = false) {
  const out = [];
  for (let i = 0; i < b.length; i++) {
    const p = b[i]; if (!p || p[0] !== side) continue;
    for (const t of pseudo(b, i)) {
      const cap = b[t];
      if (capturesOnly && !cap) continue;
      out.push([i, t, cap ? (cap[1] === 'K' ? KING : VAL[cap[1]] * 10 - VAL[p[1]]) : 0]);
    }
  }
  return out.sort((a, c) => c[2] - a[2]);
}
let deadline = 0, aborted = false, nodes = 0;
function quiesce(b, side, opp, alpha, beta, qd) {
  const stand = evalBoard(b, side);
  if (stand >= beta) return stand;
  if (stand > alpha) alpha = stand;
  if (qd <= 0) return stand;
  for (const [f, t, sc] of genMoves(b, side, true)) {
    if (sc >= KING) return KING;
    const v = -quiesce(apply(b, f, t), opp, side, -beta, -alpha, qd - 1);
    if (v >= beta) return v;
    if (v > alpha) alpha = v;
  }
  return alpha;
}
function negamax(b, side, opp, depth, alpha, beta) {
  if ((++nodes & 255) === 0 && Date.now() > deadline) aborted = true;
  if (aborted) return 0;
  if (depth <= 0) return quiesce(b, side, opp, alpha, beta, 4);
  const moves = genMoves(b, side);
  if (!moves.length) return -evalBoard(b, opp);
  let best = -Infinity;
  for (const [f, t, sc] of moves) {
    if (sc >= KING) return KING + depth; // 궁을 잡을 수 있으면(상대가 장군을 못 피함) 끝
    const v = -negamax(apply(b, f, t), opp, side, depth - 1, -beta, -alpha);
    if (aborted) return 0;
    if (v > best) best = v;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

export function think(state, uid) {
  const side = uid === state.cho ? 'c' : uid === state.han ? 'h' : '';
  if (!side) return null;
  if (state.phase === 'form') return state.forms[side] ? null : { type: 'form', f: FORMS[Math.floor(Math.random() * FORMS.length)] };
  if (state.phase !== 'play' || state.turn !== side) return null;
  const opp = side === 'c' ? 'h' : 'c';
  const b0 = state.board;
  // 뿌리에서는 진짜로 둘 수 있는 수만 (내 궁이 잡히는 수 제외)
  let root = [];
  for (let i = 0; i < b0.length; i++) if (b0[i] && b0[i][0] === side) for (const t of legalFrom(b0, i)) root.push([i, t, b0[t] ? VAL[b0[t][1]] * 10 - VAL[b0[i][1]] : 0]);
  if (!root.length) return state.check ? null : { type: 'pass' };
  for (const [f, t] of root) { const nb = apply(b0, f, t); if (inCheck(nb, opp) && !hasMove(nb, opp)) return { type: 'move', from: f, to: t }; } // 외통
  root.sort((a, c) => c[2] - a[2] || Math.random() - 0.5);
  deadline = Date.now() + TIME_MS; nodes = 0;
  let best = root[0];
  for (let depth = 1; depth <= 6; depth++) {
    aborted = false;
    let alpha = -Infinity, cur = null;
    const scored = [];
    for (const m of root) {
      const v = -negamax(apply(b0, m[0], m[1]), opp, side, depth - 1, -Infinity, -alpha); // (같은 점수끼리는 처음 섞은 순서로 — 여기에 무작위 값을 더하면 가지치기 값과 섞여 엉뚱한 수를 골라요)
      if (aborted) break;
      scored.push([m, v]);
      if (v > alpha + 1e-9) { alpha = v; cur = m; }
    }
    if (aborted) { if (cur && scored.length > root.length / 2) best = cur; break; }
    best = cur;
    // 다음 깊이에서는 좋은 수부터
    root = scored.sort((a, c) => c[1] - a[1]).map((x) => x[0]);
    if (alpha >= KING) break;
  }
  return { type: 'move', from: best[0], to: best[1] };
}
export const ready = (state, uid) => {
  const side = uid === state.cho ? 'c' : uid === state.han ? 'h' : '';
  return !!side && ((state.phase === 'form' && !state.forms[side]) || (state.phase === 'play' && state.turn === side));
};
