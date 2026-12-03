// 칭호 — 게임 기록으로 자동으로 얻고, 옷장에서 골라 이름 위에 달아요 (돈·인장으로는 살 수 없어요)
// 브라우저와 서버(/api/shop 장착 확인)가 같이 써요.

// 모든 게임 한 판씩 (전국 일주) — 숨긴 게임·준비 중 게임 빼고
export const TOUR_GAMES = ['numbers', 'mystery', 'combo', 'seedpoker', 'memorypoker', 'stock', 'hiddenword', 'typing', 'assassin', 'dongsang', 'drawrelay', 'underdog', 'tichu', 'chosung', 'rummikub', 'merge', 'omok', 'janggi', 'lexio', 'skullking', 'parade', 'splendor', 'avalon'];

export const RARITY = { rare: '희귀', hero: '영웅', legend: '전설' };

const plays = (p) => Object.values(p?.stats || {}).reduce((a, s) => a + (Number(s?.plays) || 0), 0);
const wins = (p, g) => Number(p?.stats?.[g]?.wins) || 0;
const played = (p, g) => (g === 'merge' ? (Number(p?.best?.merge) || 0) > 0 : (Number(p?.stats?.[g]?.plays) || 0) > 0);

// need: (프로필, ctx) → [지금 값, 목표]
export const TITLES = [
  { id: 'ttl_regular', name: '단골손님', rarity: 'rare', how: '아무 게임 100판', need: (p) => [plays(p), 100] },
  { id: 'ttl_mania', name: '보드게임 마니아', rarity: 'hero', how: '아무 게임 300판', need: (p) => [plays(p), 300] },
  { id: 'ttl_tour', name: '전국 일주', rarity: 'hero', how: '모든 게임을 한 판씩', need: (p) => [TOUR_GAMES.filter((g) => played(p, g)).length, TOUR_GAMES.length] },
  { id: 'ttl_streak5', name: '연승 행진', rarity: 'rare', how: '5연승 (아무 게임)', need: (p) => [Number(p?.bestStreak) || 0, 5] },
  { id: 'ttl_streak10', name: '무적의 승부사', rarity: 'legend', how: '10연승 (아무 게임)', need: (p) => [Number(p?.bestStreak) || 0, 10] },
  { id: 'ttl_gem', name: '보석왕', rarity: 'hero', how: '보석 상인 30승', need: (p) => [wins(p, 'splendor'), 30] },
  { id: 'ttl_pirate', name: '해적왕의 예언자', rarity: 'hero', how: '해적 선장의 예언 30승', need: (p) => [wins(p, 'skullking'), 30] },
  { id: 'ttl_market', name: '시장의 큰손', rarity: 'hero', how: '알쏭달쏭 거래소 20승', need: (p) => [wins(p, 'stock'), 20] },
  { id: 'ttl_word', name: '언어의 마술사', rarity: 'hero', how: '유사도 게임 20승', need: (p) => [wins(p, 'hiddenword'), 20] },
  { id: 'ttl_omok', name: '오목 고수', rarity: 'rare', how: '오목 50승', need: (p) => [wins(p, 'omok'), 50] },
  { id: 'ttl_janggi', name: '장기 명인', rarity: 'hero', how: '장기 30승', need: (p) => [wins(p, 'janggi'), 30] },
  { id: 'ttl_knight', name: '원탁의 기사', rarity: 'hero', how: '아서왕 원정대 30승', need: (p) => [wins(p, 'avalon'), 30] },
  { id: 'ttl_poker', name: '포커페이스', rarity: 'hero', how: '서포트 포커 30승', need: (p) => [wins(p, 'seedpoker'), 30] },
  { id: 'ttl_coop', name: '환상의 짝꿍', rarity: 'rare', how: '협동 게임 성공 30번', need: (p) => [wins(p, 'dongsang') + wins(p, 'drawrelay'), 30] },
  { id: 'ttl_merge', name: '합체의 달인', rarity: 'hero', how: '동글동글 합체 10,000점', need: (p) => [Number(p?.best?.merge) || 0, 10000] },
  { id: 'ttl_friends', name: '마당발', rarity: 'rare', how: '친구 20명', need: (p) => [Object.keys(p?.friends || {}).length, 20] },
  { id: 'ttl_seal', name: '인장 수집가', rarity: 'legend', how: '지금까지 모은 인장 500개', need: (p) => [(Number(p?.garnets) || 0) + (Number(p?.spent) || 0), 500] },
  { id: 'ttl_fame', name: '명예의 전당', rarity: 'legend', how: '아무 게임 명예의 전당 1위', need: (p, ctx) => [ctx?.fame ? 1 : 0, 1] },
];
export const titleById = (id) => TITLES.find((t) => t.id === id) || null;
export function titleProgress(p, t, ctx = {}) { const [now, goal] = t.need(p, ctx); return { now: Math.min(now, goal), goal, done: now >= goal }; }
export const titleEarned = (p, id, ctx = {}) => { const t = titleById(id); return !!t && titleProgress(p, t, ctx).done; };
