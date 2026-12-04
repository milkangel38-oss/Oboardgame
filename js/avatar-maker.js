// O게임 아바타 — 상반신 캐릭터를 부위별 그림(레이어)으로 겹쳐 그려요 (전부 직접 그린 SVG, 외부 그림 없음)
//
// 프로필 av = { skin, eyes, ec, nose, mouth, hair, hc }  ← 옷장에서 무료로 고르는 눈·코·입·헤어 (번호)
// 입은 옷 wear = { top, bg }                              ← 의상·배경 아이템 id (가격 0인 의상은 누구나 입을 수 있어요)
//
// avatarSvg(av, wear, 'full')  상반신 카드 (옷장·내 정보·상점)
// avatarSvg(av, wear, 'bust')  얼굴 위주 (동그란 프로필 칸, 게임 화면 얼굴)
// avatarSvg(av, wear, 'face')  얼굴만 크게 (옷장 고르기 칸)

// ── 도트 아바타 (v2): 그림 생성기로 만든 기본형(여/남) 위에 같은 135칸 도트로 오려 낸 헤어를 겹쳐요 ──
// av = { v: 2, base: 'f' | 'm', hair: 헤어 id ('' = 민머리), hc: 머리색 번호 0~19 (0 = 검정) }
export const HAIRS = [
  { id: 'h_longblack', name: '긴 웨이브', sex: 'f' },
  { id: 'h_straight', name: '긴 생머리', sex: 'f' },
  { id: 'h_blunt', name: '일자 단발', sex: 'f' },
  { id: 'h_layerbob', name: '층 단발', sex: 'f' },
  { id: 'h_flip', name: '바깥 컬 단발', sex: 'f' },
  { id: 'h_mushroom', name: '버섯 단발', sex: 'f' },
  { id: 'h_curlbob', name: '안쪽 컬 단발', sex: 'f' },
  { id: 'h_asym', name: '비대칭 단발', sex: 'f' },
  { id: 'h_sidebun', name: '사이드 번 롱', sex: 'f' },
  { id: 'h_short', name: '숏컷', sex: 'f' },
  { id: 'h_hime', name: '히메컷', sex: 'f' },
  { id: 'h_band', name: '머리띠 롱', sex: 'f' },
  { id: 'h_wavelong', name: '내추럴 웨이브', sex: 'f' },
  { id: 'h_ribbon', name: '볼륨 웨이브', sex: 'f' },
  { id: 'h_pony', name: '포니테일', sex: 'f' },
  { id: 'h_twin', name: '양갈래', sex: 'f' },
  { id: 'h_braid', name: '옆 땋은 머리', sex: 'f' },
  { id: 'h_lowbun', name: '옆 똥머리', sex: 'f' },
  { id: 'h_m_dandy', name: '댄디컷', sex: 'm' },
  { id: 'h_m_twoblock', name: '투블럭', sex: 'm' },
  { id: 'h_m_as', name: '애즈펌', sex: 'm' },
  { id: 'h_m_gail', name: '가일컷', sex: 'm' },
  { id: 'h_m_pomade', name: '포마드 올백', sex: 'm' },
  { id: 'h_m_leaf', name: '리프컷', sex: 'm' },
  { id: 'h_m_crop', name: '크롭컷', sex: 'm' },
  { id: 'h_m_spin', name: '스핀스왈로펌', sex: 'm' },
  { id: 'h_m_wolf', name: '울프컷', sex: 'm' },
  { id: 'h_m_tied', name: '장발 묶음', sex: 'm' },
  { id: 'h_m_spiky', name: '삐죽머리', sex: 'm' },
  { id: 'h_m_buzz', name: '까까머리', sex: 'm' },
];
// 머리색 20가지 (0번 = 검정이 기본)
const HC = ['#1c1618', '#3a2a26', '#5a3624', '#7a4a2a', '#9a6232', '#c08a48', '#e2b860', '#f2dca0', '#a8a8b4', '#e4e4ee',
  '#c8402c', '#e8703a', '#f0a830', '#8ac040', '#3a9a5a', '#2a9a9a', '#4a9ad8', '#4a5ad0', '#7a4cc0', '#f08ab0'];
// 눈: 기본형 눈 위에 덮어 그려요 ('' = 기본 눈). 여자·남자 모두 같은 자리라 같이 써요
export const PX_EYES = [
  { id: 'e_1', name: '고양이 눈', sex: 'f' }, { id: 'e_2', name: '처진 눈', sex: 'f' }, { id: 'e_3', name: '눈웃음', sex: 'f' },
  { id: 'e_4', name: '졸린 눈', sex: 'f' }, { id: 'e_5', name: '반짝이 별 눈', sex: 'f' }, { id: 'e_6', name: '시크한 눈', sex: 'f' },
  { id: 'e_7', name: '초롱초롱 눈', sex: 'f' }, { id: 'e_8', name: '긴 속눈썹', sex: 'f' }, { id: 'e_9', name: '윙크', sex: 'f' },
  { id: 'e_10', name: '촉촉한 눈', sex: 'f' }, { id: 'e_11', name: '그윽한 눈', sex: 'f' }, { id: 'e_12', name: '푸른 보석 눈', sex: 'f' },
  { id: 'e_13', name: '날카로운 눈', sex: 'f' },
  { id: 'e_m1', name: '푸른 눈', sex: 'm' }, { id: 'e_m2', name: '날렵한 회색 눈', sex: 'm' },
  { id: 'e_m3', name: '청록 눈', sex: 'm' }, { id: 'e_m4', name: '동글 갈색 눈', sex: 'm' },
  { id: 'e_m5', name: '무쌍 눈', sex: 'm' }, { id: 'e_m6', name: '나른한 눈', sex: 'm' }, { id: 'e_m7', name: '또렷한 눈', sex: 'm' },
  { id: 'e_m8', name: '무심한 눈', sex: 'm' }, { id: 'e_m9', name: '부드러운 눈', sex: 'm' }, { id: 'e_m10', name: '장난꾸러기 눈', sex: 'm' },
  { id: 'e_m11', name: '피곤한 눈', sex: 'm' },
];
export const PX_NOSES = [
  { id: 'n_1', name: '오똑한 코', sex: 'f' }, { id: 'n_2', name: '동글 코', sex: 'f' }, { id: 'n_3', name: '또렷한 코', sex: 'f' },
  { id: 'n_4', name: '선 코', sex: 'f' }, { id: 'n_5', name: '콧대 코', sex: 'f' },
  { id: 'n_m1', name: '높은 코', sex: 'm' }, { id: 'n_m2', name: '동글 큰 코', sex: 'm' },
  { id: 'n_m3', name: '오똑한 코', sex: 'm' }, { id: 'n_m4', name: '입체 코', sex: 'm' },
];
export const PX_MOUTHS = [
  { id: 'm_1', name: '미소 입술', sex: 'f' }, { id: 'm_2', name: '도톰한 입술', sex: 'f' }, { id: 'm_3', name: '앵두 입술', sex: 'f' },
  { id: 'm_4', name: '헤 웃는 입', sex: 'f' }, { id: 'm_5', name: '새침한 입', sex: 'f' }, { id: 'm_6', name: '누드 입술', sex: 'f' },
  { id: 'm_7', name: '코랄 입술', sex: 'f' }, { id: 'm_8', name: '뽀뽀 입술', sex: 'f' },
  { id: 'm_m1', name: '미소', sex: 'm' }, { id: 'm_m2', name: '무표정', sex: 'm' }, { id: 'm_m3', name: '씩 웃는 입', sex: 'm' },
  { id: 'm_m4', name: '밝게 웃는 입', sex: 'm' }, { id: 'm_m5', name: '시무룩한 입', sex: 'm' }, { id: 'm_m6', name: '놀란 입', sex: 'm' },
];
export const PX_FACES = [
  { id: 'f_3', name: '계란형' },
];
// 피부색: 흰색→살색→브라운 6단계 + 흑인 피부 1 + 빨주노초파남보 각 2단계 (2번 = 기본 살색)
export const SK = ['#fff3ea', '#fde4d2', '#f9d7be', '#e8b48f', '#c98a5e', '#9a6440', '#6e4630',
  '#f6b3b0', '#e08584', '#f9c99c', '#eda66a', '#f8e7a2', '#e6cc6c', '#bfe6ab', '#8ccb7e',
  '#b0d3f3', '#7eaee0', '#b3b3ec', '#8686d2', '#dcb9f0', '#b78cd8'];
