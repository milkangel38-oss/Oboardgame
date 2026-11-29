// 스플렌더 AI: 살 수 있으면 가장 가치 있는 카드를 사고, 아니면 목표 카드에 모자란 보석을 모아요
import { CARDS, NOBLES, COLORS, payFor, bonusOf } from '../games/splendor.js';

const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);

export function think(state, uid) {
  if (state.order[state.turn] !== uid) return null;
  const p = state.ps[uid];
  if (state.phase === 'noble') return { type: 'noble', noble: state.nobleChoices[0] };
  const market = [1, 2, 3].flatMap((lv) => state.market[lv].filter(Boolean));
  const bonus = bonusOf(p);
  // 남은 귀족·바닥 카드가 원하는 색
  const want = Object.fromEntries(COLORS.map((c) => [c, 0]));
  state.nobles.forEach((n) => Object.entries(NOBLES[n].req).forEach(([c, v]) => { if (bonus[c] < v) want[c] += 1.5; }));
  market.forEach((id) => Object.entries(CARDS[id].cost).forEach(([c, v]) => (want[c] += v * 0.1)));
  const missing = (id) => { const card = CARDS[id]; let m = 0; for (const c of COLORS) m += Math.max(0, (card.cost[c] || 0) - bonus[c] - p.tokens[c]); return Math.max(0, m - p.tokens.gold); };

  const all = [...market, ...p.reserved];
  if (state.phase === 'discard') {
    const tgt = target();
    const need = tgt ? CARDS[tgt].cost : {};
    const tokens = { ...p.tokens }, give = {};
    for (let k = 0; k < state.need; k++) {
      const c = COLORS.filter((x) => tokens[x] > 0).sort((a, b) => (tokens[b] - (need[b] || 0)) - (tokens[a] - (need[a] || 0)))[0] || 'gold';
      tokens[c]--; give[c] = (give[c] || 0) + 1;
    }
    return { type: 'discard', tokens: give };
  }
  if (state.phase !== 'play') return null;

  const value = (id) => { const c = CARDS[id]; return c.pts * 10 + want[c.bonus] * 3 + (c.lv === 1 ? 2 : 0) + (p.reserved.includes(id) ? 3 : 0); };
  const buyable = all.filter((id) => payFor(p, CARDS[id])).sort((a, b) => value(b) - value(a));
  if (buyable.length) return { type: 'buy', card: buyable[0] };

  function target() {
    return all.slice().sort((a, b) => (missing(a) * 4 - CARDS[a].pts * 3 - want[CARDS[a].bonus]) - (missing(b) * 4 - CARDS[b].pts * 3 - want[CARDS[b].bonus]))[0];
  }
  const tgt = target();
  const tokenCount = sum(p.tokens);
  // 보석이 많은데 목표가 멀면 예약(황금 받기)
  if (tgt && tokenCount >= 8 && p.reserved.length < 3 && !p.reserved.includes(tgt) && state.bank.gold > 0) return { type: 'reserve', card: tgt };

  const short = tgt ? COLORS.filter((c) => (CARDS[tgt].cost[c] || 0) - bonus[c] - p.tokens[c] > 0) : [];
  const avail = COLORS.filter((c) => state.bank[c] > 0);
  if (short.length === 1 && state.bank[short[0]] >= 4 && (CARDS[tgt].cost[short[0]] || 0) - bonus[short[0]] - p.tokens[short[0]] >= 2) return { type: 'take', colors: [short[0], short[0]] };
  if (avail.length) {
    const pick = [...short.filter((c) => state.bank[c] > 0)];
    for (const c of avail.slice().sort((a, b) => want[b] - want[a] + Math.random() * 0.1)) if (!pick.includes(c)) pick.push(c);
    return { type: 'take', colors: pick.slice(0, Math.min(3, avail.length)) };
  }
  if (p.reserved.length < 3) {
    if (tgt && market.includes(tgt)) return { type: 'reserve', card: tgt };
    if (market.length) return { type: 'reserve', card: market[0] };
  }
  return null; // 할 수 있는 게 없으면 시간 초과로 넘어가요
}
