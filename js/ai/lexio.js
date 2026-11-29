// 렉시오 AI
// - 손에서 만들 수 있는 조합(1·2·3·5장)을 모두 찾고, 각 조합의 '아까움'(센 타일·1·2를 쓰는지, 페어·트리플을 깨는지)을 점수로 매겨요
// - 선: 많이 털 수 있는 5장·3장·2장 조합 중 가장 덜 아까운 것. 상대가 거의 다 털었으면 그 사람이 못 받는 장수로
// - 따라가기: 이기는 조합 중 가장 덜 아까운 것. 너무 아까우면 패스 (단, 누가 곧 다 털 것 같으면 막으러 세게)
import { analyze, beats, tileOf, tileKey, rankVal } from '../games/lexio.js';

function combos(hand, N) {
  const out = [];
  const byNum = {};
  hand.forEach((id) => (byNum[tileOf(id).num] ||= []).push(id));
  hand.forEach((id) => out.push([id]));
  for (const g of Object.values(byNum)) {
    const s = g.sort((a, b) => tileKey(a, N) - tileKey(b, N));
    for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) {
      out.push([s[i], s[j]]);
      for (let k = j + 1; k < s.length; k++) out.push([s[i], s[j], s[k]]);
    }
  }
  const h = hand, n = h.length;
  if (n >= 5) for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) for (let d = c + 1; d < n; d++) for (let e = d + 1; e < n; e++) {
    const ids = [h[a], h[b], h[c], h[d], h[e]];
    if (analyze(ids, N)) out.push(ids);
  }
  return out.map((ids) => ({ ids, c: analyze(ids, N) })).filter((x) => x.c);
}

// 아까움 점수: 낮을수록 내기 좋은 조합
function cost(ids, hand, N) {
  const cnt = {};
  hand.forEach((id) => { const n = tileOf(id).num; cnt[n] = (cnt[n] || 0) + 1; });
  const used = {};
  ids.forEach((id) => { const n = tileOf(id).num; used[n] = (used[n] || 0) + 1; });
  let c = 0;
  for (const id of ids) {
    const r = rankVal(tileOf(id).num, N); // 0(3) ~ N-1(2)
    c += (r / (N - 1)) ** 2 * 4;          // 센 타일일수록 아까워요
    if (tileOf(id).num === 2) c += 3;     // 2는 남으면 벌칙도 2배라 아끼되, 너무 늦게까지 쥐진 않게
  }
  for (const [n, u] of Object.entries(used)) if (cnt[n] > u) c += 2.5; // 페어·트리플을 깨면 손해
  return c / ids.length;                  // 한 장당 아까움 (많이 털수록 이득)
}

export function think(state, uid) {
  if (state.phase !== 'play') return null;
  const idx = state.order.indexOf(uid);
  if (idx < 0 || state.turn !== idx) return null;
  const N = state.N;
  const hand = state.hands[uid];
  const all = combos(hand, N);
  const finish = all.find((x) => x.ids.length === hand.length && (!state.top || beats(x.c, state.top)));
  if (finish) return { type: 'play', cards: finish.ids }; // 한 번에 다 털 수 있으면 끝내요

  const others = state.order.filter((u) => u !== uid);
  const minLeft = Math.min(...others.map((u) => state.hands[u].length));
  const danger = minLeft <= 3; // 누가 곧 다 털어요
  const twosLeft = hand.filter((id) => tileOf(id).num === 2).length;

  if (!state.top) {
    let opts = all;
    if (danger) { // 남은 장수보다 많은 조합으로 시작하면 그 사람은 못 받아요
      const big = all.filter((x) => x.ids.length > minLeft);
      if (big.length) opts = big;
      else return { type: 'play', cards: all.sort((a, b) => b.c.key - a.c.key)[0].ids }; // 어쩔 수 없으면 가장 센 싱글
    }
    // 한 장당 아까움이 가장 적은 조합 (같으면 많이 터는 쪽)
    const pick = opts.map((x) => ({ ...x, s: cost(x.ids, hand, N) - x.ids.length * 0.35 })).sort((a, b) => a.s - b.s)[0];
    return { type: 'play', cards: pick.ids };
  }

  const opts = all.filter((x) => beats(x.c, state.top));
  if (!opts.length) return { type: 'pass' };
  // 마지막으로 낸 사람이 곧 다 털 것 같으면 가장 센 걸로 막아요
  const lastLeft = state.last ? state.hands[state.last]?.length ?? 99 : 99;
  if (danger && (lastLeft <= 3 || minLeft <= 2)) return { type: 'play', cards: opts.sort((a, b) => b.c.key - a.c.key)[0].ids };
  const scored = opts.map((x) => ({ ...x, s: cost(x.ids, hand, N) })).sort((a, b) => a.s - b.s);
  const best = scored[0];
  // 너무 아까우면 패스: 손이 많을수록 잘 참고, 2를 많이 쥐고 있거나 거의 다 털었으면 내요
  const limit = 7.0 + (hand.length <= 5 ? 1.5 : 0) + (twosLeft >= 2 ? 1 : 0) + (state.top.size === 5 ? 1 : 0);
  if (best.s > limit) return { type: 'pass' };
  return { type: 'play', cards: best.ids };
}
