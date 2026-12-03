// O게임 상점 — 인장으로 사는 꾸미기 아이템 목록 + 구매·장착 규칙
// 브라우저(상점 화면·테스트 모드)와 서버(/api/shop)가 이 파일 하나를 같이 써요. 가격을 여기서만 정하므로 조작할 수 없어요.
//
// 프로필에 저장되는 값 (서버만 바꿀 수 있어요):
//   owned: { [아이템 id]: 산 시각 }
//   equip: { hat, glasses, top, bottom, shoes, hand, bg, frame, bubble, title }  → 장착한 아이템 id (없으면 빈 값)
//   spent: 지금까지 상점에서 쓴 인장 (티어는 '보유 + 쓴 인장' = 지금까지 모은 인장으로 정해요)
//
// 아이템 추가 방법: 아래 SHOP_ITEMS에 한 줄 추가
//   { id: '고유 이름', cat: 종류, name: '보여 줄 이름', price: 인장, desc: '설명', img?: '/img/shop/파일.webp', tag?: 'NEW'|'HOT'|'한정' }
//   테두리·말풍선은 id 이름으로 style.css의 .fr-<id> / .bb-<id> 꾸밈을 써요. 아바타 아이템은 avatar-maker.js의 ITEM_ART에 같은 id로 그림을 그려요.

export const SHOP_CATS = [
  { id: 'hat', name: '모자', icon: '🎩', hint: '머리에 쓰는 모자·머리띠', avatar: true },
  { id: 'glasses', name: '안경', icon: '👓', hint: '안경·선글라스', avatar: true },
  { id: 'top', name: '상의', icon: '👕', hint: '아바타 윗옷', avatar: true },
  { id: 'bottom', name: '하의', icon: '👖', hint: '바지·치마', avatar: true },
  { id: 'shoes', name: '신발', icon: '👟', hint: '아바타 신발', avatar: true },
  { id: 'hand', name: '소품', icon: '🎲', hint: '손에 드는 소품', avatar: true },
  { id: 'bg', name: '배경', icon: '🖼', hint: '아바타 뒤 배경', avatar: true },
  { id: 'frame', name: '테두리', icon: '◎', hint: '프로필 칸을 두르는 테두리' },
  { id: 'bubble', name: '말풍선', icon: '💬', hint: '채팅할 때 머리 위에 뜨는 말풍선' },
  { id: 'title', name: '칭호', icon: '🏷', hint: '이름 위에 붙는 칭호' },
];

