// 시드포커 AI: 가장 낮은 카드가 가장 높은 시드를 받는 규칙을 보고 내 예상 합을 어림해서 카드·베팅을 정해요
import { minBet } from '../games/seedpoker.js';

// 내 카드가 받을 시드 어림: 베팅하는 사람 3명쯤 중 내 카드가 몇 번째로 낮을지
function strength(card, seeds) {
  const s = [...seeds].sort((a, b) => b - a);
  const k = Math.min(s.length - 1, Math.round(((card - 1) / 14) * 2));
  return card + (s[Math.max(0, k)] || 0);
}
const extreme = (c) => c + (c <= 4 ? 3 : 0);

export function think(state, uid) {
  const cur = state.turnOrder?.[state.turnIdx];
  if (cur !== uid) return null;
  const card = state.hands[uid];
  if (state.phase === 'action') {
    if (state.pending && state.pending.uid === uid) {
      const nw = state.pending.card;
      return { type: 'keep', keep: extreme(nw) > extreme(card) ? 'new' : 'old' };
    }
    if (card <= 4 || card >= 13) return { type: 'seed' };
    return state.deck.length >= 2 ? { type: 'draw' } : { type: 'seed' };
  }
  if (state.phase === 'bet') {
    const s = strength(card, state.seeds) + Math.random() * 2 - 1;
    const min = minBet(state), chips = state.chips[uid];
    let want = s >= 21 ? 3 : s >= 18 ? 2 : s >= 15 ? 1 : 0;
    if (want && want < min) want = s >= 16 ? min : 0;
    want = Math.min(want, chips, 3);
    if (!want || want < min) return { type: 'fold' };
    return { type: 'bet', n: want };
  }
  return null;
}
