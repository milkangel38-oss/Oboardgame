// 오목 AI
// ① 후보 고르기: 빈 칸마다 '내가 두면 좋은 정도 + 상대가 두면 위험한 정도'를 점수로 매겨 상위 몇 곳만 봐요
// ② 3수 앞 읽기: 내 수 → 상대 응수 → 내 수 를 알파베타로 읽고, 판 전체의 5칸 창(window) 점수로 평가해요
// ③ 꼭 둬야 하는 수: 바로 이기는 자리, 상대가 바로 이기는 자리 막기, 상대 열린 4 막기는 읽기 전에 먼저 처리
import { fiveLine, isDoubleThree } from '../games/omok.js';

const N = 15;
const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];

function lineScore(board, idx, color, dx, dy) {
  const x0 = idx % N, y0 = Math.floor(idx / N);
  let count = 1, open = 0, gap = 0;
  for (const s of [1, -1]) {
    let x = x0 + dx * s, y = y0 + dy * s, usedGap = false;
    while (x >= 0 && y >= 0 && x < N && y < N) {
      const v = board[y * N + x];
      if (v === color) { count++; }
      else if (v === '0' && !usedGap) {
        const nx = x + dx * s, ny = y + dy * s;
        if (nx >= 0 && ny >= 0 && nx < N && ny < N && board[ny * N + nx] === color) { usedGap = true; gap++; }
        else { open++; break; }
      } else break;
      x += dx * s; y += dy * s;
    }
  }
  if (count >= 5 && !gap) return 1e6;
  if (count >= 5) return 9000;
  if (count === 4) return gap ? (open ? 6000 : 900) : open === 2 ? 50000 : open === 1 ? 6000 : 0;
  if (count === 3) return open === 2 ? (gap ? 1500 : 2500) : open === 1 ? 200 : 0;
  if (count === 2) return open === 2 ? 120 : open === 1 ? 15 : 0;
  return open === 2 ? 4 : 1;
}
const cellScore = (board, idx, color) => DIRS.reduce((s, [dx, dy]) => s + lineScore(board, idx, color, dx, dy), 0);

// 판 전체 평가: 모든 5칸 창에서 한 색만 있으면 그 개수에 따라 점수
const WIN = []; // 5칸 창 목록
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const [dx, dy] of DIRS) {
  const ex = x + dx * 4, ey = y + dy * 4;
  if (ex < 0 || ex >= N || ey >= N) continue;
  WIN.push([0, 1, 2, 3, 4].map((k) => (y + dy * k) * N + x + dx * k));
}
const WV = [0, 1, 12, 160, 3200, 1e6];
function evaluate(b, me, op) {
  let s = 0;
  for (const w of WIN) {
    let m = 0, o = 0;
    for (const i of w) { const v = b[i]; if (v === me) m++; else if (v === op) o++; }
    if (m && !o) s += WV[m]; else if (o && !m) s -= WV[o] * 1.25;
  }
  return s;
}
const put = (b, i, c) => b.slice(0, i) + c + b.slice(i + 1);
const legal = (b, i, c) => b[i] === '0' && (fiveLine(put(b, i, c), i, c) || !isDoubleThree(b, i, Number(c)));

function candidates(b, me, op, k) {
  const out = [];
  for (let i = 0; i < N * N; i++) {
    if (b[i] !== '0') continue;
    const x = i % N, y = Math.floor(i / N);
    let near = false;
    for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < N && yy < N && b[yy * N + xx] !== '0') { near = true; break; }
    }
    if (!near) continue;
    out.push([i, cellScore(b, i, me) * 1.1 + cellScore(b, i, op)]);
  }
  return out.sort((a, b2) => b2[1] - a[1]).slice(0, k).map((x) => x[0]);
}

function search(b, me, op, depth, alpha, beta, root) {
  if (depth === 0) return evaluate(b, root.me, root.op) * (me === root.me ? 1 : -1);
  let best = -Infinity;
  for (const i of candidates(b, me, op, depth >= 2 ? 9 : 7)) {
    if (!legal(b, i, me)) continue;
    const nb = put(b, i, me);
    let v;
    if (fiveLine(nb, i, me)) v = 1e7 + depth; // 이기는 수는 빠를수록 좋아요
    else v = -search(nb, op, me, depth - 1, -beta, -alpha, root);
    if (v > best) best = v;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best === -Infinity ? 0 : best;
}

export function think(state, uid) {
  if (state.phase !== 'play') return null;
  const color = uid === state.black ? 1 : uid === state.white ? 2 : 0;
  if (!color || color !== state.turn) return null;
  const me = String(color), op = color === 1 ? '2' : '1';
  const b = state.board;
  if (!b.includes('1') && !b.includes('2')) return { type: 'place', i: 7 * N + 7 };
  const cands = candidates(b, me, op, 14).filter((i) => legal(b, i, me));
  if (!cands.length) { const i = b.indexOf('0'); return i < 0 ? null : { type: 'place', i }; }
  // ③ 꼭 둘 자리
  for (const i of cands) if (fiveLine(put(b, i, me), i, me)) return { type: 'place', i };          // 바로 이김
  const block = cands.filter((i) => fiveLine(put(b, i, op), i, op));                                   // 상대가 바로 이기는 자리
  if (block.length) return { type: 'place', i: block[0] };
  // ② 3수 앞 읽기
  let best = cands[0], bestV = -Infinity;
  const root = { me, op };
  for (const i of cands) {
    const nb = put(b, i, me);
    const v = -search(nb, op, me, 2, -Infinity, -bestV, root) + Math.random() * 2;
    if (v > bestV) { bestV = v; best = i; }
  }
  return { type: 'place', i: best };
}
export const ready = (state, uid) => state.phase === 'play' && ((uid === state.black && state.turn === 1) || (uid === state.white && state.turn === 2));
