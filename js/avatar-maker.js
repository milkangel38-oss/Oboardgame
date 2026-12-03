// O게임 아바타 — 2등신 캐릭터를 부위별 그림(레이어)으로 겹쳐 그려요 (전부 직접 그린 SVG, 외부 그림 없음)
//
// 프로필 av = { skin, face, eyes, brows, mouth, cheek, hair, hc }  ← 옷장에서 무료로 고르는 얼굴·헤어 (번호)
// 입은 옷 wear = { hat, glasses, top, bottom, shoes, hand, bg }    ← 상점에서 산 아이템 id
//
// avatarSvg(av, wear, 'full')  전신 (옷장·내 정보·상점)
// avatarSvg(av, wear, 'bust')  얼굴+어깨 (동그란 프로필 칸, 게임 화면 얼굴)

export const AV_OPTS = {
  skin: ['#ffe3cc', '#f9d0a8', '#eab48a', '#cf9268', '#a06a45', '#fff1e8'],
  face: ['동글', '넓적', '갸름'],
  eyes: ['초롱', '반짝', '웃음', '졸음', '시크', '윙크'],
  brows: ['기본', '진한', '화난', '걱정', '없음'],
  mouth: ['미소', '활짝', '고양이', '오!', '씨익', '메롱', '무표정'],
  cheek: ['없음', '발그레', '주근깨', '반짝볼'],
  hair: ['짧은 머리', '단발', '긴 생머리', '포니테일', '양갈래', '뾰족 머리', '뽀글 머리', '똥머리', '옆가르마', '까까머리'],
  hc: ['#2e2019', '#5c3622', '#a5672f', '#ecc55c', '#d6452d', '#ff93bd', '#5d7fff', '#7d52d6', '#3dbb8c', '#e9e9f2'],
};
export const AV_DEFAULT = { skin: 0, face: 0, eyes: 0, brows: 0, mouth: 0, cheek: 1, hair: 0, hc: 1 };
export const WEAR_SLOTS = ['hat', 'glasses', 'top', 'bottom', 'shoes', 'hand', 'bg'];

// 저장된 값 → 안전한 번호만 (이상한 값은 기본값)
export function cleanAv(av) {
  const out = {};
  for (const k of Object.keys(AV_DEFAULT)) {
    const v = Number(av?.[k]);
    out[k] = Number.isInteger(v) && v >= 0 && v < AV_OPTS[k].length ? v : AV_DEFAULT[k];
  }
  return out;
}

const INK = '#3a2622';
// 색을 조금 어둡게/밝게
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(c + amt * (amt < 0 ? c : 255 - c))));
  return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((c) => c.toString(16).padStart(2, '0')).join('');
}

// ── 머리 모양 (얼굴형마다 크기) ──
const FACE = [{ rx: 35, ry: 32 }, { rx: 37.5, ry: 30.5 }, { rx: 33, ry: 34 }];

