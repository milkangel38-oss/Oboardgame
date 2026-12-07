// O게임 상점 — 인장으로 사는 꾸미기 아이템 목록 + 구매·장착 규칙
// 브라우저(상점 화면·테스트 모드)와 서버(/api/shop)가 이 파일 하나를 같이 써요. 가격을 여기서만 정하므로 조작할 수 없어요.
//
// 프로필에 저장되는 값 (서버만 바꿀 수 있어요):
//   owned: { [아이템 id]: 산 시각 }
//   equip: { top, bg, frame, bubble, title }  → 장착한 아이템 id (없으면 빈 값)
//   spent: 지금까지 상점에서 쓴 인장 (티어는 '보유 + 쓴 인장' = 지금까지 모은 인장으로 정해요)
//
// 아이템 추가 방법: 아래 SHOP_ITEMS에 한 줄 추가
//   { id: '고유 이름', cat: 종류, name: '보여 줄 이름', price: 인장, desc: '설명', img?: '/img/shop/파일.webp', tag?: 'NEW'|'HOT'|'한정' }
//   테두리·말풍선은 id 이름으로 style.css의 .fr-<id> / .bb-<id> 꾸밈을 써요. 아바타 아이템은 avatar-maker.js의 ITEM_ART에 같은 id로 그림을 그려요.

import { titleById, titleEarned } from './titles.js';

export const SHOP_CATS = [
  { id: 'hair', name: '헤어', icon: '💇', hint: '아바타 머리 모양 (색은 옷장에서 바꿔요)', avatar: true },
  { id: 'top', name: '의상', icon: '👕', hint: '아바타가 입는 옷 (무료 옷도 있어요)', avatar: true },
  { id: 'bg', name: '배경', icon: '🖼', hint: '아바타 뒤 배경', avatar: true },
  { id: 'frame', name: '테두리', icon: '◎', hint: '프로필 칸을 두르는 테두리' },
  { id: 'bubble', name: '말풍선', icon: '💬', hint: '채팅할 때 머리 위에 뜨는 말풍선' },
  { id: 'title', name: '칭호', icon: '🏷', hint: '이름 위에 붙는 칭호' },
];