export const SHOP_ITEMS = [
  // ── 아바타: 모자 ──
  { id: 'hat_gat', cat: 'hat', name: '선비 갓', price: 45, desc: '대나무로 엮은 검은 갓', tag: 'NEW' },
  { id: 'hat_binyeo', cat: 'hat', name: '금비녀', price: 25, desc: '쪽머리에 꽂는 금빛 비녀', tag: 'NEW' },
  { id: 'hat_jokduri', cat: 'hat', name: '족두리', price: 60, desc: '오색 구슬 장식', tag: 'NEW' },
  { id: 'hat_beanie', cat: 'hat', name: '털실 비니', price: 20, desc: '포근한 빨간 털모자' },
  { id: 'hat_cat', cat: 'hat', name: '고양이 머리띠', price: 30, desc: '냥냥 귀여움 두 배' },
  { id: 'hat_wizard', cat: 'hat', name: '마법사 모자', price: 50, desc: '별이 반짝이는 고깔' },
  { id: 'hat_crown', cat: 'hat', name: '황금 왕관', price: 90, desc: '오늘의 승자는 나', tag: 'HOT' },
  // ── 아바타: 안경 ──
  { id: 'gl_round', cat: 'glasses', name: '동그란 안경', price: 15, desc: '똑똑해 보이는 효과' },
  { id: 'gl_sun', cat: 'glasses', name: '선글라스', price: 25, desc: '포커페이스 완성' },
  { id: 'gl_mono', cat: 'glasses', name: '신사 외눈안경', price: 35, desc: '흠, 흥미롭군요' },
  // ── 아바타: 상의 ──
  { id: 'top_hanbok', cat: 'top', name: '다홍 치마저고리', price: 60, desc: '고운 다홍치마에 고름까지', tag: 'NEW' },
  { id: 'top_dopo', cat: 'top', name: '선비 도포', price: 55, desc: '하얀 도포에 세조대', tag: 'NEW' },
  { id: 'top_durumagi', cat: 'top', name: '쪽빛 두루마기', price: 50, desc: '푸른 쪽물을 들인 두루마기', tag: 'NEW' },
  { id: 'top_armor', cat: 'top', name: '무관 갑옷', price: 70, desc: '붉은 가슴받이의 무사 복장', tag: 'NEW' },
  { id: 'top_stripe', cat: 'top', name: '줄무늬 티셔츠', price: 20, desc: '산뜻한 파란 줄무늬' },
  { id: 'top_hoodie', cat: 'top', name: '초록 후드티', price: 25, desc: '편안한 게임용 후드' },
  { id: 'top_suit', cat: 'top', name: '신사 조끼', price: 45, desc: '나비넥타이까지 한 벌' },
  { id: 'top_cape', cat: 'top', name: '왕실 망토', price: 80, desc: '금실로 수놓은 붉은 망토', tag: 'HOT' },
  // ── 아바타: 하의 ──
  { id: 'bot_jeans', cat: 'bottom', name: '청바지', price: 15, desc: '어디에나 잘 어울려요' },
  { id: 'bot_skirt', cat: 'bottom', name: '체크 치마', price: 20, desc: '빨간 체크무늬' },
  // ── 아바타: 신발 ──
  { id: 'sh_kkot', cat: 'shoes', name: '꽃신', price: 25, desc: '꽃 장식이 달린 고운 신', tag: 'NEW' },
  { id: 'sh_boots', cat: 'shoes', name: '가죽 부츠', price: 20, desc: '모험가의 신발' },
  { id: 'sh_gold', cat: 'shoes', name: '황금 구두', price: 50, desc: '걸을 때마다 반짝' },
  // ── 아바타: 소품 ──
  { id: 'hand_fan', cat: 'hand', name: '합죽선', price: 20, desc: '선비의 부채', tag: 'NEW' },
  { id: 'hand_spear', cat: 'hand', name: '무관의 창', price: 55, desc: '붉은 술이 달린 창', tag: 'NEW' },
  { id: 'hand_dice', cat: 'hand', name: '행운의 주사위', price: 15, desc: '6이 나올 것 같아요' },
  { id: 'hand_cards', cat: 'hand', name: '카드 부채', price: 25, desc: '패를 쥔 승부사' },
  { id: 'hand_wand', cat: 'hand', name: '마법 지팡이', price: 45, desc: '별이 달린 지팡이' },
  // ── 아바타: 배경 ──
  { id: 'bg_palace', cat: 'bg', name: '궁궐', price: 40, desc: '단청 기와 아래에서', tag: 'NEW' },
  { id: 'bg_library', cat: 'bg', name: '도서관', price: 25, desc: '책장이 가득한 서재' },
  { id: 'bg_casino', cat: 'bg', name: '카지노', price: 30, desc: '붉은 융단의 게임장' },
  { id: 'bg_star', cat: 'bg', name: '별밤', price: 35, desc: '초승달이 뜬 밤하늘' },
  // ── 테두리 ──
  { id: 'fr_jade', cat: 'frame', name: '비취 테두리', price: 20, desc: '은은하게 빛나는 푸른 옥' },
  { id: 'fr_ruby', cat: 'frame', name: '루비 테두리', price: 20, desc: '붉은 보석을 깎아 만든 테두리' },
  { id: 'fr_gold', cat: 'frame', name: '황금 테두리', price: 40, desc: '반짝이는 순금 장식' },
  { id: 'fr_star', cat: 'frame', name: '별빛 테두리', price: 60, desc: '별 가루가 천천히 돌아요' },
  { id: 'fr_flame', cat: 'frame', name: '불꽃 테두리', price: 80, desc: '타오르는 승부욕' },
  // ── 말풍선 ──
  { id: 'bb_parch', cat: 'bubble', name: '양피지 말풍선', price: 15, desc: '오래된 두루마리 느낌' },
  { id: 'bb_night', cat: 'bubble', name: '밤하늘 말풍선', price: 25, desc: '반짝이는 별이 박힌 남색' },
  { id: 'bb_candy', cat: 'bubble', name: '사탕 말풍선', price: 25, desc: '달콤한 분홍빛' },
  { id: 'bb_gold', cat: 'bubble', name: '황금 말풍선', price: 45, desc: '말 한마디도 품격 있게' },
  // 칭호는 곧 추가돼요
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