// ── 머리카락: back(얼굴 뒤) · front(앞머리) ──
const HAIR = [
  // 0 짧은 머리
  (c, d) => ({
    back: `<ellipse cx="60" cy="46" rx="37" ry="31" fill="${c}"/>`,
    front: `<path d="M23 54 Q19 15 60 13 Q101 15 97 54 Q94 41 87 35 Q81 45 71 39 Q64 47 56 39 Q47 46 40 37 Q31 42 23 54Z" fill="${c}"/><path d="M38 22 Q52 15 70 18" stroke="${shade(c, .35)}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>`,
  }),
  // 1 단발
  (c, d) => ({
    back: `<path d="M21 52 Q18 12 60 11 Q102 12 99 52 L99 82 Q92 90 85 82 L85 56 L35 56 L35 82 Q28 90 21 82Z" fill="${c}"/>`,
    front: `<path d="M23 54 Q20 14 60 13 Q100 14 97 54 Q96 46 92 41 Q76 44 60 41 Q44 44 28 41 Q24 46 23 54Z" fill="${c}"/><path d="M36 23 Q50 15 68 17" stroke="${shade(c, .35)}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>`,
  }),
  // 2 긴 생머리
  (c, d) => ({
    back: `<path d="M20 52 Q17 10 60 9 Q103 10 100 52 L105 120 Q96 126 88 118 L86 70 L34 70 L32 118 Q24 126 15 120Z" fill="${c}"/>`,
    front: `<path d="M23 58 Q19 13 60 12 Q101 13 97 58 Q95 44 88 34 Q70 46 52 36 Q40 44 30 42 Q25 48 23 58Z" fill="${c}"/><path d="M34 24 Q48 14 66 16" stroke="${shade(c, .35)}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>`,
  }),
  // 3 포니테일
  (c, d) => ({
    back: `<ellipse cx="60" cy="46" rx="37" ry="31" fill="${c}"/><path d="M86 26 Q122 32 112 96 Q106 74 92 58Z" fill="${c}"/><path d="M98 46 Q112 58 110 82" stroke="${d}" stroke-width="2" fill="none" opacity=".5"/>`,
    front: `<path d="M23 54 Q20 14 60 13 Q100 14 97 54 Q93 40 85 34 Q72 44 58 38 Q44 46 34 38 Q27 44 23 54Z" fill="${c}"/><circle cx="91" cy="30" r="5" fill="#ff5a7a"/><path d="M36 23 Q50 15 68 17" stroke="${shade(c, .35)}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>`,
  }),
  // 4 양갈래
  (c, d) => ({
    back: `<ellipse cx="60" cy="46" rx="37" ry="31" fill="${c}"/><path d="M28 40 Q2 52 8 104 Q16 84 30 66Z" fill="${c}"/><path d="M92 40 Q118 52 112 104 Q104 84 90 66Z" fill="${c}"/>`,
    front: `<path d="M23 54 Q20 14 60 13 Q100 14 97 54 Q94 42 88 37 Q76 44 66 38 Q60 44 54 38 Q44 44 32 37 Q26 42 23 54Z" fill="${c}"/><circle cx="25" cy="44" r="4.5" fill="#ffd23f"/><circle cx="95" cy="44" r="4.5" fill="#ffd23f"/><path d="M36 23 Q50 15 68 17" stroke="${shade(c, .35)}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>`,
  }),
  // 5 뾰족 머리
  (c, d) => ({
    back: `<ellipse cx="60" cy="46" rx="37" ry="31" fill="${c}"/>`,
    front: `<path d="M23 56 L15 36 L30 32 L26 14 L44 22 L52 4 L63 19 L78 6 L81 23 L98 16 L93 33 L105 40 L97 56 Q91 42 82 37 Q71 46 61 38 Q50 46 40 38 Q30 43 23 56Z" fill="${c}"/><path d="M44 22 L50 30 M63 19 L64 28 M81 23 L78 30" stroke="${shade(c, .35)}" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>`,
  }),
  // 6 뽀글 머리
  (c, d) => {
    const pts = [[24, 50], [22, 38], [28, 27], [37, 19], [48, 14], [60, 12], [72, 14], [83, 19], [92, 27], [98, 38], [96, 50]];
    const ring = (r, f) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`).join('');
    return {
      back: `<ellipse cx="60" cy="44" rx="40" ry="33" fill="${c}"/>${ring(11, c)}`,
      front: `${ring(9, c)}${[[34, 36], [46, 34], [60, 33], [74, 34], [86, 36]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="${c}"/>`).join('')}${pts.slice(2, 9).map(([x, y]) => `<circle cx="${x - 2}" cy="${y - 2}" r="2.6" fill="${shade(c, .35)}" opacity=".6"/>`).join('')}`,
    };
  },
  // 7 똥머리
  (c, d) => ({
    back: `<ellipse cx="60" cy="46" rx="37" ry="31" fill="${c}"/><circle cx="60" cy="9" r="14" fill="${c}"/><path d="M50 4 Q60 -2 70 4" stroke="${shade(c, .35)}" stroke-width="2.6" fill="none" opacity=".7"/>`,
    front: `<path d="M23 54 Q20 15 60 14 Q100 15 97 54 Q94 40 86 35 Q72 40 60 36 Q48 40 34 35 Q26 40 23 54Z" fill="${c}"/><rect x="50" y="18" width="20" height="5" rx="2.5" fill="#ff7aa8"/>`,
  }),
  // 8 옆가르마
  (c, d) => ({
    back: `<ellipse cx="60" cy="46" rx="37" ry="31" fill="${c}"/>`,
    front: `<path d="M23 56 Q18 13 64 12 Q101 15 97 54 Q97 38 86 30 Q66 42 44 33 Q33 40 23 56Z" fill="${c}"/><path d="M48 18 Q66 16 84 26" stroke="${shade(c, .35)}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>`,
  }),
  // 9 까까머리
  (c, d) => ({
    back: '',
    front: `<path d="M25.5 48 Q25 17 60 16 Q95 17 94.5 48 Q91 31 60 29 Q29 31 25.5 48Z" fill="${c}" opacity=".9"/>`,
  }),
];

// ── 눈 ──
const EYES = [
  () => `<ellipse cx="47" cy="57" rx="4.4" ry="5.6" fill="${INK}"/><ellipse cx="73" cy="57" rx="4.4" ry="5.6" fill="${INK}"/><circle cx="48.6" cy="55" r="1.7" fill="#fff"/><circle cx="74.6" cy="55" r="1.7" fill="#fff"/>`,
  () => `<ellipse cx="47" cy="57" rx="5.6" ry="7" fill="${INK}"/><ellipse cx="73" cy="57" rx="5.6" ry="7" fill="${INK}"/><ellipse cx="47" cy="59" rx="4" ry="4" fill="#6a4a9a"/><ellipse cx="73" cy="59" rx="4" ry="4" fill="#6a4a9a"/><circle cx="49" cy="54" r="2.3" fill="#fff"/><circle cx="75" cy="54" r="2.3" fill="#fff"/><circle cx="45" cy="60" r="1.1" fill="#fff"/><circle cx="71" cy="60" r="1.1" fill="#fff"/>`,
  () => `<path d="M41 59 Q47 51 53 59 M67 59 Q73 51 79 59" stroke="${INK}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`,
  () => `<path d="M41 57 Q47 61 53 57 M67 57 Q73 61 79 57" stroke="${INK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
  () => `<ellipse cx="47" cy="58" rx="4.6" ry="4" fill="${INK}"/><ellipse cx="73" cy="58" rx="4.6" ry="4" fill="${INK}"/><path d="M41 55 L53 55 M67 55 L79 55" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><circle cx="48.6" cy="58" r="1.3" fill="#fff"/><circle cx="74.6" cy="58" r="1.3" fill="#fff"/>`,
  () => `<ellipse cx="47" cy="57" rx="4.4" ry="5.6" fill="${INK}"/><circle cx="48.6" cy="55" r="1.7" fill="#fff"/><path d="M67 58 Q73 53 79 58" stroke="${INK}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`,
];
// ── 눈썹 ── (c: 머리색)
const BROWS = [
  (c) => `<path d="M42 46 Q47 43.5 52 46 M68 46 Q73 43.5 78 46" stroke="${c}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
  (c) => `<path d="M41 46 Q47 42.5 53 45.5 M67 45.5 Q73 42.5 79 46" stroke="${c}" stroke-width="3.8" fill="none" stroke-linecap="round"/>`,
  (c) => `<path d="M41 43 L53 47 M79 43 L67 47" stroke="${c}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  (c) => `<path d="M41 47 L52 43.5 M79 47 L68 43.5" stroke="${c}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
  () => '',
];
// ── 입 ──
const MOUTH = [
  () => `<path d="M55 68 Q60 73 65 68" stroke="${INK}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
  () => `<path d="M53 67 Q60 67 67 67 Q66 77 60 77 Q54 77 53 67Z" fill="#7a2730"/><path d="M55.5 72.5 Q60 70 64.5 72.5 Q63 76.5 60 76.5 Q57 76.5 55.5 72.5Z" fill="#ff7c8c"/>`,
  () => `<path d="M53 67 Q56.5 71 60 67 Q63.5 71 67 67" stroke="${INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
  () => `<ellipse cx="60" cy="70" rx="3.4" ry="4" fill="#7a2730"/>`,
  () => `<path d="M52 67 Q60 75 68 67Z" fill="#fff" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M56 68.5 L56 70.8 M60 69 L60 71.5 M64 68.5 L64 70.8" stroke="${INK}" stroke-width=".9" opacity=".4"/>`,
  () => `<path d="M54 68 Q60 72 66 68" stroke="${INK}" stroke-width="2.3" fill="none" stroke-linecap="round"/><path d="M57.5 70 Q57.5 76 60.5 76 Q63.5 76 63 70.5Z" fill="#ff7c8c" stroke="${INK}" stroke-width="1.2"/>`,
  () => `<path d="M55 69 L65 69" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`,
];
// ── 볼 ──
const CHEEK = [
  () => '',
  () => `<ellipse cx="38" cy="66" rx="5.6" ry="3.4" fill="#ff7c9c" opacity=".5"/><ellipse cx="82" cy="66" rx="5.6" ry="3.4" fill="#ff7c9c" opacity=".5"/>`,
  () => [[35, 64], [39, 66], [37, 68.5], [81, 64], [85, 66], [83, 68.5]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.1" fill="#a5603a" opacity=".7"/>`).join(''),
  () => `<ellipse cx="38" cy="66" rx="5.6" ry="3.4" fill="#ff7c9c" opacity=".5"/><ellipse cx="82" cy="66" rx="5.6" ry="3.4" fill="#ff7c9c" opacity=".5"/><path d="M36 64.5 L37.5 63 M39.5 64.5 L41 63 M80 64.5 L81.5 63 M83.5 64.5 L85 63" stroke="#fff" stroke-width="1" stroke-linecap="round"/>`,
];

// ── 상점 아이템 그림: id → { back?: 몸 뒤, front: 앞 } ──
// 위치 기준: 머리 (60,50) · 몸통 y86~122 · 다리 y118~142 · 오른손 (89,116)
const TEE = (c, trim) => `<path d="M42 86 Q60 80 78 86 L88 98 L81 104 L79 100 L80 122 Q60 126 40 122 L41 100 L39 104 L32 98Z" fill="${c}"/><path d="M52 83 Q60 89 68 83" stroke="${trim}" stroke-width="2.4" fill="none"/>`;
export const ITEM_ART = {
  // 기본 옷 (처음부터 입고 있어요)
  _top: { front: TEE('#f5f2ea', '#d9d1c0') },
  _bottom: { front: `<path d="M40 116 L80 116 L81 132 L63 132 L60 125 L57 132 L39 132Z" fill="#3b4a7a"/>` },
  _shoes: { front: `<ellipse cx="51" cy="145" rx="8.5" ry="4.8" fill="#f4f4f4" stroke="#9aa0ae" stroke-width="1.2"/><ellipse cx="69" cy="145" rx="8.5" ry="4.8" fill="#f4f4f4" stroke="#9aa0ae" stroke-width="1.2"/>` },

  // 모자
  hat_crown: { front: `<path d="M38 26 L36 6 L47 16 L60 2 L73 16 L84 6 L82 26Z" fill="#ffd34a" stroke="#c48a16" stroke-width="1.8" stroke-linejoin="round"/><rect x="37" y="22" width="46" height="6" rx="2" fill="#f0b82a" stroke="#c48a16" stroke-width="1.4"/><circle cx="60" cy="14" r="3.2" fill="#ff3d5a"/><circle cx="46" cy="20" r="2.2" fill="#3dc4ff"/><circle cx="74" cy="20" r="2.2" fill="#3dc4ff"/>` },
  hat_wizard: { front: `<path d="M24 30 Q60 18 96 30 Q100 36 92 36 L28 36 Q20 36 24 30Z" fill="#4a2a8a"/><path d="M34 31 Q50 -18 86 -6 Q66 2 82 30Z" fill="#5d36a8"/><path d="M36 30 Q60 24 82 30" stroke="#ffd34a" stroke-width="3"/><path d="M60 8 l2 4 4 .6 -3 3 .8 4 -3.8 -2 -3.8 2 .8 -4 -3 -3 4 -.6Z" fill="#ffd34a"/>` },
  hat_beanie: { front: `<path d="M22 44 Q20 8 60 8 Q100 8 98 44Z" fill="#e2453c"/><rect x="21" y="36" width="78" height="11" rx="5.5" fill="#c4322b"/><path d="M30 36 L30 47 M40 36 L40 47 M50 36 L50 47 M60 36 L60 47 M70 36 L70 47 M80 36 L80 47 M90 36 L90 47" stroke="#a82822" stroke-width="1.6"/><circle cx="60" cy="6" r="7" fill="#f5f2ea"/>` },
  hat_cat: { front: `<path d="M26 34 Q60 10 94 34" stroke="#2e2a33" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M28 30 L24 8 L44 20Z" fill="#2e2a33"/><path d="M92 30 L96 8 L76 20Z" fill="#2e2a33"/><path d="M29 25 L27.5 14 L37 20Z M91 25 L92.5 14 L83 20Z" fill="#ff9cbc"/>` },
  // 안경
  gl_round: { front: `<circle cx="47" cy="57" r="8.5" fill="rgba(255,255,255,.18)" stroke="#5a3a1a" stroke-width="2.2"/><circle cx="73" cy="57" r="8.5" fill="rgba(255,255,255,.18)" stroke="#5a3a1a" stroke-width="2.2"/><path d="M55.5 56 Q60 53 64.5 56 M38.5 55 L28 52 M81.5 55 L92 52" stroke="#5a3a1a" stroke-width="2" fill="none"/>` },
  gl_sun: { front: `<path d="M37 52 L57 52 L56 60 Q54 65 47 65 Q39 65 38 60Z M63 52 L83 52 L82 60 Q81 65 73 65 Q66 65 64 60Z" fill="#1d1f2a" stroke="#000" stroke-width="1.4"/><path d="M57 54 L63 54 M37 53 L27 50 M83 53 L93 50" stroke="#000" stroke-width="2.2"/><path d="M41 55 L46 55 M67 55 L72 55" stroke="#8ab4ff" stroke-width="1.6" opacity=".7"/>` },
  gl_mono: { front: `<circle cx="73" cy="57" r="9" fill="rgba(255,255,255,.2)" stroke="#d4a52a" stroke-width="2.4"/><path d="M73 66 Q76 80 70 92" stroke="#d4a52a" stroke-width="1.4" fill="none" stroke-dasharray="2 2"/>` },
  // 상의
  top_hoodie: { back: `<path d="M34 84 Q60 66 86 84 Q80 96 60 94 Q40 96 34 84Z" fill="#4c8a5e"/>`, front: `${TEE('#5aa06e', '#3f7a52')}<path d="M48 106 L72 106 L70 116 L50 116Z" fill="#4c8a5e"/><path d="M56 86 L55 98 M64 86 L65 98" stroke="#f5f2ea" stroke-width="1.6" stroke-linecap="round"/>` },
  top_suit: { front: `${TEE('#f9f9f6', '#ddd')}<path d="M42 86 L54 92 L60 122 L40 122 L41 100Z M78 86 L66 92 L60 122 L80 122 L79 100Z" fill="#2a2d3a"/><path d="M54 86 L60 90 L66 86 L66 92 L60 89 L54 92Z" fill="#c0283a"/><circle cx="58" cy="104" r="1.4" fill="#d4a52a"/><circle cx="58" cy="113" r="1.4" fill="#d4a52a"/>` },
  top_cape: { back: `<path d="M40 84 Q60 78 80 84 L98 136 Q60 148 22 136Z" fill="#a81e2e"/><path d="M22 136 Q60 148 98 136" stroke="#ffd34a" stroke-width="3" fill="none"/>`, front: `${TEE('#f5ead0', '#d9c79a')}<path d="M40 84 Q50 92 46 104 L38 100Z M80 84 Q70 92 74 104 L82 100Z" fill="#c42a3a"/><path d="M42 84 Q60 94 78 84" stroke="#f5f2ea" stroke-width="5" fill="none" stroke-linecap="round" stroke-dasharray="1 4"/><circle cx="60" cy="90" r="4" fill="#ffd34a" stroke="#c48a16" stroke-width="1.2"/>` },
  top_stripe: { front: `${TEE('#f5f2ea', '#3b5bd6')}<path d="M40 94 L80 94 M40 102 L80 102 M40 110 L80 110 M40 118 L80 118" stroke="#3b5bd6" stroke-width="3.2" opacity=".85"/>` },
  // 하의
  bot_jeans: { front: `<path d="M40 116 L80 116 L81 140 L63 140 L60 126 L57 140 L39 140Z" fill="#4a6fa8"/><path d="M60 118 L60 126 M44 120 L52 120 M68 120 L76 120" stroke="#2f4f80" stroke-width="1.4"/>` },
  bot_skirt: { front: `<path d="M40 115 L80 115 L88 134 Q60 140 32 134Z" fill="#c4423a"/><path d="M46 115 L42 136 M60 115 L60 138 M74 115 L78 136 M36 124 L84 124" stroke="#7a1e1a" stroke-width="1.6" opacity=".55"/>` },
  // 신발
  sh_boots: { front: `<path d="M44 128 L57 128 L58 146 Q52 150 42 148 L43 140Z M63 128 L76 128 L77 140 L78 148 Q68 150 62 146Z" fill="#7a4a24" stroke="#4a2a10" stroke-width="1.2"/><path d="M44 132 L57 132 M63 132 L76 132" stroke="#c48a4a" stroke-width="1.6"/>` },
  sh_gold: { front: `<ellipse cx="51" cy="145" rx="9" ry="5.2" fill="#ffd34a" stroke="#c48a16" stroke-width="1.4"/><ellipse cx="69" cy="145" rx="9" ry="5.2" fill="#ffd34a" stroke="#c48a16" stroke-width="1.4"/><circle cx="48" cy="143" r="1.3" fill="#fff"/><circle cx="66" cy="143" r="1.3" fill="#fff"/>` },
  // 손 소품 (오른손)
  hand_cards: { front: `<g transform="translate(92 108)"><rect x="-6" y="-16" width="11" height="15" rx="2" fill="#fff" stroke="#999" transform="rotate(-25)"/><rect x="-5" y="-17" width="11" height="15" rx="2" fill="#fff" stroke="#999"/><rect x="-4" y="-16" width="11" height="15" rx="2" fill="#fff" stroke="#999" transform="rotate(25)"/><path d="M0 -12 l2 3 -2 3 -2 -3Z" fill="#e0303a"/></g>` },
  hand_dice: { front: `<g transform="translate(93 108) rotate(-12)"><rect x="-7" y="-7" width="14" height="14" rx="3" fill="#fff" stroke="#888" stroke-width="1.2"/><circle cx="-3" cy="-3" r="1.4" fill="#e0303a"/><circle cx="0" cy="0" r="1.4" fill="#e0303a"/><circle cx="3" cy="3" r="1.4" fill="#e0303a"/></g>` },
  hand_wand: { front: `<path d="M89 118 L102 90" stroke="#5a3a1a" stroke-width="3" stroke-linecap="round"/><path d="M102 82 l2.4 5 5.4 .8 -4 3.8 1 5.4 -4.8 -2.6 -4.8 2.6 1 -5.4 -4 -3.8 5.4 -.8Z" fill="#ffd34a" stroke="#c48a16" stroke-width="1"/>` },
  // 배경
  bg_star: { bg: (vb) => `<rect ${vb} fill="#1b2350"/>${[[14, 20], [30, 120], [100, 28], [108, 100], [20, 70], [96, 140], [58, 150], [80, 8]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.2 : 2}" fill="#fff6c0"/>`).join('')}<circle cx="102" cy="22" r="8" fill="#fff3b0"/><circle cx="106" cy="19" r="7" fill="#1b2350"/>` },
  bg_casino: { bg: (vb) => `<rect ${vb} fill="#6a1220"/><g opacity=".22" fill="#ffd34a">${[[16, 20], [104, 30], [14, 110], [106, 120], [60, 6]].map(([x, y]) => `<path d="M${x} ${y - 7} l6 7 -6 7 -6 -7Z"/>`).join('')}</g><rect x="0" y="148" width="120" height="12" fill="#14532d"/>` },
  bg_library: { bg: (vb) => `<rect ${vb} fill="#3a2414"/>${[0, 1, 2, 3].map((r) => `<rect x="0" y="${r * 40 + 34}" width="120" height="4" fill="#6a4422"/>${[4, 12, 18, 26, 90, 98, 106, 112].map((x, i) => `<rect x="${x}" y="${r * 40 + 14 + (i % 3) * 3}" width="${5 + (i % 2) * 2}" height="${20 - (i % 3) * 3}" fill="${['#8a2a2a', '#2a5a8a', '#c49a3a', '#3a7a4a'][(i + r) % 4]}"/>`).join('')}`).join('')}` },
};

// 아이템 id 검사 (그림이 있는 것만)
export const hasArt = (id) => typeof id === 'string' && !id.startsWith('_') && Object.prototype.hasOwnProperty.call(ITEM_ART, id);

export function avatarSvg(avIn, wear = {}, mode = 'full') {
  const av = cleanAv(avIn);
  const skin = AV_OPTS.skin[av.skin], skD = shade(skin, -0.12);
  const hc = AV_OPTS.hc[av.hc], hcD = shade(hc, -0.25);
  const f = FACE[av.face];
  const hair = HAIR[av.hair](hc, hcD);
  const w = (slot) => (hasArt(wear?.[slot]) ? ITEM_ART[wear[slot]] : null);
  const top = w('top') || ITEM_ART._top, bottom = w('bottom') || ITEM_ART._bottom, shoes = w('shoes') || ITEM_ART._shoes;
  const hat = w('hat'), gl = w('glasses'), hand = w('hand'), bg = w('bg');
  const bust = mode === 'bust' || mode === 'face';
  const [vx, vy, vw] = mode === 'face' ? [22, 22, 76] : [10, 1, 100]; // face: 얼굴만 크게 (옷장 고르기 칸)
  const vbox = bust ? `${vx} ${vy} ${vw} ${vw}` : '0 0 120 160';
  const vbRect = bust ? `x="${vx}" y="${vy}" width="${vw}" height="${vw}"` : 'x="0" y="0" width="120" height="160"';
  const bgLayer = bg ? bg.bg(vbRect) : bust ? `<rect ${vbRect} fill="#f6e7c8"/><circle cx="60" cy="40" r="44" fill="#fff4dc"/>` : '';
  const hatHides = wear?.hat === 'hat_beanie'; // 비니는 앞머리를 덮어요
  return `<svg viewBox="${vbox}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    ${bgLayer}
    ${bust ? '' : '<ellipse cx="60" cy="152" rx="28" ry="5" fill="rgba(0,0,0,.18)"/>'}
    ${hair.back}
    ${top.back || ''}
    <rect x="46" y="116" width="11" height="28" rx="5" fill="${skin}"/><rect x="63" y="116" width="11" height="28" rx="5" fill="${skin}"/>
    ${shoes.front}
    ${bottom.front}
    <rect x="31" y="90" width="10" height="26" rx="5" fill="${skin}" transform="rotate(14 36 90)"/><rect x="79" y="90" width="10" height="26" rx="5" fill="${skin}" transform="rotate(-14 84 90)"/>
    <circle cx="30" cy="115" r="5.2" fill="${skin}"/><circle cx="90" cy="115" r="5.2" fill="${skin}"/>
    <rect x="54" y="78" width="12" height="10" rx="3" fill="${skD}"/>
    ${top.front}
    <ellipse cx="${60 - f.rx}" cy="56" rx="5" ry="7" fill="${skin}"/><ellipse cx="${60 + f.rx}" cy="56" rx="5" ry="7" fill="${skin}"/>
    <ellipse cx="60" cy="50" rx="${f.rx}" ry="${f.ry}" fill="${skin}"/>
    ${CHEEK[av.cheek]()}${EYES[av.eyes]()}${MOUTH[av.mouth]()}
    ${hatHides ? '' : hair.front}
    ${BROWS[av.brows](hcD)}
    ${gl ? gl.front : ''}
    ${hat ? hat.front : ''}
    ${hand ? hand.front : ''}
  </svg>`;
}