export const SK_DEF = 2;
// 도트 의상(여자·남자 공용 몸통)
export const PX_TOPS = [
  { id: 'c_hood', name: '후드티' }, { id: 'c_mtm', name: '맨투맨' }, { id: 'c_check', name: '체크 셔츠' },
  { id: 'c_denim', name: '데님 재킷' }, { id: 'c_knit', name: '꽈배기 니트' },
  { id: 'c_cardi', name: '카디건 + 셔츠', sex: 'm' }, { id: 'c_hawaii', name: '하와이안 셔츠' },
  { id: 'c_doc', name: '의사', sex: 'm', fixed: true }, { id: 'c_chef', name: '요리사', fixed: true }, { id: 'c_police', name: '경찰', fixed: true },
  { id: 'c_fire', name: '소방관', fixed: true }, { id: 'c_army', name: '군인', fixed: true },
  { id: 'c_hanbok', name: '한복', sex: 'm', fixed: true }, { id: 'c_santa', name: '산타 옷', fixed: true },
  { id: 'c_ski', name: '스키복' }, { id: 'c_hike', name: '등산복' },
  { id: 'c_guard', name: '수상 안전요원', fixed: true }, { id: 'c_vest', name: '구명조끼' },
  { id: 'c_suit_b', name: '쓰리피스 수트' }, { id: 'c_kor', name: '붉은 국대 유니폼' }, { id: 'c_school', name: '조끼 교복', sex: 'm' },
  { id: 'c_hanbok_f', name: '한복', sex: 'f', fixed: true }, { id: 'c_school_f', name: '조끼 교복', sex: 'f' },
  { id: 'c_doc_f', name: '의사', sex: 'f', fixed: true }, { id: 'c_cardi_f', name: '카디건 + 블라우스', sex: 'f' },
];
export const AV_OPTS = { base: ['f', 'm'], hc: HC, sk: SK };
export const AV_DEFAULT = { v: 2, base: 'm', hair: 'h_m_dandy', hc: 0, eye: '', nose: '', mouth: '', face: '', sk: 2, top: '', tc: '' };
export const WEAR_SLOTS = ['top', 'bg'];
export function cleanAv(av) {
  const base = av?.v === 2 && (av.base === 'f' || av.base === 'm') ? av.base : AV_DEFAULT.base;
  const hair = av?.v === 2 && (av.hair === '' || HAIRS.some((h) => h.id === av.hair)) ? av.hair : (base === 'm' ? 'h_m_dandy' : 'h_longblack');
  const n = Number(av?.hc);
  const eye = av?.v === 2 && PX_EYES.some((e) => e.id === av.eye) ? av.eye : '';
  const nose = av?.v === 2 && PX_NOSES.some((e) => e.id === av.nose) ? av.nose : '';
  return { v: 2, base, hair, hc: av?.v === 2 && typeof av.hc === 'string' && /^#[0-9a-f]{6}$/i.test(av.hc) ? av.hc.toLowerCase() : av?.v === 2 && Number.isInteger(n) && n >= 0 && n < HC.length ? n : 0, eye, nose, mouth: av?.v === 2 && PX_MOUTHS.some((e) => e.id === av.mouth) ? av.mouth : '', face: av?.v === 2 && PX_FACES.some((e) => e.id === av.face) ? av.face : '', sk: typeof av?.sk === 'string' && /^#[0-9a-f]{6}$/i.test(av?.sk) ? av.sk.toLowerCase() : Number.isInteger(av?.sk) && av.sk >= 0 && av.sk < SK.length ? av.sk : SK_DEF, top: av?.v === 2 && PX_TOPS.some((e) => e.id === av.top && (!e.sex || e.sex === base)) ? av.top : '', tc: typeof av?.tc === 'string' && /^#[0-9a-f]{6}$/i.test(av.tc) ? av.tc.toLowerCase() : '' };
}

export function shade(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(c + a * (a < 0 ? c : 255 - c))));
  return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((c) => c.toString(16).padStart(2, '0')).join('');
}

const O = '#2a1a16';
const L = `stroke="${O}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"`;
const Lt = `stroke="${O}" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round"`;
let SEQ = 0;

