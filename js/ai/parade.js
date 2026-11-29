// 퍼레이드 AI: 낼 수 있는 카드마다 '가져가게 될 카드의 점수'를 계산해서 가장 적게 가져가는 카드를 내요
import { takenBy, scoreAll } from '../games/parade.js';

const col = (id) => id[0];
const val = (id) => Number(id.slice(1));

export function think(state, uid) {
  if (!state.order.includes(uid)) return null;
  if (state.phase === 'pick') {
    if (state.picks[uid]) return null;
    const hand = state.hands[uid];
    let best = null, bestPts = Infinity;
    for (let a = 0; a < hand.length; a++) for (let b = a + 1; b < hand.length; b++) {
      const coll = { ...state.coll, [uid]: [...state.coll[uid], hand[a], hand[b]] };
      const pts = scoreAll({ ...state, coll })[uid].pts;
      if (pts < bestPts) { bestPts = pts; best = [hand[a], hand[b]]; }
    }
    return { type: 'pick', cards: best };
  }
  if (state.phase !== 'play' && state.phase !== 'last') return null;
  if (state.order[state.turnIdx] !== uid) return null;
  const mineCnt = (c) => state.coll[uid].filter((x) => col(x) === c).length;
  const otherMax = (c) => Math.max(0, ...state.order.filter((u) => u !== uid).map((u) => state.coll[u].filter((x) => col(x) === c).length));
  let best = null, bestCost = Infinity;
  for (const card of state.hands[uid]) {
    const taken = takenBy(state.parade, card).map((i) => state.parade[i]);
    let cost = 0;
    const add = {};
    for (const t of taken) add[col(t)] = (add[col(t)] || 0) + 1;
    for (const t of taken) {
      const c = col(t);
      // 그 색을 가장 많이 모으게 되면 1장당 1점이에요
      cost += mineCnt(c) + add[c] > otherMax(c) + (state.order.length === 2 ? 1 : 0) ? 1 : val(t);
    }
    cost += taken.length * 0.3 - val(card) * 0.05 + Math.random() * 0.2; // 높은 카드는 안전할 때 털어요
    if (cost < bestCost) { bestCost = cost; best = card; }
  }
  return best ? { type: 'play', card: best } : null;
}
