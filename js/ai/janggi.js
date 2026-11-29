// 장기 AI: 2수 앞(내 수 → 상대의 가장 좋은 대응)까지 보고, 기물 점수 + 위치 점수가 가장 좋은 수를 골라요
import { legalFrom, inCheck, hasMove, FORMS } from '../games/janggi.js';

const W = 9;
const VAL = { R: 13, C: 7, H: 5, E: 3, A: 3, P: 2, K: 1000 };
const apply = (b, from, to) => { const n = b.slice(); n[to] = n[from]; n[from] = ''; return n; };

function allMoves(b, side) {
  const out = [];
  for (let i = 0; i < b.length; i++) if (b[i] && b[i][0] === side) for (const t of legalFrom(b, i)) out.push([i, t]);
  return out;
}
// 평가: 기물 점수 차 + 졸이 앞으로 나간 정도 + 말·포가 가운데로 나온 정도
function evalBoard(b, side) {
  let s = 0;
  for (let i = 0; i < b.length; i++) {
    const p = b[i]; if (!p) continue;
    const r = Math.floor(i / W), c = i % W;
    let v = VAL[p[1]];
    if (p[1] === 'P') v += (p[0] === 'c' ? 6 - r : r - 3) * 0.15;
    if (p[1] === 'H' || p[1] === 'C') v += (4 - Math.abs(c - 4)) * 0.05;
    s += p[0] === side ? v : -v;
  }
  return s;
}

export function think(state, uid) {
  const side = uid === state.cho ? 'c' : uid === state.han ? 'h' : '';
  if (!side) return null;
  if (state.phase === 'form') return state.forms[side] ? null : { type: 'form', f: FORMS[Math.floor(Math.random() * FORMS.length)] };
  if (state.phase !== 'play' || state.turn !== side) return null;
  const opp = side === 'c' ? 'h' : 'c';
  const mine = allMoves(state.board, side);
  if (!mine.length) return state.check ? null : { type: 'pass' };
  let best = null, bestScore = -Infinity;
  for (const [f, t] of mine.sort(() => Math.random() - 0.5)) {
    const b1 = apply(state.board, f, t);
    const chk = inCheck(b1, opp);
    if (chk && !hasMove(b1, opp)) return { type: 'move', from: f, to: t }; // 외통
    const replies = allMoves(b1, opp);
    let worst = Infinity;
    if (!replies.length) worst = evalBoard(b1, side); // 상대가 쉬어야 함
    for (const [f2, t2] of replies) {
      const b2 = apply(b1, f2, t2);
      let v = evalBoard(b2, side);
      // 상대 수 뒤에 내가 바로 잡을 수 있는 가장 큰 말 (한 수 더 내다보기, 반만 반영)
      if (v < worst) {
        let gain = 0;
        for (let i = 0; i < b2.length; i++) if (b2[i] && b2[i][0] === side) for (const x of legalFrom(b2, i)) if (b2[x]) gain = Math.max(gain, VAL[b2[x][1]] - (inCheck(apply(b2, i, x), side) ? 99 : 0) - VAL[b2[i][1]] * 0.3);
        v += Math.min(gain, 20) * 0.5;
      }
      if (v < worst) worst = v;
      if (worst <= bestScore) break; // 가지치기
    }
    const sc = worst + (chk ? 0.3 : 0) + Math.random() * 0.05;
    if (sc > bestScore) { bestScore = sc; best = [f, t]; }
  }
  return { type: 'move', from: best[0], to: best[1] };
}