// ── 눈 (왼쪽 40, 오른쪽 60 · 높이 46) ──
const EYE_BASE = (x, ec, i, o = {}) => {
  const { rx = 3.5, ry = 4.6, wy = 0, lash = 2.8 } = o;
  const ix = x + (i ? -0.6 : 0.6);
  return `<path d="M${x - 5.5} ${42.5 + wy} Q${x} ${39.5 + wy} ${x + 5.5} ${42.5 + wy} L${x + 5} 50 Q${x} 52 ${x - 5} 50Z" fill="#fff"/>
    <ellipse cx="${ix}" cy="46.6" rx="${rx}" ry="${ry}" fill="${ec}"/><ellipse cx="${ix}" cy="47.8" rx="${rx * 0.74}" ry="${ry * 0.65}" fill="${shade(ec, 0.35)}"/>
    <ellipse cx="${ix}" cy="46.4" rx="${rx * 0.43}" ry="${ry * 0.48}" fill="#140c10"/>
    <circle cx="${x + (i ? 0.6 : 1.8)}" cy="44.6" r="1.25" fill="#fff"/><circle cx="${x + (i ? -1.8 : -0.6)}" cy="49.2" r=".6" fill="#fff"/>
    <path d="M${x - 3.5} 51.2 Q${x} 52.4 ${x + 3.5} 51.2" stroke="#b07a6a" stroke-width=".9" fill="none" stroke-linecap="round"/>
    <path d="M${x - 6.4} ${43.6 + wy} Q${x} ${38.4 + wy} ${x + 6.4} ${43 + wy}" stroke="${O}" stroke-width="${lash}" fill="none" stroke-linecap="round"/>`;
};
const ARC_UP = (x) => `<path d="M${x - 5.5} 48 Q${x} 41.5 ${x + 5.5} 48" stroke="${O}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
const EYES = [
  (ec) => EYE_BASE(40, ec, 0) + EYE_BASE(60, ec, 1),
  (ec) => [40, 60].map((x, i) => EYE_BASE(x, ec, i, { rx: 4.3, ry: 5.4, wy: -0.8, lash: 3.2 }) + `<path d="M${x + (i ? -6.6 : 6.6)} ${42.6} l${i ? -1.8 : 1.8} -1.6" stroke="${O}" stroke-width="1.6" stroke-linecap="round"/>`).join(''),
  () => ARC_UP(40) + ARC_UP(60) + `<path d="M35.5 49.5 Q40 51 44.5 49.5 M55.5 49.5 Q60 51 64.5 49.5" stroke="#b07a6a" stroke-width=".9" fill="none" stroke-linecap="round"/>`,
  (ec) => [40, 60].map((x, i) => { const d = i ? 1 : -1; return `<path d="M${x - 5.6} ${44 - d * 1.4} L${x + 5.6} ${44 + d * 1.4} L${x + 4.4} 49 Q${x} 50.6 ${x - 4.4} 49Z" fill="#fff"/>
    <ellipse cx="${x}" cy="46.8" rx="2.8" ry="3.4" fill="${ec}"/><ellipse cx="${x}" cy="46.6" rx="1.3" ry="1.8" fill="#140c10"/><circle cx="${x + 1}" cy="45.4" r=".9" fill="#fff"/>
    <path d="M${x - 6.2} ${44 - d * 1.6} L${x + 6.2} ${44 + d * 1.6}" stroke="${O}" stroke-width="2.8" stroke-linecap="round"/>`; }).join(''),
  (ec) => [40, 60].map((x, i) => `<path d="M${x - 5.2} 46 L${x + 5.2} 46 L${x + 4.8} 50 Q${x} 51.6 ${x - 4.8} 50Z" fill="#fff"/><ellipse cx="${x + (i ? -0.5 : 0.5)}" cy="48.6" rx="3" ry="2.4" fill="${ec}"/><ellipse cx="${x + (i ? -0.5 : 0.5)}" cy="48.6" rx="1.3" ry="1.4" fill="#140c10"/>
    <path d="M${x - 6} 46 Q${x} 44.6 ${x + 6} 46" stroke="${O}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`).join(''),
  (ec) => EYE_BASE(40, ec, 0) + EYE_BASE(60, ec, 1) + [40, 60].map((x) => `<path d="M${x + 1.6} 43.2 l.6 1.4 1.4 .6 -1.4 .6 -.6 1.4 -.6 -1.4 -1.4 -.6 1.4 -.6Z" fill="#fff"/>`).join(''),
  (ec) => EYE_BASE(40, ec, 0) + ARC_UP(60),
  (ec) => [40, 60].map((x) => `<circle cx="${x}" cy="46.4" r="4.6" fill="#fff" ${Lt}/><circle cx="${x}" cy="46.8" r="3.2" fill="${ec}"/><circle cx="${x}" cy="46.8" r="1.6" fill="#140c10"/><circle cx="${x + 1.3}" cy="45.2" r="1.1" fill="#fff"/>`).join(''),
  // 8 처진 눈
  (ec) => [40, 60].map((x, i) => { const d = i ? -1 : 1; return `<path d="M${x - 5.4} ${43 - d * 1.2} Q${x} 41 ${x + 5.4} ${43 + d * 1.2} L${x + 4.8} 50 Q${x} 51.6 ${x - 4.8} 50Z" fill="#fff"/><ellipse cx="${x}" cy="47" rx="3.3" ry="4" fill="${ec}"/><ellipse cx="${x}" cy="47" rx="1.5" ry="2" fill="#140c10"/><circle cx="${x + 1.2}" cy="45.4" r="1.1" fill="#fff"/>
    <path d="M${x - 6.2} ${43.2 - d * 1.6} Q${x} 40.4 ${x + 6.2} ${43.2 + d * 1.6}" stroke="${O}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`; }).join(''),
  // 9 고양이 눈
  (ec) => [40, 60].map((x, i) => { const d = i ? 1 : -1; return `<path d="M${x - 5.4} 47 Q${x - 1} 41.6 ${x + 5.6} ${42.6 + d}" fill="none"/><path d="M${x - 5.4} 47.4 Q${x} 41 ${x + 5.6} ${43 - (i ? 0 : 1.6) + (i ? -1.6 : 0)} Q${x + 3} 51 ${x - 5.4} 47.4Z" fill="#fff"/>
    <ellipse cx="${x}" cy="46.6" rx="3.2" ry="3.8" fill="${ec}"/><ellipse cx="${x}" cy="46.6" rx=".8" ry="3" fill="#140c10"/><circle cx="${x + 1.3}" cy="45" r=".9" fill="#fff"/>
    <path d="M${x - 5.8} 47.6 Q${x} 40.4 ${x + 6.6} ${42.4 - 1}" stroke="${O}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`; }).join(''),
  // 10 속눈썹 눈
  (ec) => [40, 60].map((x, i) => EYE_BASE(x, ec, i, { lash: 3.2 }) + `<path d="M${x + (i ? -6 : 6)} 43.4 l${i ? -2.4 : 2.4} -1.4 M${x + (i ? -5 : 5)} 41.8 l${i ? -1.8 : 1.8} -2" stroke="${O}" stroke-width="1.3" stroke-linecap="round"/>`).join(''),
  // 11 별 눈
  (ec) => [40, 60].map((x, i) => `<path d="M${x - 5.5} 42.5 Q${x} 39.5 ${x + 5.5} 42.5 L${x + 5} 50 Q${x} 52 ${x - 5} 50Z" fill="#fff"/><ellipse cx="${x}" cy="46.6" rx="3.6" ry="4.4" fill="${ec}"/>
    <path d="M${x} 43.2 l1 2.2 2.4 .3 -1.8 1.6 .5 2.4 -2.1 -1.2 -2.1 1.2 .5 -2.4 -1.8 -1.6 2.4 -.3Z" fill="#fff6a8"/>
    <path d="M${x - 6.4} 43.6 Q${x} 38.4 ${x + 6.4} 43" stroke="${O}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`).join(''),
];
const BROW = (c) => `<path d="M33.5 37.5 Q39 34.5 45.5 36.5 M54.5 36.5 Q61 34.5 66.5 37.5" stroke="${c}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
// ── 코 (가운데 50, 52) ──
const NOSE = [
  (s) => `<path d="M50.5 51 L51.5 54.5 L49.8 54.8" stroke="${s}" stroke-width="1.1" fill="none" stroke-linecap="round"/>`,
  (s) => `<ellipse cx="50.4" cy="54" rx=".9" ry=".7" fill="${s}"/>`,
  (s) => `<path d="M50.2 48.5 L51.8 54.4 Q50.6 55.4 49.2 54.8" stroke="${s}" stroke-width="1.1" fill="none" stroke-linecap="round"/><path d="M51.8 50 L52.8 54" stroke="${s}" stroke-width="1.4" opacity=".35"/>`,
  (s) => `<path d="M48.4 54.2 Q50.2 55.6 52 54.2" stroke="${s}" stroke-width="1.1" fill="none" stroke-linecap="round"/>`,
  () => '',
  (s) => `<path d="M50.2 51.5 L52 54.6 L48.6 54.6Z" fill="${s}" opacity=".55"/>`,
];
// ── 입 (가운데 50, 58.5) ──
const MOUTH = [
  () => `<path d="M47 58.2 Q50 59.6 53 58.2" stroke="#9a4a40" stroke-width="1.3" fill="none" stroke-linecap="round"/>`,
  () => `<path d="M46.4 57.4 Q50 58 53.6 57.4 Q53 62 50 62 Q47 62 46.4 57.4Z" fill="#7a2730" ${Lt}/><path d="M47.8 60.4 Q50 59.2 52.2 60.4 Q51.2 61.6 50 61.6 Q48.8 61.6 47.8 60.4Z" fill="#ff7c8c"/>`,
  () => `<path d="M46.6 58.6 Q50 59.4 53.6 57" stroke="#9a4a40" stroke-width="1.3" fill="none" stroke-linecap="round"/>`,
  () => `<ellipse cx="50" cy="59" rx="1.6" ry="1.9" fill="#7a2730" ${Lt}/>`,
  () => `<path d="M46 57.4 Q50 63 54 57.4Z" fill="#fff" ${Lt}/><path d="M46.6 57.6 L53.4 57.6" stroke="${O}" stroke-width=".8"/>`,
  () => `<path d="M46.2 58 Q48.1 59.8 50 58 Q51.9 59.8 53.8 58" stroke="#9a4a40" stroke-width="1.2" fill="none" stroke-linecap="round"/>`,
  () => `<path d="M47.4 58.8 L52.6 58.8" stroke="#9a4a40" stroke-width="1.3" stroke-linecap="round"/>`,
  () => `<path d="M47 58 Q50 59.6 53 58" stroke="#9a4a40" stroke-width="1.2" fill="none" stroke-linecap="round"/><path d="M48.8 58.8 Q48.8 62.6 50.4 62.6 Q52 62.6 51.6 58.8Z" fill="#ff7c8c" stroke="#9a4a40" stroke-width=".7"/>`,
  () => `<path d="M46.8 57.6 Q50 61.4 53.2 57.6Z" fill="#7a2730" ${Lt}/>`,
  () => `<path d="M47.6 59.2 Q49 57.8 50.4 58.6 Q51.8 59.4 52.8 58.2" stroke="#9a4a40" stroke-width="1.2" fill="none" stroke-linecap="round"/>`,
  () => `<ellipse cx="50" cy="59.4" rx="2.6" ry="3" fill="#7a2730" ${Lt}/><ellipse cx="50" cy="60.6" rx="1.5" ry="1.2" fill="#ff7c8c"/>`,
  () => `<path d="M46.6 57.8 Q50 60.4 53.4 57.8" stroke="#9a4a40" stroke-width="1.2" fill="none" stroke-linecap="round"/><path d="M48.2 58.6 L48.8 60.4 L49.4 58.9Z" fill="#fff" stroke="#9a4a40" stroke-width=".5"/>`,
];

// ── 헤어: back(얼굴 뒤) · front(앞머리) ── (c 머리색, d 그늘, h 광택)
const HAIR = [
  // 0 뾰족 머리
  (c, d, h) => ({ back: `<path d="M27 46 Q22 26 31 14 Q40 5 52 6 Q66 6 73 16 Q79 28 73 46Z" fill="${d}" ${L}/>`,
    front: `<path d="M27.5 44 L24 30 L29 27 L26 15 L35 16 L36 6 L44 11 L49 2 L55 9 L63 3 L64 12 L73 10 L71 19 L78 23 L73 30 L74 44 L70 34 L66 26 Q62 33 57 27 Q54 34 49 28 Q45 35 40 28 Q36 35 32 30 Z" fill="${c}" ${L}/>
    <path d="M44 11 L42 22 M55 9 L54 19 M64 12 L61 20" stroke="${d}" stroke-width="1.4" fill="none"/><path d="M38 12 Q46 8 56 10" stroke="${h}" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".9"/>` }),
  // 1 덮은 머리
  (c, d, h) => ({ back: `<path d="M27 48 Q21 24 33 13 Q50 2 67 13 Q79 24 73 48Z" fill="${d}" ${L}/>`,
    front: `<path d="M27 46 Q23 24 34 14 Q50 3 66 14 Q77 24 73 46 L69 32 Q66 38 62 31 Q59 38 55 31 Q51 39 47 32 Q43 38 40 31 Q36 38 32 33Z" fill="${c}" ${L}/>
    <path d="M38 13 Q48 8 60 11" stroke="${h}" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M47 32 L48 24 M55 31 L57 23 M40 31 L41 24" stroke="${d}" stroke-width="1.3"/>` }),
  // 2 긴 생머리
  (c, d, h) => ({ back: `<path d="M26 40 Q24 12 50 10 Q76 12 74 40 L78 92 L62 92 L64 52 L36 52 L38 92 L22 92Z" fill="${d}" ${L}/>`,
    front: `<path d="M28 50 Q24 16 50 11 Q76 16 72 50 L69 36 Q60 28 50 22 Q42 34 32 36Z" fill="${c}" ${L}/><path d="M50 22 Q46 30 40 34" stroke="${d}" stroke-width="1.3" fill="none"/><path d="M36 17 Q46 12 58 14" stroke="${h}" stroke-width="2.2" fill="none" stroke-linecap="round"/>` }),
  // 3 단발
  (c, d, h) => ({ back: `<path d="M25 40 Q24 11 50 9 Q76 11 75 40 L75 64 L65 64 L65 44 L35 44 L35 64 L25 64Z" fill="${d}" ${L}/>`,
    front: `<path d="M27 44 Q24 13 50 11 Q76 13 73 44 L70 37 Q68 34 66 37 L64 33 Q50 36 36 33 L34 37 Q32 34 30 37Z" fill="${c}" ${L}/><path d="M35 17 Q46 11 60 14" stroke="${h}" stroke-width="2.4" fill="none" stroke-linecap="round"/>` }),
  // 4 포니테일
  (c, d, h) => ({ back: `<path d="M27 46 Q22 22 34 13 Q50 4 66 13 Q78 22 73 46Z" fill="${d}" ${L}/><path d="M66 16 Q88 22 84 62 Q80 46 70 36Z" fill="${c}" ${L}/><path d="M74 24 Q84 34 82 52" stroke="${d}" stroke-width="1.2" fill="none"/>`,
    front: `<path d="M28 46 Q24 15 50 11 Q76 15 72 46 L69 34 Q62 26 52 24 Q48 32 40 30 Q34 34 31 38Z" fill="${c}" ${L}/><circle cx="68" cy="17" r="3" fill="#e04a5a" ${Lt}/><path d="M36 17 Q46 12 58 14" stroke="${h}" stroke-width="2.2" fill="none" stroke-linecap="round"/>` }),
  // 5 양갈래
  (c, d, h) => ({ back: `<path d="M27 46 Q22 22 34 13 Q50 4 66 13 Q78 22 73 46Z" fill="${d}" ${L}/><path d="M30 26 Q12 34 16 76 Q22 56 30 46Z" fill="${c}" ${L}/><path d="M70 26 Q88 34 84 76 Q78 56 70 46Z" fill="${c}" ${L}/>`,
    front: `<path d="M28 46 Q24 15 50 11 Q76 15 72 46 L68 34 Q60 30 52 27 L50 22 L48 27 Q40 30 32 34Z" fill="${c}" ${L}/><circle cx="30" cy="27" r="2.8" fill="#ffd34a" ${Lt}/><circle cx="70" cy="27" r="2.8" fill="#ffd34a" ${Lt}/><path d="M36 17 Q44 13 50 14" stroke="${h}" stroke-width="2.2" fill="none" stroke-linecap="round"/>` }),
  // 6 뽀글 머리
  (c, d, h) => {
    const ring = [[28, 44], [26, 34], [29, 24], [35, 16], [43, 11], [50, 10], [57, 11], [65, 16], [71, 24], [74, 34], [72, 44]];
    return { back: ring.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7.2" fill="${d}" ${L}/>`).join(''),
      front: [[33, 27], [39, 22], [45, 25], [50, 21], [55, 25], [61, 22], [67, 27]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.6" fill="${c}" ${L}/>`).join('') + `<path d="M40 17 Q46 14 52 15" stroke="${h}" stroke-width="2" fill="none" stroke-linecap="round"/>` };
  },
  // 7 똥머리
  (c, d, h) => ({ back: `<path d="M27 46 Q22 22 34 13 Q50 4 66 13 Q78 22 73 46Z" fill="${d}" ${L}/><circle cx="50" cy="7" r="8.5" fill="${c}" ${L}/><path d="M44 5 Q50 1 56 5" stroke="${h}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
    front: `<path d="M28 46 Q24 16 50 13 Q76 16 72 46 L69 33 Q60 26 50 25 Q40 26 31 33Z" fill="${c}" ${L}/><path d="M44 14.5 L56 14.5" stroke="#ff7aa8" stroke-width="2.4" stroke-linecap="round"/><path d="M36 19 Q44 15 50 16" stroke="${h}" stroke-width="2" fill="none" stroke-linecap="round"/>` }),
  // 8 옆가르마
  (c, d, h) => ({ back: `<path d="M27 46 Q22 22 34 13 Q50 4 66 13 Q78 22 73 46Z" fill="${d}" ${L}/>`,
    front: `<path d="M27 48 Q22 14 56 11 Q78 14 73 46 L70 34 Q66 28 60 24 Q48 34 34 34 Q30 38 29 44Z" fill="${c}" ${L}/><path d="M42 14 Q54 14 62 22" stroke="${d}" stroke-width="1.3" fill="none"/><path d="M46 13 Q56 11 66 15" stroke="${h}" stroke-width="2.2" fill="none" stroke-linecap="round"/>` }),
  // 9 투블럭
  (c, d, h) => ({ back: `<path d="M28.5 44 Q26 20 36 13 Q50 6 64 13 Q74 20 71.5 44Z" fill="${d}" ${L}/>`,
    front: `<path d="M29 40 Q26 12 50 9 Q74 12 71 40 L70 30 Q64 22 54 23 Q50 30 42 27 Q34 28 30 34Z" fill="${c}" ${L}/><path d="M29.5 36 L29.5 44 M70.5 36 L70.5 44" stroke="${shade(c, -0.5)}" stroke-width="1" opacity=".5"/><path d="M38 14 Q48 10 58 12" stroke="${h}" stroke-width="2.2" fill="none" stroke-linecap="round"/>` }),
];

// ── 의상 (몸통: 어깨 y70 ~ 아래 100) ──
const BODY = (c, d) => `<path d="M8 100 Q10 82 22 76 Q34 70 44 70 L56 70 Q66 70 78 76 Q90 82 92 100Z" fill="${c}" ${L}/><path d="M72 76 Q88 82 92 100 L80 100 Q80 86 72 79Z" fill="${d}" opacity=".8"/>`;
const TRACK = (c) => `${BODY(c, shade(c, -0.25))}<path d="M41 70 L50 82 L59 70 L57 68 L50 77 L43 68Z" fill="#f4f4f4" ${L}/><path d="M50 82 L50 100" stroke="#e6e6ea" stroke-width="2"/><path d="M50 82 L50 100" stroke="${O}" stroke-width=".8"/><path d="M14 84 L20 100 M86 84 L80 100" stroke="#f4f4f4" stroke-width="4.5"/>`;
const TOPS = {
  _top: () => `${BODY('#f2efe8', '#d8d2c4')}<path d="M42 70.5 Q50 77 58 70.5" fill="none" stroke="${O}" stroke-width="1.4"/>`,
  top_tee: () => `${BODY('#f2efe8', '#d8d2c4')}<path d="M42 70.5 Q50 77 58 70.5" fill="none" stroke="${O}" stroke-width="1.4"/>`,
  top_hoodie: () => `${BODY('#8a52c8', '#62349a')}<path d="M33 72 Q50 64 67 72 Q64 82 50 84 Q36 82 33 72Z" fill="#62349a" ${L}/><path d="M45 82 L44 94 M55 82 L56 94" stroke="#f4f4f4" stroke-width="1.8" stroke-linecap="round"/><path d="M38 92 L62 92 L60 100 L40 100Z" fill="#62349a" opacity=".6"/>`,
  top_track_b: () => TRACK('#2f6fd0'),
  top_track_r: () => TRACK('#d8404a'),
  top_coat: () => `${BODY('#2a3e70', '#1a284c')}<path d="M36 69 Q50 64 64 69 L66 77 Q50 82 34 77Z" fill="#dcdce2" ${L}/><path d="M56 76 L64 76 L66 98 L57 98Z" fill="#dcdce2" ${L}/><path d="M58 82 L65 82 M58 88 L65 88" stroke="#b0b0bc" stroke-width="1.3"/>`,
  top_knit: () => `${BODY('#7ab8ec', '#4a8ac8')}<path d="M41 70.5 Q50 76 59 70.5 L59 73.5 Q50 79 41 73.5Z" fill="#5a9ad8" ${Lt}/>${[[30, 86], [44, 90], [58, 86], [72, 90], [20, 94], [84, 96]].map(([x, y]) => `<path d="M${x} ${y - 3} l1 2.2 2.4 .3 -1.8 1.6 .5 2.4 -2.1 -1.2 -2.1 1.2 .5 -2.4 -1.8 -1.6 2.4 -.3Z" fill="#fff" opacity=".9"/>`).join('')}`,
  top_shirt: () => `${BODY('#f8f8f6', '#d8dce4')}<path d="M41 70 L50 78 L59 70 L57 68 L50 74 L43 68Z" fill="#fff" ${L}/><path d="M48 75 L52 75 L53 95 L50 99 L47 95Z" fill="#2f5aa8" ${Lt}/><path d="M47.6 75 L52.4 75 L51.6 78 L48.4 78Z" fill="#244a90"/>`,
  top_jacket: () => `${BODY('#7a8a3a', '#5a6a2a')}<path d="M36 70 Q50 62 64 70 Q62 76 50 77 Q38 76 36 70Z" fill="#e8dcc0" ${L}/><path d="M50 77 L50 100" stroke="${O}" stroke-width="1.2"/><path d="M22 86 L34 86 L34 96 L22 96Z M66 86 L78 86 L78 96 L66 96Z" fill="#6a7a30" ${Lt}/><path d="M22 89 L34 89 M66 89 L78 89" stroke="${O}" stroke-width=".9"/>`,
  top_hanbok: () => `${BODY('#f4e8c8', '#dccba0')}<path d="M40 69 L50 82 L60 69" fill="none" stroke="#2f5d8a" stroke-width="3.2"/><path d="M50 82 Q44 90 40 100 M50 82 Q55 91 58 100" stroke="#c42a40" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="50" cy="82" r="2.2" fill="#c42a40" ${Lt}/><path d="M10 92 Q12 88 16 86 L22 100 L9 100Z M90 92 Q88 88 84 86 L78 100 L91 100Z" fill="#c42a40" opacity=".85"/>`,
  top_dopo: () => `${BODY('#f3eee2', '#d6cfbe')}<path d="M40 69 L56 92 M60 69 L50 82" stroke="${O}" stroke-width="1.3" fill="none"/><path d="M40 69 L56 92" stroke="#2a2a2a" stroke-width="3" opacity=".85"/><path d="M14 96 Q50 92 86 96" stroke="#6a2a3a" stroke-width="3" fill="none"/>`,
  top_armor: () => `${BODY('#2c3a5a', '#1c2440')}<path d="M30 80 L70 80 L70 100 L30 100Z" fill="#9a2a2a" ${L}/><path d="M30 87 L70 87 M30 94 L70 94" stroke="#e8b830" stroke-width="1.4"/><path d="M10 88 Q16 74 30 74 L30 84 Q18 84 12 94Z M90 88 Q84 74 70 74 L70 84 Q82 84 88 94Z" fill="#8a96a8" ${L}/>`,
  top_blouse: () => `${BODY('#fbf4f6', '#e4d4da')}<path d="M42 70 Q50 76 58 70" fill="none" stroke="${O}" stroke-width="1.3"/><path d="M50 75 L43 71 L43 79Z M50 75 L57 71 L57 79Z" fill="#e8607a" ${Lt}/><circle cx="50" cy="75" r="1.8" fill="#c84060" ${Lt}/><path d="M50 79 L50 100" stroke="#d8c4ca" stroke-width="1"/>`,
  top_sailor: () => `${BODY('#f6f6f2', '#d8dae0')}<path d="M30 74 Q50 70 70 74 L66 84 L50 92 L34 84Z" fill="#24346a" ${L}/><path d="M33 77 Q50 73 67 77" stroke="#f4f4f4" stroke-width="1.2" fill="none"/><path d="M50 86 L44 96 L50 93 L56 96Z" fill="#d8303a" ${Lt}/>`,
  top_dress: () => `${BODY('#f2b8c8', '#d890a8')}<path d="M40 69 Q50 79 60 69" fill="#fff" ${Lt}/>${[[24, 88], [38, 94], [52, 88], [66, 94], [80, 88], [30, 99], [74, 99]].map(([x, y]) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-1.6" rx="1.1" ry="1.7" fill="#fff" transform="rotate(${a})"/>`).join('')}<circle r=".8" fill="#f0c040"/></g>`).join('')}`,
  top_cardigan: () => `${BODY('#f4a0b8', '#d87898')}<path d="M43 70 L50 100 L57 70 Q50 75 43 70Z" fill="#fbf6ee" ${Lt}/><circle cx="47.6" cy="84" r="1.1" fill="#fff" ${Lt}/><circle cx="46.4" cy="92" r="1.1" fill="#fff" ${Lt}/><path d="M20 86 L32 86 M68 86 L80 86" stroke="#d87898" stroke-width="1.4" opacity=".6"/>`,
  top_suit: () => `${BODY('#1e2030', '#12131e')}<path d="M42 70 L50 86 L58 70Z" fill="#f8f8f6" ${Lt}/><path d="M46 73 L50 75 L54 73 L54 77 L50 75 L46 77Z" fill="#1a1a1a" ${Lt}/><path d="M42 70 L50 86 L38 100 M58 70 L50 86 L62 100" stroke="#3a3c50" stroke-width="1.6" fill="none"/>`,
};
// ── 그림 의상 (그림 생성기로 만든 옷을 배경을 지워 겹쳐요) ── x·y·w: 100칸 그림 위 자리, ar: 세로/가로 비율
export const IMG_TOPS = {
  top_leather: { src: '/img/wear/leather.webp', x: 2, y: 59, w: 96, ar: 291 / 520 },
  top_vest3: { src: '/img/wear/vest.webp', x: 9, y: 55, w: 82, ar: 390 / 520 },
  top_hoodie_red: { src: '/img/wear/hoodie.webp', x: 1, y: 58, w: 98, ar: 263 / 520 },
};
const IMG_DATA = {}; // 브라우저가 불러온 그림 (도트 변환 때 그림 안에 넣어야 해서 data: 주소로 바꿔 둬요)
export async function loadWearImages() {
  await loadAvatarAssets();
  await Promise.all(Object.entries(IMG_TOPS).map(async ([id, t]) => {
    if (IMG_DATA[id]) return;
    const b = await (await fetch(t.src)).blob();
    IMG_DATA[id] = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); });
  }));
}
for (const id of Object.keys(IMG_TOPS)) TOPS[id] = () => '';
// ── 배경 ──
const BGS = {
  _bg: (id, r) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34418a"/><stop offset="1" stop-color="#222a60"/></linearGradient>|<rect ${r} fill="url(#${id})"/>`,
  bg_star: (id, r) => `|<rect ${r} fill="#141a3e"/>${[[12, 10], [24, 30], [86, 14], [90, 60], [16, 66], [80, 34], [8, 44], [66, 6], [34, 8], [94, 84]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 0.7 : 1.3}" fill="#fff6c0"/>`).join('')}<circle cx="82" cy="18" r="7" fill="#fff3b0"/><circle cx="85" cy="16" r="6.2" fill="#141a3e"/>`,
  bg_sunset: (id, r) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9a5a"/><stop offset=".6" stop-color="#ff6a7a"/><stop offset="1" stop-color="#6a3a8a"/></linearGradient>|<rect ${r} fill="url(#${id})"/><circle cx="78" cy="30" r="9" fill="#ffe08a" opacity=".85"/>`,
  bg_cherry: (id, r) => `|<rect ${r} fill="#ffe4ee"/>${[[10, 12], [30, 6], [84, 10], [92, 40], [12, 50], [76, 66], [20, 84], [88, 86], [64, 18]].map(([x, y]) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-2" rx="1.4" ry="2.2" fill="#ff9ab8" transform="rotate(${a})"/>`).join('')}<circle r=".8" fill="#ffd34a"/></g>`).join('')}`,
  bg_casino: (id, r) => `|<rect ${r} fill="#6a1220"/><g opacity=".22" fill="#ffd34a">${[[12, 12], [88, 22], [10, 70], [90, 76], [50, 4]].map(([x, y]) => `<path d="M${x} ${y - 5} l4 5 -4 5 -4 -5Z"/>`).join('')}</g>`,
  bg_library: (id, r) => `|<rect ${r} fill="#3a2414"/>${[0, 1, 2].map((k) => `<rect x="0" y="${k * 34 + 28}" width="100" height="3" fill="#6a4422"/>${[3, 9, 14, 20, 80, 86, 91, 96].map((x, i) => `<rect x="${x}" y="${k * 34 + 10 + (i % 3) * 2}" width="${4 + (i % 2)}" height="${18 - (i % 3) * 2}" fill="${['#8a2a2a', '#2a5a8a', '#c49a3a', '#3a7a4a'][(i + k) % 4]}"/>`).join('')}`).join('')}`,
  bg_palace: (id, r) => `|<rect ${r} fill="#bfe0f0"/><path d="M-5 40 L105 40 L112 50 L-12 50Z" fill="#3a4a5a"/><path d="M-12 50 Q50 44 112 50" stroke="#2a3440" stroke-width="2.4" fill="none"/><rect x="0" y="50" width="100" height="50" fill="#c44a3a"/><path d="M14 50 L14 100 M34 50 L34 100 M66 50 L66 100 M86 50 L86 100" stroke="#8a2a22" stroke-width="3"/><path d="M0 54 L100 54" stroke="#3a8a6a" stroke-width="3"/>`,
};
// 그림 배경 (img/av/bg/*.png, 135칸 도트)
const BG_PX = ['spring', 'beach', 'school', 'park', 'karaoke', 'hanok', 'army', 'police', 'xmas', 'kitchen', 'street', 'fire', 'ski', 'pool', 'hike', 'hawaii', 'soccer', 'stars', 'fog'];
const BG_DATA = {};
for (const n of BG_PX) BGS['bg_px_' + n] = (id, r) => `|${BG_DATA[n] ? `<image href="${BG_DATA[n]}" ${r} preserveAspectRatio="none" style="image-rendering:pixelated"/>` : `<rect ${r} fill="#34418a"/>`}`;
export const ITEM_ART = { ...Object.fromEntries(Object.keys(TOPS).map((k) => [k, 'top'])), ...Object.fromEntries(Object.keys(BGS).map((k) => [k, 'bg'])) };
export const hasArt = (id) => typeof id === 'string' && !id.startsWith('_') && Object.prototype.hasOwnProperty.call(ITEM_ART, id);
export const slotOfArt = (id) => (hasArt(id) ? ITEM_ART[id] : '');

