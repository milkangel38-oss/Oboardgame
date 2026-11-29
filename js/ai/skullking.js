// 스컬킹 AI: 카드마다 '이길 확률'을 어림해 예측하고, 예측보다 덜 이겼으면 이기는 카드를, 다 채웠으면 지는 카드를 내요
import { CARDS, canPlay, trickWinner } from '../games/skullking.js';

function power(id, n) {
  const c = CARDS[id];
  const f = Math.sqrt(4 / Math.max(2, n)); // 사람이 많을수록 숫자 카드로 이기기 어려워요
  if (c.kind === 'king') return 0.95;
  if (c.kind === 'pirate') return 0.8;
  if (c.kind === 'mermaid') return 0.6;
  if (c.kind === 'escape') return 0;
  if (c.suit === 'k') return Math.min(0.9, (0.15 + c.rank / 14 * 0.65) * (0.6 + 0.4 * f));
  return c.rank >= 13 ? 0.45 * f : c.rank >= 11 ? 0.28 * f : c.rank >= 9 ? 0.12 * f : 0.03;
}
const rankOf = (id) => { const c = CARDS[id]; return c.kind === 'num' ? (c.suit === 'k' ? 20 : 0) + c.rank : { escape: -1, mermaid: 40, pirate: 50, king: 60 }[c.kind]; };

export function think(state, uid) {
  if (!state.order.includes(uid)) return null;
  const n = state.order.length;
  const hand = state.hands[uid];
  if (state.phase === 'bid') {
    if (state.bids[uid] !== null) return null;
    const est = hand.reduce((s, id) => s + power(id, n), 0);
    const cards = state.rounds[state.ri];
    return { type: 'bid', bid: Math.max(0, Math.min(cards, Math.round(est - 0.1))) };
  }
  if (state.phase !== 'play' || state.order[state.turnIdx] !== uid) return null;
  const legal = hand.filter((id) => canPlay(hand, state.trick, id));
  const need = state.bids[uid] - state.won[uid];
  const last = state.trick.length === n - 1;
  const wins = (id) => trickWinner([...state.trick, { uid, card: id }]).idx === state.trick.length;
  const byRank = (a, b) => rankOf(a) - rankOf(b);
  if (need > 0) {
    const w = legal.filter(wins).sort(byRank);
    if (w.length) return { type: 'play', card: last ? w[0] : w[w.length - 1] };
    return { type: 'play', card: legal.sort(byRank)[0] }; // 못 이기면 가장 약한 카드를 버려요
  }
  if (!state.trick.length) {
    // 이기면 안 되는데 선이면: 도망 → 가장 낮은 숫자
    const esc = legal.find((id) => CARDS[id].kind === 'escape');
    return { type: 'play', card: esc || legal.sort(byRank)[0] };
  }
  const lose = legal.filter((id) => !wins(id)).sort(byRank);
  if (lose.length) return { type: 'play', card: lose[lose.length - 1] }; // 지는 카드 중 가장 센 것부터 털어요
  return { type: 'play', card: legal.sort(byRank)[0] };
}
