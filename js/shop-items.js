// O게임 상점 — 인장으로 사는 꾸미기 아이템 목록 + 구매·장착 규칙
// 브라우저(상점 화면·테스트 모드)와 서버(/api/shop)가 이 파일 하나를 같이 써요. 가격을 여기서만 정하므로 조작할 수 없어요.
//
// 프로필에 저장되는 값 (서버만 바꿀 수 있어요):
//   owned: { [아이템 id]: 산 시각 }
//   equip: { frame, bubble, title, outfit, acc }  → 장착한 아이템 id (없으면 빈 값)
//   spent: 지금까지 상점에서 쓴 인장 (티어는 '보유 + 쓴 인장' = 지금까지 모은 인장으로 정해요)
//
// 아이템 추가 방법: 아래 SHOP_ITEMS에 한 줄 추가
//   { id: '고유 이름', cat: 종류, name: '보여 줄 이름', price: 인장, desc: '설명', img?: '/img/shop/파일.webp', tag?: 'NEW'|'HOT'|'한정' }
//   테두리·말풍선은 id 이름으로 style.css의 .fr-<id> / .bb-<id> 꾸밈을 써요. 의상·액세서리는 img(투명 배경 그림)를 캐릭터 위에 겹쳐요.

export const SHOP_CATS = [
  { id: 'frame', name: '테두리', icon: '◎', hint: '프로필 사진을 두르는 테두리' },
  { id: 'bubble', name: '말풍선', icon: '💬', hint: '채팅할 때 머리 위에 뜨는 말풍선' },
  { id: 'title', name: '칭호', icon: '🏷', hint: '이름 위에 붙는 칭호' },
  { id: 'outfit', name: '의상', icon: '👘', hint: '캐릭터에 입히는 옷' },
  { id: 'acc', name: '액세서리', icon: '🎩', hint: '모자·안경·장신구' },
];

export const SHOP_ITEMS = [
  // ── 테두리 ──
  { id: 'fr_jade', cat: 'frame', name: '비취 테두리', price: 20, desc: '은은하게 빛나는 푸른 옥' },
  { id: 'fr_ruby', cat: 'frame', name: '루비 테두리', price: 20, desc: '붉은 보석을 깎아 만든 테두리' },
  { id: 'fr_gold', cat: 'frame', name: '황금 테두리', price: 40, desc: '반짝이는 순금 장식', tag: 'HOT' },
  { id: 'fr_star', cat: 'frame', name: '별빛 테두리', price: 60, desc: '별 가루가 천천히 돌아요', tag: 'NEW' },
  { id: 'fr_flame', cat: 'frame', name: '불꽃 테두리', price: 80, desc: '타오르는 승부욕', tag: 'NEW' },
  // ── 말풍선 ──
  { id: 'bb_parch', cat: 'bubble', name: '양피지 말풍선', price: 15, desc: '오래된 두루마리 느낌' },
  { id: 'bb_night', cat: 'bubble', name: '밤하늘 말풍선', price: 25, desc: '반짝이는 별이 박힌 남색' },
  { id: 'bb_candy', cat: 'bubble', name: '사탕 말풍선', price: 25, desc: '달콤한 분홍빛', tag: 'NEW' },
  { id: 'bb_gold', cat: 'bubble', name: '황금 말풍선', price: 45, desc: '말 한마디도 품격 있게' },
  // 칭호 · 의상 · 액세서리는 곧 추가돼요
];

export const itemById = (id) => SHOP_ITEMS.find((it) => it.id === id) || null;

// 장착한 아이템 중 실제로 가진 것만 (없는 걸 장착했다고 우겨도 무시)
export function equipOf(p) {
  const out = {};
  const eq = p?.equip && typeof p.equip === 'object' ? p.equip : {};
  const owned = p?.owned && typeof p.owned === 'object' ? p.owned : {};
  for (const c of SHOP_CATS) {
    const id = eq[c.id];
    const it = id && itemById(id);
    if (it && it.cat === c.id && owned[id]) out[c.id] = id;
  }
  return out;
}

// 받침에 맞춰 을/를
const eul = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c <= 11171 && c % 28 ? '을' : '를'); };

function err(status, message) { const e = new Error(message); e.status = status; return e; }

// 구매·장착 규칙 (서버와 테스트 모드가 같이 써요)
// prof: 내 프로필, act: 'buy' | 'equip', id: 아이템 id, cat: (장착 해제할 때) 종류
// → { data: 바꿀 값, fields: 바꿀 필드 이름, msg }
export function shopApply(prof, act, id, cat, now = Date.now()) {
  const p = prof || {};
  const owned = p.owned && typeof p.owned === 'object' ? { ...p.owned } : {};
  const equip = equipOf(p);
  if (act === 'buy') {
    const it = itemById(id);
    if (!it) throw err(404, '없는 아이템이에요');
    if (owned[id]) throw err(409, '이미 가지고 있어요');
    const have = Math.max(0, Math.floor(Number(p.garnets) || 0));
    if (have < it.price) throw err(422, `인장이 ${it.price - have}개 모자라요`);
    const total = have - it.price;
    owned[id] = now;
    equip[it.cat] = id; // 사면 바로 장착
    const ghist = [{ at: now, game: 'shop', item: id, g: -it.price, total }, ...(Array.isArray(p.ghist) ? p.ghist : [])].slice(0, 30);
    return { data: { garnets: total, spent: (Number(p.spent) || 0) + it.price, owned, equip, ghist }, fields: ['garnets', 'spent', 'owned', 'equip', 'ghist'], msg: `${eul(it.name)} 샀어요!` };
  }
  if (act === 'equip') {
    if (id) {
      const it = itemById(id);
      if (!it) throw err(404, '없는 아이템이에요');
      if (!owned[id]) throw err(403, '먼저 사야 해요');
      equip[it.cat] = id;
      return { data: { equip }, fields: ['equip'], msg: `${it.name} 장착!` };
    }
    if (!SHOP_CATS.some((c) => c.id === cat)) throw err(400, '종류가 올바르지 않아요');
    delete equip[cat];
    return { data: { equip }, fields: ['equip'], msg: '장착을 해제했어요' };
  }
  throw err(400, '알 수 없는 요청이에요');
}