// 상점 진열용: 옷만 / 배경만 그린 그림
export function itemSvg(id) {
  if (ITEM_ART[id] === 'top') return `<svg viewBox="0 62 100 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${TOPS[id]()}<path d="M44 66 L56 66 L57 73 L43 73Z" fill="#00000022"/></svg>`;
  if (ITEM_ART[id] === 'bg') { const P = 'itz'; const [d, b] = BGS[id](`${P}g`, 'x="0" y="0" width="100" height="100"').split('|'); return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>${d}</defs>${b}</svg>`; }
  return '';
}

// ── 도트 그림 불러오기 · 합치기 (브라우저에서만) ──
const PXA = { img: {}, range: {}, acc: {}, lum: {}, tmed: {}, ready: false, comp: new Map() };
async function loadPx(name, url) {
  const im = new Image(); im.src = url; await im.decode();
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d'); x.drawImage(im, 0, 0);
  PXA.img[name] = x.getImageData(0, 0, im.width, im.height);
}
async function loadBgImages() {
  await Promise.all(BG_PX.map(async (n) => {
    if (BG_DATA[n]) return;
    try { const b = await (await fetch(`/img/av/bg/${n}.png`)).blob(); BG_DATA[n] = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); }); } catch {}
  }));
}
export async function loadAvatarAssets() {
  await loadBgImages();
  if (PXA.ready) return;
  await Promise.all([loadPx('base_f', '/img/av/base_f.png'), loadPx('base_m', '/img/av/base_m.png'), ...HAIRS.map((h) => loadPx(h.id, `/img/av/items/${h.id}.png`)), ...PX_EYES.map((e) => loadPx(e.id, `/img/av/items/${e.id}.png`)), ...PX_NOSES.map((e) => loadPx(e.id, `/img/av/items/${e.id}.png`)), ...PX_MOUTHS.map((e) => loadPx(e.id, `/img/av/items/${e.id}.png`)), ...PX_FACES.map((e) => loadPx(e.id, `/img/av/items/${e.id}.png`)), ...PX_TOPS.map((e) => loadPx(e.id, `/img/av/items/${e.id}.png`)), ...PX_TOPS.filter((e) => e.hat).map((e) => loadPx(e.id + '_h', `/img/av/items/${e.id}_h.png`))]);
  // 헤어마다: 밝기 범위(명암 살리기) + 리본·머리끈 같은 장식(머리 색과 다른 선명한 색)은 원래 색 그대로
  const hsv = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx]; };
  for (const h of HAIRS) {
    const d = PXA.img[h.id].data; const Ls = [], hues = [], sats = [], vals = [];
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 2) continue; const L = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; if (L < 30) continue;
      Ls.push(L); const [hu, sa, v] = hsv(d[i], d[i + 1], d[i + 2]); hues.push(hu); sats.push(sa); vals.push(v);
    }
    const q = (arr, p) => { const a = arr.slice().sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(a.length * p))] || 0; };
    // 밝기 5% · 중간 · 95% → 어두운 그늘 · 고른 머리색 · 하이라이트
    // 밝기 순위표: 원래 머리가 검든 밝든 '이 머리 안에서 몇 번째로 밝은지'로 새 색을 칠해요
    const W = PXA.img[h.id].width, N = d.length / 4, lum = new Uint8Array(N), on = (k) => k >= 0 && k < N && d[k * 4 + 3] > 1 && d[k * 4 + 3] !== 254;
    for (let k = 0; k < N; k++) lum[k] = Math.round(0.3 * d[k * 4] + 0.59 * d[k * 4 + 1] + 0.11 * d[k * 4 + 2]);
    const nbr = (k) => { const x = k % W, r = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const j = k + dy * W + dx; if (x + dx >= 0 && x + dx < W && on(j)) r.push(j); } return r; };
    // 튀는 점 지우기: 혼자 동떨어진 어두운 점은 주변 밝기로
    const L0 = lum.slice();
    for (let k = 0; k < N; k++) {
      if (!on(k)) continue; const nb = nbr(k); if (nb.length < 5) continue;
      const v = nb.map((j) => L0[j]).sort((x, y) => x - y), med = v[v.length >> 1];
      if (L0[k] < med - 35 && nb.filter((j) => L0[j] < L0[k] + 20).length <= 1) lum[k] = med;
    }
    // 명암 차이가 작은 머리(원래 검은 머리)는 살짝 부드럽게 → 다른 색에서 얼룩덜룩하지 않게
    const hv = []; for (let k = 0; k < N; k++) if (on(k)) hv.push(lum[k]); hv.sort((x, y) => x - y);
    const lowc = (hv[Math.floor(hv.length * 0.9)] - hv[Math.floor(hv.length * 0.1)]) < 45, md0 = hv[hv.length >> 1];
    if (lowc) { // 정수리(이마 위)의 어두운 얼룩만 고르게: 머리 결(줄무늬)은 그대로 둬요
      for (let k = 0; k < W * 26; k++) if (on(k) && lum[k] < md0) lum[k] = Math.round((lum[k] + md0 * 2) / 3);
    }
    PXA.lum[h.id] = lum;
    // 밝기 기준: 중간(50%)을 고른 머리색에, 10%·90%를 그늘·하이라이트에 (폭이 너무 좁으면 넓혀서 얼룩 방지)
    const lv = []; for (let k = 0; k < N; k++) if (on(k)) lv.push(lum[k]); lv.sort((x, y) => x - y);
    const pq = (p) => lv[Math.min(lv.length - 1, Math.floor(lv.length * p))] || 0;
    const md = pq(0.5), lo = Math.min(pq(0.08), md - 16), hi = Math.max(pq(0.92), md + 20);
    const cdf = new Float32Array(256);
    for (let L = 0; L < 256; L++) cdf[L] = L < md ? 0.5 * Math.max(0, (L - lo) / (md - lo)) : 0.5 + 0.5 * Math.min(1, (L - md) / (hi - md));
    PXA.range[h.id] = cdf;
    // 리본·머리끈 같은 장식은 그림에 알파 254로 표시해 뒀어요 → 원래 색 그대로
    const acc = new Uint8Array(d.length / 4);
    for (let i = 0, k = 0; i < d.length; i += 4, k++) if (d[i + 3] === 254) acc[k] = 1;
    PXA.acc[h.id] = acc;
  }
  PXA.ready = true;
  for (const t of PX_TOPS) {   // 의상 주 색의 중간 밝기
    const im = PXA.img[t.id]; if (!im) continue; const v = [];
    for (let k = 0; k < im.data.length; k += 4) if (im.data[k + 3] === 253) v.push(0.3 * im.data[k] + 0.59 * im.data[k + 1] + 0.11 * im.data[k + 2]);
    v.sort((x, y) => x - y); PXA.tmed[t.id] = v[v.length >> 1] ?? 100;
  }
}
export const avatarReady = () => PXA.ready;
export const hcHex = (av) => (typeof av.hc === 'string' ? av.hc : HC[av.hc] || HC[0]);
export const skHex = (av) => (typeof av.sk === 'string' ? av.sk : SK[av.sk] || SK[SK_DEF]);
const isDarkHex = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); return 0.3 * r + 0.59 * g + 0.11 * b < 45; };
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function compose(av) {
  const key = `${av.base}|${av.hair}|${av.hc}|${av.eye}|${av.nose}|${av.mouth}|${av.face}|${av.sk}|${av.top}|${av.tc}`;
  if (PXA.comp.has(key)) return PXA.comp.get(key);
  const b = PXA.img['base_' + av.base];
  const out = new ImageData(new Uint8ClampedArray(b.data), b.width, b.height);
  const o = out.data;
  const faceCut = new Uint8Array(o.length / 4);
  for (const fid of [av.face, av.eye, av.nose, av.mouth]) { const ey = fid && PXA.img[fid];
  if (ey) { const d = ey.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] === 1) { o[i + 3] = 0; faceCut[i >> 2] = 1; } else if (d[i + 3] > 1) { o[i] = d[i]; o[i + 1] = d[i + 1]; o[i + 2] = d[i + 2]; o[i + 3] = 255; } } }
  const S0 = rgb(SK[SK_DEF]), ST = rgb(skHex(av)), skf = [ST[0] / S0[0], ST[1] / S0[1], ST[2] / S0[2]];
  if (skHex(av) !== SK[SK_DEF]) {   // 피부색: 살색 계열 칸만 같은 비율로 바꿔요(명암 유지)
    const f = skf;
    for (let i = 0; i < o.length; i += 4) {
      if (!o[i + 3]) continue; const r = o[i], g = o[i + 1], b = o[i + 2];
      if (r > 120 && r >= g && g >= b && r - b >= 22 && r - b <= 105 && g - b <= 62) {
        o[i] = Math.min(255, r * f[0]); o[i + 1] = Math.min(255, g * f[1]); o[i + 2] = Math.min(255, b * f[2]);
      }
    }
  }
  const tp = av.top && PXA.img[av.top];   // 의상: 피부색 바꾼 뒤, 머리카락 아래
  if (tp) {
    const d = tp.data, T = av.tc && !PX_TOPS.find((t) => t.id === av.top)?.fixed ? rgb(av.tc) : null, md = PXA.tmed[av.top] ?? 100;
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3];
      if (a === 1) { o[i + 3] = 0; continue; }
      if (a < 2) continue;
      if (a === 252) {   // 옷 사이로 보이는 피부: 고른 피부색으로
        o[i] = Math.min(255, d[i] * skf[0]); o[i + 1] = Math.min(255, d[i + 1] * skf[1]); o[i + 2] = Math.min(255, d[i + 2] * skf[2]);
      } else if (T && a === 253) {   // 고른 옷 색: 원래 밝기 비율(명암)을 그대로 살려요
        const L = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
        let t = 1 + (L / md - 1) * 0.85; t = Math.max(0.2, t);
        for (let c = 0; c < 3; c++) o[i + c] = t <= 1 ? T[c] * t : Math.min(255, T[c] + (255 - T[c]) * Math.min(1, (t - 1) * 0.9));
      } else { o[i] = d[i]; o[i + 1] = d[i + 1]; o[i + 2] = d[i + 2]; }
      o[i + 3] = 255;
    }
  }
  const h = av.hair && PXA.img[av.hair];
  if (h) {
    const d = h.data, cdf = PXA.range[av.hair], lum = PXA.lum[av.hair];
    const T = hcHex(av), acc = PXA.acc[av.hair];
    const dk = isDarkHex(T);
    const ramp = [[0, rgb(shade(T, dk ? -0.6 : -0.72))], [0.2, rgb(shade(T, dk ? -0.3 : -0.4))], [0.5, rgb(dk ? shade(T, 0.02) : T)], [1, rgb(shade(T, dk ? 0.3 : 0.34))]];
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3];
      if (a === 1) { o[i + 3] = 0; continue; }     // 기본형 머리 지우기
      if (a < 2) continue;
      if (acc[i >> 2]) { o[i] = d[i]; o[i + 1] = d[i + 1]; o[i + 2] = d[i + 2]; o[i + 3] = 255; continue; } // 장식은 그대로
      const px = i >> 2, W = h.width, x = px % W;
      const edge = [x > 0 ? i - 4 : -1, x < W - 1 ? i + 4 : -1, i - W * 4, i + W * 4].some((j) => j < 0 || j >= d.length || d[j + 3] < 2);
      const t = edge ? 0 : cdf[lum[px]];   // 머리 가장자리는 진한 테두리
      let k = 1; while (k < ramp.length - 1 && t > ramp[k][0]) k++;
      const [t0, p] = ramp[k - 1], [t1, q] = ramp[k], u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
      const c = p.map((v, j) => v + (q[j] - v) * u);
      o[i] = c[0]; o[i + 1] = c[1]; o[i + 2] = c[2]; o[i + 3] = 255;
    }
  }
  // 제복 모자: 모자 위·옆으로 삐져나온 머리카락은 지우고, 모자를 맨 위에 씌워요
  const hatIm = av.top && PX_TOPS.find((t) => t.id === av.top)?.hat && PXA.img[av.top + '_h'];
  if (hatIm) {
    const hd = hatIm.data, W = hatIm.width, bot = new Int16Array(W).fill(-1);
    // 모자 밑단: 맨 위부터 끊김 없이 이어진 모자 부분의 끝 (아래쪽 끈·장식 점은 제외)
    for (let x = 0; x < W; x++) { let y = 0; while (y < 60 && hd[(y * W + x) * 4 + 3] < 2) y++; if (y >= 60) continue; let last = y, gap = 0;
      for (; y < 60; y++) { if (hd[(y * W + x) * 4 + 3] > 1) { last = y; gap = 0; } else if (++gap > 2) break; } bot[x] = last; }
    const cols = [...bot.keys()].filter((x) => bot[x] >= 0);
    const x0 = cols[0] ?? 0, x1 = cols[cols.length - 1] ?? 0;
    const top = new Int16Array(W).fill(-1); for (const x of cols) for (let y = 0; y < 60; y++) if (hd[(y * W + x) * 4 + 3] > 1) { top[x] = y; break; }
    const brim = cols.length ? Math.min(bot[x0], bot[x1]) : 0;
    const hd2 = h ? h.data : null, isH = (x, y) => hd2[(y * W + x) * 4 + 3] > 1;
    if (hd2) for (let x = 0; x < W; x++) {
      if (bot[x] >= 0) {   // 모자 칸: 모자보다 위로 솟은 머리카락만 지워요 (모자 속 틈으로는 머리가 보이게)
        for (let y = 0; y < top[x]; y++) { const i = (y * W + x) * 4; if (hd2[i + 3] > 1) { o[i] = b.data[i]; o[i + 1] = b.data[i + 1]; o[i + 2] = b.data[i + 2]; o[i + 3] = b.data[i + 3]; } }
        continue;
      }
      if (x < x0 - 14 || x > x1 + 14) continue;
      // 모자 옆: 모자 가장자리 높이보다 위로 솟은 머리, 그리고 아래로 이어지지 않고 혼자 튀어나온 머리만 지워요
      const edgeTop = x < x0 ? top[x0] + Math.round((bot[x0] - top[x0]) * 0.55) : top[x1] + Math.round((bot[x1] - top[x1]) * 0.55);
      let run = false; for (let y = brim; y >= 0; y--) { if (!isH(x, y)) break; if (y === brim) run = true; }
      for (let y = 0; y < Math.max(brim, edgeTop); y++) {
        const i = (y * W + x) * 4; if (hd2[i + 3] < 2) continue;
        let keep = y >= edgeTop && run && isH(x, brim);
        if (keep) for (let yy = y; yy <= brim; yy++) if (!isH(x, yy)) { keep = false; break; }
        if (!keep) { o[i] = b.data[i]; o[i + 1] = b.data[i + 1]; o[i + 2] = b.data[i + 2]; o[i + 3] = b.data[i + 3]; }
      }
    }
    for (let i = 0; i < hd.length; i += 4) if (hd[i + 3] > 1) { o[i] = hd[i]; o[i + 1] = hd[i + 1]; o[i + 2] = hd[i + 2]; o[i + 3] = 255; }
  }
  // 얼굴형이 좁아져 비게 된 턱 옆: 양옆에 머리카락이 있으면 뒷머리(그늘색)로 채워요
  if (h && av.face) {
    const W = out.width, T = hcHex(av), back = rgb(shade(T, isDarkHex(T) ? -0.35 : -0.45));
    for (let k = 0; k < faceCut.length; k++) {
      if (!faceCut[k] || o[k * 4 + 3]) continue; const y = (k / W) | 0, x = k % W; let L = false, R = false;
      for (let dx = 1; dx < 30 && !(L && R); dx++) { if (x - dx >= 0 && h.data[(y * W + x - dx) * 4 + 3] > 1) L = true; if (x + dx < W && h.data[(y * W + x + dx) * 4 + 3] > 1) R = true; }
      if (L && R) { o[k * 4] = back[0]; o[k * 4 + 1] = back[1]; o[k * 4 + 2] = back[2]; o[k * 4 + 3] = 255; }
    }
  }
  const cv = document.createElement('canvas'); cv.width = out.width; cv.height = out.height;
  cv.getContext('2d').putImageData(out, 0, 0);
  const url = cv.toDataURL('image/png');
  PXA.comp.set(key, url);
  return url;
}
// 보기 방식: full = 상반신 전체, card/bust = 얼굴과 어깨, face = 얼굴만 크게 (모두 135칸 기준)
const VIEW = { full: [0, 0, 135], card: [11, 6, 113], bust: [17, 2, 101], face: [33, 22, 70] };
export function avatarSvg(avIn, wear = {}, mode = 'full', fixedId = false) {
  const av = cleanAv(avIn);
  const P = fixedId ? 'avz' : `av${(SEQ = (SEQ + 1) % 1e9).toString(36)}`;
  const [vx, vy, vw] = VIEW[mode] || VIEW.full;
  const bgId = hasArt(wear?.bg) && ITEM_ART[wear.bg] === 'bg' ? wear.bg : '_bg';
  const [bgDef, bgBody] = BGS[bgId](`${P}g`, 'x="0" y="0" width="100" height="100"').split('|');
  const ready = PXA.ready && typeof document !== 'undefined';
  const pic = ready ? `<image href="${compose(av)}" x="0" y="0" width="135" height="135" style="image-rendering:pixelated" preserveAspectRatio="none"/>`
    : '<ellipse cx="67.5" cy="52" rx="26" ry="30" fill="#00000033"/><path d="M22 135 Q30 96 67.5 92 Q105 96 113 135Z" fill="#00000033"/>';
  return `<svg viewBox="${vx} ${vy} ${vw} ${vw}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" shape-rendering="crispEdges"><defs>${bgDef}</defs><g transform="scale(1.35)">${bgBody}</g>${pic}</svg>`;
}

// ── 도트(픽셀) 변환: 그림을 작은 칸으로 찍어서 또렷한 도트 그림으로 만들어요 (브라우저에서만) ──
// 4배 크기로 그린 뒤 4×4 칸마다 가장 많은 색 하나를 골라요 → 번짐 없는 깔끔한 도트
const PX = { cache: new Map(), queue: [], busy: false };
function hashStr(t) { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + t.length.toString(36); }
async function pixelate(svg, w, h) {
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  const K = 3, W = w * K, H = h * K;
  const big = document.createElement('canvas'); big.width = W; big.height = H;
  const bx = big.getContext('2d', { willReadFrequently: true });
  bx.drawImage(img, 0, 0, W, H);
  const src = bx.getImageData(0, 0, W, H).data;
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const ox = out.getContext('2d');
  const od = ox.createImageData(w, h);
  const vals = new Uint32Array(K * K);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let n = 0;
    for (let dy = 0; dy < K; dy++) for (let dx = 0; dx < K; dx++) {
      const i = ((y * K + dy) * W + (x * K + dx)) * 4;
      // 색을 살짝 묶어서(4단계 버림) 비슷한 색끼리 같은 표로 세요
      vals[n++] = ((src[i] >> 2) << 18) | ((src[i + 1] >> 2) << 12) | ((src[i + 2] >> 2) << 6) | (src[i + 3] >> 2);
    }
    let best = vals[0], bc = 0;
    for (let a = 0; a < n; a++) { let c = 0; for (let b = 0; b < n; b++) if (vals[b] === vals[a]) c++; if (c > bc) { bc = c; best = vals[a]; } }
    const o = (y * w + x) * 4;
    od.data[o] = ((best >> 18) & 63) << 2; od.data[o + 1] = ((best >> 12) & 63) << 2; od.data[o + 2] = ((best >> 6) & 63) << 2; od.data[o + 3] = (best & 63) >= 32 ? 255 : 0;
  }
  ox.putImageData(od, 0, 0);
  return out.toDataURL('image/png');
}
async function pump() {
  if (PX.busy) return;
  PX.busy = true;
  while (PX.queue.length) {
    const { key, svg, w, h } = PX.queue.shift();
    try {
      const url = await pixelate(svg, w, h);
      PX.cache.set(key, url);
      document.querySelectorAll(`img[data-px="${key}"]`).forEach((im) => { im.src = url; });
    } catch { PX.cache.set(key, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)); }
    if (PX.queue.length && PX.queue.length % 6 === 0) await new Promise((r) => setTimeout(r, 0)); // 화면이 멈추지 않게 조금씩
  }
  PX.busy = false;
}
// 도트 그림 <img> (처음엔 원본 그림을 보여 주고, 도트가 다 되면 바꿔 끼워요)
export function pxImg(svg, w, h, cls = '') {
  const key = hashStr(svg + w + 'x' + h);
  let url = PX.cache.get(key);
  if (!url) {
    url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    if (!PX.queue.some((q) => q.key === key)) { PX.queue.push({ key, svg, w, h }); setTimeout(pump, 0); }
  }
  return `<img class="pxav ${cls}" data-px="${key}" src="${url}" alt="" draggable="false">`;
}
const PX_RES = { full: 135, card: 113, bust: 101, face: 70 }; // 도트 그림과 칸 수를 1:1로 맞춰요
export function avatarImg(av, wear = {}, mode = 'full') { const n = PX_RES[mode] || 64; return pxImg(avatarSvg(av, wear, mode, true), n, n); }
// 의상만 (인물 없이): 옷 칸만 그려서 보여줘요
const TOPC = new Map();
export function topOnlyImg(id, tc = '') {
  const key = id + '|' + tc;
  if (!TOPC.has(key)) {
    const im = PXA.img[id]; if (!im) return '';
    const W = im.width, T = tc ? rgb(tc) : null, md = PXA.tmed[id] ?? 100;
    const bbox = (d) => { let x0 = W, x1 = -1, y0 = W, y1 = -1; for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const a = d[(y * W + x) * 4 + 3]; if (a > 1 && a !== 252) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } } return x1 < 0 ? null : { x0, x1, y0, y1 }; };
    const parts = [];   // [이미지, 줄 범위] — 모자 세트면 모자를 위에, 사이 얼굴 자리는 2줄만 띄워요
    const hat = PX_TOPS.find((t) => t.id === id)?.hat && PXA.img[id + '_h'];
    const bb = bbox(im.data), hb = hat ? bbox(hat.data) : null;
    if (hb) parts.push([hat.data, hb]); parts.push([im.data, bb]);
    const X0 = Math.min(...parts.map((p) => p[1].x0)), X1 = Math.max(...parts.map((p) => p[1].x1));
    const CW = X1 - X0 + 1, gap = hb ? 2 : 0, CH = parts.reduce((n, p) => n + p[1].y1 - p[1].y0 + 1, 0) + gap;
    const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
    const ctx = cv.getContext('2d'), out = ctx.createImageData(CW, CH), o = out.data;
    let oy = 0;
    for (const [d, r] of parts) {
      for (let y = r.y0; y <= r.y1; y++) for (let x = X0; x <= X1; x++) {
        const i = (y * W + x) * 4, j = ((oy + y - r.y0) * CW + (x - X0)) * 4, a = d[i + 3];
        if (a < 2 || a === 252) continue;
        if (T && a === 253) { const L = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; const t = Math.max(0.2, 1 + (L / md - 1) * 0.85);
          for (let c = 0; c < 3; c++) o[j + c] = t <= 1 ? T[c] * t : Math.min(255, T[c] + (255 - T[c]) * Math.min(1, (t - 1) * 0.9)); }
        else { o[j] = d[i]; o[j + 1] = d[i + 1]; o[j + 2] = d[i + 2]; }
        o[j + 3] = 255;
      }
      oy += r.y1 - r.y0 + 1 + gap;
    }
    ctx.putImageData(out, 0, 0); TOPC.set(key, cv.toDataURL());
  }
  return `<img class="pxav toponly" src="${TOPC.get(key)}" alt="" draggable="false">`;
}
export function itemImg(id) {
  if (IMG_TOPS[id]) return `<img class="pxav wear" src="${IMG_TOPS[id].src}" alt="" draggable="false">`;
  const svg = itemSvg(id);
  if (!svg) return '';
  return ITEM_ART[id] === 'top' ? pxImg(svg, 100, 40) : pxImg(svg, 64, 64);
}