export const SHOP_ITEMS = [
  // ── 도트 헤어·의상 (av: 아바타에 직접 입는 아이템, sex: m 남자 · f 여자 · u 공용) ──
  { id: 'h_m_as', cat: 'hair', name: '애즈펌', price: 15, sex: 'm', av: true, desc: '남자 헤어' },
  { id: 'h_m_gail', cat: 'hair', name: '가일컷', price: 15, sex: 'm', av: true, desc: '남자 헤어' },
  { id: 'h_m_pomade', cat: 'hair', name: '포마드 올백', price: 15, sex: 'm', av: true, desc: '남자 헤어' },
  { id: 'h_m_leaf', cat: 'hair', name: '리프컷', price: 15, sex: 'm', av: true, desc: '남자 헤어' },
  { id: 'h_m_spiky', cat: 'hair', name: '삐죽머리', price: 15, sex: 'm', av: true, desc: '남자 헤어' },
  { id: 'h_layerbob', cat: 'hair', name: '층 단발', price: 15, sex: 'f', av: true, desc: '여자 헤어' },
  { id: 'h_curlbob', cat: 'hair', name: '안쪽 컬 단발', price: 15, sex: 'f', av: true, desc: '여자 헤어' },
  { id: 'h_asym', cat: 'hair', name: '비대칭 단발', price: 15, sex: 'f', av: true, desc: '여자 헤어' },
  { id: 'h_sidebun', cat: 'hair', name: '사이드 번 롱', price: 15, sex: 'f', av: true, desc: '여자 헤어' },
  { id: 'h_hime', cat: 'hair', name: '히메컷', price: 15, sex: 'f', av: true, desc: '여자 헤어' },
  { id: 'h_wavelong', cat: 'hair', name: '내추럴 웨이브', price: 15, sex: 'f', av: true, desc: '여자 헤어' },
  { id: 'h_ribbon', cat: 'hair', name: '볼륨 웨이브', price: 15, sex: 'f', av: true, desc: '여자 헤어' },
  { id: 'h_twin', cat: 'hair', name: '양갈래', price: 15, sex: 'f', av: true, desc: '여자 헤어' },
  { id: 'c_denim', cat: 'top', name: '데님 재킷', price: 20, sex: 'u', av: true, desc: '남녀 공용 의상' },
  { id: 'c_chef', cat: 'top', name: '요리사', price: 20, sex: 'u', av: true, desc: '남녀 공용 의상' },
  { id: 'c_police', cat: 'top', name: '경찰', price: 20, sex: 'u', av: true, desc: '남녀 공용 의상' },
  { id: 'c_fire', cat: 'top', name: '소방관', price: 20, sex: 'u', av: true, desc: '남녀 공용 의상' },
  { id: 'c_army', cat: 'top', name: '군인', price: 20, sex: 'u', av: true, desc: '남녀 공용 의상' },
  { id: 'c_santa', cat: 'top', name: '산타 옷', price: 20, sex: 'u', av: true, desc: '남녀 공용 의상' },
  { id: 'c_ski', cat: 'top', name: '스키복', price: 20, sex: 'u', av: true, desc: '남녀 공용 의상' },
  { id: 'c_guard', cat: 'top', name: '수상 안전요원', price: 20, sex: 'u', av: true, desc: '남녀 공용 의상' },
  { id: 'c_suit_b', cat: 'top', name: '쓰리피스 수트', price: 20, sex: 'u', av: true, desc: '남녀 공용 의상' },
  { id: 'c_kor', cat: 'top', name: '붉은 국대 유니폼', price: 20, sex: 'u', av: true, desc: '남녀 공용 의상' },
  { id: 'c_cardi', cat: 'top', name: '카디건 + 셔츠', price: 20, sex: 'm', av: true, desc: '남자 의상' },
  { id: 'c_doc', cat: 'top', name: '의사', price: 20, sex: 'm', av: true, desc: '남자 의상' },
  { id: 'c_hanbok', cat: 'top', name: '한복', price: 20, sex: 'm', av: true, desc: '남자 의상' },
  { id: 'c_school', cat: 'top', name: '조끼 교복', price: 20, sex: 'm', av: true, desc: '남자 의상' },
  { id: 'c_hanbok_f', cat: 'top', name: '한복', price: 20, sex: 'f', av: true, desc: '여자 의상' },
  { id: 'c_school_f', cat: 'top', name: '조끼 교복', price: 20, sex: 'f', av: true, desc: '여자 의상' },
  { id: 'c_doc_f', cat: 'top', name: '의사', price: 20, sex: 'f', av: true, desc: '여자 의상' },
  { id: 'c_cardi_f', cat: 'top', name: '카디건 + 블라우스', price: 20, sex: 'f', av: true, desc: '여자 의상' },
  // ── 의상 (가격 0 = 누구나 무료로 입을 수 있어요) ──
  { id: 'top_tee', cat: 'top', name: '기본 티셔츠', price: 0, desc: '깔끔한 흰 티셔츠' },
  { id: 'top_hoodie', cat: 'top', name: '보라 후드티', price: 0, desc: '편안한 후드티' },
  { id: 'top_track_b', cat: 'top', sex: 'm', name: '파란 트랙 점퍼', price: 25, desc: '지퍼를 끝까지 올린 운동복' },
  { id: 'top_track_r', cat: 'top', sex: 'f', name: '빨간 트랙 점퍼', price: 25, desc: '눈에 확 띄는 빨강' },
  { id: 'top_knit', cat: 'top', sex: 'f', name: '별무늬 니트', price: 30, desc: '하늘색 별이 총총', tag: 'NEW' },
  { id: 'top_shirt', cat: 'top', sex: 'm', name: '셔츠와 넥타이', price: 35, desc: '단정한 모범생 룩' },
  { id: 'top_coat', cat: 'top', sex: 'm', name: '남색 코트와 목도리', price: 40, desc: '겨울엔 역시 목도리' },
  { id: 'top_jacket', cat: 'top', sex: 'm', name: '카키 야상 점퍼', price: 40, desc: '털 깃이 달린 야상', tag: 'NEW' },
  { id: 'top_suit', cat: 'top', sex: 'm', name: '검은 턱시도', price: 60, desc: '나비넥타이까지 완벽', tag: 'HOT' },
  { id: 'top_hanbok', cat: 'top', sex: 'f', name: '색동 저고리', price: 60, desc: '고운 남색 깃과 다홍 고름', tag: 'NEW' },
  { id: 'top_dopo', cat: 'top', sex: 'm', name: '선비 도포', price: 55, desc: '하얀 도포에 세조대' },
  { id: 'top_armor', cat: 'top', sex: 'm', name: '무관 갑옷', price: 70, desc: '어깨 갑주를 두른 무사', tag: 'NEW' },
  { id: 'top_leather', cat: 'top', sex: 'm', name: '가죽 재킷', price: 60, tag: 'NEW' },
  { id: 'top_vest3', cat: 'top', sex: 'm', name: '3피스 베스트', price: 55, tag: 'NEW' },
  { id: 'top_hoodie_red', cat: 'top', sex: 'u', name: '빨간 후드티', price: 30, tag: 'NEW' },
  { id: 'top_blouse', cat: 'top', sex: 'f', name: '리본 블라우스', price: 30, desc: '분홍 리본 포인트', tag: 'NEW' },
  { id: 'top_cardigan', cat: 'top', sex: 'f', name: '분홍 가디건', price: 30, desc: '포근한 단추 가디건', tag: 'NEW' },
  { id: 'top_sailor', cat: 'top', sex: 'f', name: '세일러 교복', price: 45, desc: '빨간 스카프 교복', tag: 'NEW' },
  { id: 'top_dress', cat: 'top', sex: 'f', name: '꽃무늬 원피스', price: 50, desc: '하얀 꽃이 피었어요', tag: 'NEW' },
  // ── 배경 ──
  { id: 'bg_cherry', cat: 'bg', name: '벚꽃', price: 0, desc: '분홍 꽃잎이 흩날려요', tag: 'NEW' },
  { id: 'bg_sunset', cat: 'bg', name: '노을', price: 0, desc: '주황빛 저녁 하늘' },
  { id: 'bg_library', cat: 'bg', name: '도서관', price: 0, desc: '책장이 가득한 서재' },
  { id: 'bg_casino', cat: 'bg', name: '카지노', price: 0, desc: '붉은 융단의 게임장' },
  { id: 'bg_star', cat: 'bg', name: '별밤', price: 0, desc: '초승달이 뜬 밤하늘' },
  { id: 'bg_palace', cat: 'bg', name: '궁궐', price: 0, desc: '단청 기와 아래에서' },
  { id: 'bg_px_spring', cat: 'bg', name: '벚꽃 봄', price: 20, desc: '꽃잎이 흩날리는 봄날', tag: 'NEW' },
  { id: 'bg_px_beach', cat: 'bg', name: '바닷가', price: 20, desc: '야자수와 모래사장', tag: 'NEW' },
  { id: 'bg_px_school', cat: 'bg', name: '학교 앞', price: 20, desc: '은행나무 교문 앞', tag: 'NEW' },
  { id: 'bg_px_park', cat: 'bg', name: '놀이공원', price: 20, desc: '관람차와 롤러코스터', tag: 'NEW' },
  { id: 'bg_px_karaoke', cat: 'bg', name: '노래방', price: 20, desc: '미러볼이 반짝이는 방', tag: 'NEW' },
  { id: 'bg_px_hanok', cat: 'bg', name: '한옥집', price: 20, desc: '기와지붕과 장독대', tag: 'NEW' },
  { id: 'bg_px_army', cat: 'bg', name: '군부대 앞', price: 20, desc: '초소와 철조망', tag: 'NEW' },
  { id: 'bg_px_police', cat: 'bg', name: '경찰서 앞', price: 20, desc: '순찰차가 선 입구', tag: 'NEW' },
  { id: 'bg_px_xmas', cat: 'bg', name: '루돌프 트리', price: 20, desc: '트리와 선물 상자', tag: 'NEW' },
  { id: 'bg_px_kitchen', cat: 'bg', name: '조리대 앞', price: 20, desc: '보글보글 끓는 주방', tag: 'NEW' },
  { id: 'bg_px_street', cat: 'bg', name: '길거리', price: 20, desc: '노을 지는 골목', tag: 'NEW' },
  { id: 'bg_px_fire', cat: 'bg', name: '소방서 앞', price: 20, desc: '출동 준비 완료', tag: 'NEW' },
  { id: 'bg_px_ski', cat: 'bg', name: '스키장', price: 20, desc: '눈 덮인 슬로프', tag: 'NEW' },
  { id: 'bg_px_pool', cat: 'bg', name: '수영장', price: 20, desc: '햇살 드는 실내 수영장', tag: 'NEW' },
  { id: 'bg_px_hike', cat: 'bg', name: '등산로', price: 20, desc: '숲속 나무 계단', tag: 'NEW' },
  { id: 'bg_px_hawaii', cat: 'bg', name: '하와이', price: 20, desc: '노을 진 열대 해변', tag: 'NEW' },
  { id: 'bg_px_soccer', cat: 'bg', name: '축구장', price: 20, desc: '골대 앞 잔디밭', tag: 'NEW' },
  { id: 'bg_px_stars', cat: 'bg', name: '별이 쏟아지는 밤', price: 20, desc: '은하수와 별똥별', tag: 'NEW' },
  { id: 'bg_px_fog', cat: 'bg', name: '안개 낀 날', price: 20, desc: '안개 깔린 호숫가', tag: 'NEW' },
  // ── 테두리 ──
  { id: 'fr_jade', cat: 'frame', name: '비취 테두리', price: 0, desc: '은은하게 빛나는 푸른 옥' },
  { id: 'fr_ruby', cat: 'frame', name: '루비 테두리', price: 0, desc: '붉은 보석을 깎아 만든 테두리' },
  { id: 'fr_gold', cat: 'frame', name: '황금 테두리', price: 0, desc: '반짝이는 순금 장식' },
  { id: 'fr_star', cat: 'frame', name: '별빛 테두리', price: 10, desc: '별 가루가 천천히 돌아요' },
  { id: 'fr_flame', cat: 'frame', name: '불꽃 테두리', price: 10, desc: '타오르는 승부욕' },
  { id: 'fr_sakura', cat: 'frame', name: '벚꽃 테두리', price: 10, desc: '분홍 꽃잎이 둘러싼 봄', tag: 'NEW' },
  { id: 'fr_ocean', cat: 'frame', name: '파도 테두리', price: 10, desc: '넘실대는 푸른 물결', tag: 'NEW' },
  { id: 'fr_ice', cat: 'frame', name: '얼음 테두리', price: 10, desc: '반짝이는 서리 결정', tag: 'NEW' },
  { id: 'fr_rainbow', cat: 'frame', name: '무지개 테두리', price: 10, desc: '천천히 도는 일곱 빛깔', tag: 'NEW' },
  { id: 'fr_neon', cat: 'frame', name: '네온 테두리', price: 10, desc: '깜빡이는 형광 불빛', tag: 'NEW' },
  { id: 'fr_leaf', cat: 'frame', name: '넝쿨 테두리', price: 0, desc: '초록 잎이 감싼 숲', tag: 'NEW' },
  { id: 'fr_choco', cat: 'frame', name: '초코 테두리', price: 0, desc: '달콤하게 녹아내린 초콜릿', tag: 'NEW' },
  { id: 'fr_pixel', cat: 'frame', name: '픽셀 테두리', price: 0, desc: '옛날 게임기 감성', tag: 'NEW' },
  { id: 'fr_royal', cat: 'frame', name: '왕실 테두리', price: 10, desc: '보랏빛 비단과 금 장식', tag: 'NEW' },
  { id: 'fr_thunder', cat: 'frame', name: '번개 테두리', price: 10, desc: '찌릿찌릿 전기가 흘러요', tag: 'NEW' },
  // ── 말풍선 ──
  { id: 'bb_parch', cat: 'bubble', name: '양피지 말풍선', price: 5, desc: '오래된 두루마리 느낌' },
  { id: 'bb_night', cat: 'bubble', name: '밤하늘 말풍선', price: 5, desc: '반짝이는 별이 박힌 남색' },
  { id: 'bb_candy', cat: 'bubble', name: '사탕 말풍선', price: 5, desc: '달콤한 분홍빛' },
  { id: 'bb_gold', cat: 'bubble', name: '황금 말풍선', price: 5, desc: '말 한마디도 품격 있게' },
  { id: 'bb_cloud', cat: 'bubble', name: '구름 말풍선', price: 0, desc: '몽글몽글 하늘 구름', tag: 'NEW' },
  { id: 'bb_mint', cat: 'bubble', name: '민트 말풍선', price: 5, desc: '상큼한 민트초코', tag: 'NEW' },
  { id: 'bb_sakura', cat: 'bubble', name: '벚꽃 말풍선', price: 5, desc: '꽃잎이 흩날리는 분홍', tag: 'NEW' },
  { id: 'bb_ocean', cat: 'bubble', name: '바다 말풍선', price: 5, desc: '시원한 파란 물결', tag: 'NEW' },
  { id: 'bb_neon', cat: 'bubble', name: '네온 말풍선', price: 5, desc: '어둠 속에 빛나는 글씨', tag: 'NEW' },
  { id: 'bb_retro', cat: 'bubble', name: '레트로 말풍선', price: 0, desc: '8비트 게임 대사창', tag: 'NEW' },
  { id: 'bb_comic', cat: 'bubble', name: '만화 말풍선', price: 5, desc: '두근두근 만화책 컷', tag: 'NEW' },
  { id: 'bb_choco', cat: 'bubble', name: '초코 말풍선', price: 0, desc: '진한 초콜릿 한 조각', tag: 'NEW' },
  { id: 'bb_ice', cat: 'bubble', name: '얼음 말풍선', price: 5, desc: '차갑게 빛나는 서리', tag: 'NEW' },
  { id: 'bb_royal', cat: 'bubble', name: '왕실 말풍선', price: 5, desc: '보랏빛 비단에 금실', tag: 'NEW' },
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
    if (it?.av) continue;
    if (it && it.cat === c.id && (owned[id] || it.price === 0)) out[c.id] = id;
    else if (c.id === 'title' && titleById(id)) out.title = id; // 칭호는 장착할 때 서버가 조건을 확인해요
  }
  return out;
}

