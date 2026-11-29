// 렉시오 AI: 손에서 만들 수 있는 조합을 모두 찾아, 선이면 약한 조합부터 많이 털고, 따라갈 때는 이기는 가장 약한 조합을 내요
import { analyze, beats, tileOf, tileKey } from '../games/lexio.js';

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
const twos = (ids) => ids.filter((id) => tileOf(id).num === 2).length;

export function think(state, uid) {
  if (state.phase !== 'play') return null;
  const idx = state.order.indexOf(uid);
  if (idx < 0 || state.turn !== idx) return null;
  const hand = state.hands[uid];
  const all = combos(hand, state.N);
  if (!state.top) {
    // 선: 다 털 수 있으면 털고, 아니면 5장 > 3장 > 2장 > 1장 순으로 가장 약한 조합
    const finish = all.find((x) => x.ids.length === hand.length);
    if (finish) return { type: 'play', cards: finish.ids };
    for (const size of [5, 3, 2, 1]) {
      const opts = all.filter((x) => x.c.size === size && (twos(x.ids) === 0 || hand.length <= 6)).sort((a, b) => a.c.key - b.c.key);
      if (opts.length) return { type: 'play', cards: opts[0].ids };
    }
    const low = all.filter((x) => x.c.size === 1).sort((a, b) => a.c.key - b.c.key)[0];
    return { type: 'play', cards: low.ids };
  }
  const opts = all.filter((x) => beats(x.c, state.top)).sort((a, b) => a.c.key - b.c.key);
  if (!opts.length) return { type: 'pass' };
  const pick = opts.find((x) => x.ids.length === hand.length) || opts[0];
  // 아직 손이 많은데 2를 써야만 이길 수 있으면 아껴 둬요 (가끔은 그냥 내요)
  if (twos(pick.ids) && hand.length > 5 && Math.random() < 0.6) return { type: 'pass' };
  return { type: 'play', cards: pick.ids };
}
