// 오목 AI: 빈 칸마다 '내가 두면 얼마나 좋은가(공격) + 상대가 두면 얼마나 위험한가(수비)'를 점수로 매겨 가장 높은 곳에 둬요
import { fiveLine, isDoubleThree } from '../games/omok.js';

const N = 15;
const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];

// idx에 color를 놓았을 때 한 방향의 모양 점수
function lineScore(board, idx, color, dx, dy) {
  const x0 = idx % N, y0 = Math.floor(idx / N);
  let count = 1, open = 0, gap = 0;
  for (const s of [1, -1]) {
    let x = x0 + dx * s, y = y0 + dy * s, usedGap = false;
    while (x >= 0 && y >= 0 && x < N && y < N) {
      const v = board[y * N + x];
      if (v === color) { count++; }
      else if (v === '0' && !usedGap) {
        // 한 칸 띄고 내 돌이 이어지면(X.XX) 반쯤 이어진 것으로 봐요
        const nx = x + dx * s, ny = y + dy * s;
        if (nx >= 0 && ny >= 0 && nx < N && ny < N && board[ny * N + nx] === color) { usedGap = true; gap++; }
        else { open++; break; }
      } else break;
      x += dx * s; y += dy * s;
    }
  }
  if (count >= 5 && !gap) return 1e6;
  if (count >= 5) return 9000; // 띈 5 → 한 수 더 두면 완성되는 4
  if (count === 4) return gap ? (open ? 6000 : 900) : open === 2 ? 50000 : open === 1 ? 6000 : 0;
  if (count === 3) return open === 2 ? (gap ? 1500 : 2500) : open === 1 ? 200 : 0;
  if (count === 2) return open === 2 ? 120 : open === 1 ? 15 : 0;
  return open === 2 ? 4 : 1;
}
const cellScore = (board, idx, color) => DIRS.reduce((s, [dx, dy]) => s + lineScore(board, idx, color, dx, dy), 0);

export function think(state, uid) {
  if (state.phase !== 'play') return null;
  const color = uid === state.black ? 1 : uid === state.white ? 2 : 0;
  if (!color || color !== state.turn) return null;
  const me = String(color), opp = color === 1 ? '2' : '1';
  const b = state.board;
  if (!b.includes('1') && !b.includes('2')) return { type: 'place', i: 7 * N + 7 };
  let best = -1, bestScore = -Infinity;
  for (let i = 0; i < N * N; i++) {
    if (b[i] !== '0') continue;
    // 주변 2칸 안에 돌이 있는 자리만 봐요
    const x = i % N, y = Math.floor(i / N);
    let near = false;
    for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < N && yy < N && b[yy * N + xx] !== '0') { near = true; break; }
    }
    if (!near) continue;
    const placed = b.slice(0, i) + me + b.slice(i + 1);
    const win = fiveLine(placed, i, me);
    if (win) return { type: 'place', i };
    if (isDoubleThree(b, i, color)) continue; // 33 금지
    const sc = cellScore(b, i, me) * 1.15 + cellScore(b, i, opp) + Math.random() * 3 - Math.abs(x - 7) * 0.2 - Math.abs(y - 7) * 0.2;
    if (sc > bestScore) { bestScore = sc; best = i; }
  }
  if (best < 0) best = b.indexOf('0');
  return best < 0 ? null : { type: 'place', i: best };
}