// 받침에 맞춰 을/를
const eul = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c <= 11171 && c % 28 ? '을' : '를'); };

function err(status, message) { const e = new Error(message); e.status = status; return e; }

// 구매·장착 규칙 (서버와 테스트 모드가 같이 써요)
// prof: 내 프로필, act: 'buy' | 'equip', id: 아이템 id, cat: (장착 해제할 때) 종류
// → { data: 바꿀 값, fields: 바꿀 필드 이름, msg }
export function shopApply(prof, act, id, cat, now = Date.now(), ctx = {}) {
  const p = prof || {};
  const owned = p.owned && typeof p.owned === 'object' ? { ...p.owned } : {};
  const equip = equipOf(p);
  if (act === 'buy') {
    const it = itemById(id);
    if (!it) throw err(404, '없는 아이템이에요');
    if (owned[id] || it.price === 0) throw err(409, '이미 가지고 있어요');
    const have = Math.max(0, Math.floor(Number(p.garnets) || 0));
    if (have < it.price) throw err(422, `인장이 ${it.price - have}개 모자라요`);
    const total = have - it.price;
    owned[id] = now;
    if (!it.av) equip[it.cat] = id; // 사면 바로 장착 (헤어·도트 의상은 아바타에 직접 입혀요)
    const ghist = [{ at: now, game: 'shop', item: id, g: -it.price, total }, ...(Array.isArray(p.ghist) ? p.ghist : [])].slice(0, 30);
    return { data: { garnets: total, spent: (Number(p.spent) || 0) + it.price, owned, equip, ghist }, fields: ['garnets', 'spent', 'owned', 'equip', 'ghist'], msg: `${eul(it.name)} 샀어요!` };
  }
  if (act === 'equip') {
    if (id && titleById(id)) { // 칭호: 기록으로 얻은 것만
      if (!titleEarned(p, id, ctx)) throw err(403, '아직 얻지 못한 칭호예요');
      equip.title = id;
      return { data: { equip }, fields: ['equip'], msg: `칭호 '${titleById(id).name}' 장착!` };
    }
    if (id) {
      const it = itemById(id);
      if (!it) throw err(404, '없는 아이템이에요');
      if (it.av) throw err(400, '헤어·의상은 옷장에서 입어요');
      if (!owned[id] && it.price !== 0) throw err(403, '먼저 사야 해요');
      equip[it.cat] = id;
      return { data: { equip }, fields: ['equip'], msg: `${it.name} 장착!` };
    }
    if (!SHOP_CATS.some((c) => c.id === cat)) throw err(400, '종류가 올바르지 않아요');
    delete equip[cat];
    return { data: { equip }, fields: ['equip'], msg: '장착을 해제했어요' };
  }
  throw err(400, '알 수 없는 요청이에요');
}

// 헤어·도트 의상이 '내 것'인지 (상점에 없는 건 무료)
export function avItemOk(p, id) { const it = id && itemById(id); return !it || !it.av || it.price === 0 || !!(p?.owned && p.owned[id]); }
