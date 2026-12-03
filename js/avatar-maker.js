// O게임 아바타 — 약 3등신 캐릭터를 부위별 그림(레이어)으로 겹쳐 그려요. 그라데이션으로 빛·그림자를 넣어 입체감을 내요.
// 전부 직접 그린 SVG (외부 그림 없음)
//
// 프로필 av = { skin, face, eyes, ec, brows, mouth, cheek, hair, hc }  ← 옷장에서 무료로 고르는 얼굴·헤어 (번호)
// 입은 옷 wear = { hat, glasses, top, bottom, shoes, hand, bg }        ← 상점에서 산 아이템 id
//
// avatarSvg(av, wear, 'full')  전신 (옷장·내 정보·상점)
// avatarSvg(av, wear, 'bust')  얼굴+어깨 (동그란 프로필 칸, 게임 화면 얼굴)
// avatarSvg(av, wear, 'face')  얼굴만 크게 (옷장 고르기 칸)

export const AV_OPTS = {
  skin: ['#f9dcc2', '#f3c9a6', '#e6b28a', '#cf9268', '#a76f4a', '#fff0e4'],
  face: ['동글', '갸름', '넓적'],
  eyes: ['초롱', '왕눈', '웃음', '졸음', '시크', '윙크'],
  ec: ['#5a3624', '#2a2630', '#3d62a8', '#3a8a5a', '#9a3a6a', '#a8802a'],
  brows: ['기본', '진한', '화난', '걱정', '없음'],
  mouth: ['미소', '활짝', '고양이', '오!', '씨익', '메롱', '무표정'],
  cheek: ['없음', '발그레', '주근깨', '홍조'],
  hair: ['짧은 머리', '단발', '긴 생머리', '포니테일', '땋은 양갈래', '쪽머리', '상투', '뽀글 머리', '옆가르마', '더벅머리'],
  hc: ['#2a1f1c', '#5a3522', '#9a6232', '#e6c060', '#c8402c', '#f08ab0', '#4a6ad8', '#6e4cc0', '#3aa680', '#e2e2ea'],
};
export const AV_DEFAULT = { skin: 0, face: 0, eyes: 0, ec: 0, brows: 0, mouth: 0, cheek: 1, hair: 0, hc: 1 };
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

// 색을 조금 어둡게(-)/밝게(+)
export function shade(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(c + a * (a < 0 ? c : 255 - c))));
  return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((c) => c.toString(16).padStart(2, '0')).join('');
}

// ── 그리는 도구: 그라데이션은 아바타마다 고유 id (한 화면에 여러 명이 있어도 안 섞이게) ──
let SEQ = 0;
function painter() {
  const P = `av${(SEQ = (SEQ + 1) % 1e9).toString(36)}_`;
  const defs = [], made = {};
  const def = (key, html) => { if (!made[key]) { made[key] = P + Object.keys(made).length; defs.push(html(made[key])); } return `url(#${made[key]})`; };
  return {
    P, defs,
    // 원통(옷·팔·다리): 왼쪽이 밝고 오른쪽으로 갈수록 어두워요
    cyl: (c) => def('c' + c, (id) => `<linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="${shade(c, 0.2)}"/><stop offset=".35" stop-color="${c}"/><stop offset=".8" stop-color="${shade(c, -0.22)}"/><stop offset="1" stop-color="${shade(c, -0.36)}"/></linearGradient>`),
    // 공(얼굴·손): 왼쪽 위에서 빛
    ball: (c) => def('b' + c, (id) => `<radialGradient id="${id}" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="${shade(c, 0.35)}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, -0.18)}"/></radialGradient>`),
    // 머리카락: 위쪽에 광택 띠
    hair: (c) => def('h' + c, (id) => `<linearGradient id="${id}" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="${shade(c, 0.12)}"/><stop offset=".22" stop-color="${shade(c, 0.45)}"/><stop offset=".32" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, -0.35)}"/></linearGradient>`),
    // 번진 동그라미(볼터치·그림자)
    soft: (c, o = 1) => def('s' + c + o, (id) => `<radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`),
    ol: (c, w = 0.9) => `stroke="${shade(c, -0.55)}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`,
  };
}

// ── 얼굴형 ──
const HEAD = [
  'M33 27 Q32 10 50 10 Q68 10 67 27 L66 36 Q64 47 50 48 Q36 47 34 36Z',
  'M34 27 Q33 10 50 10 Q67 10 66 27 L65 35 Q62 48 50 50 Q38 48 35 35Z',
  'M32 27 Q31 11 50 11 Q69 11 68 27 L68 37 Q66 47 50 47.5 Q34 47 32 37Z',
];

// ── 눈 (x: 43, 57 · y: 33) ──
const EYE1 = (x, ec, big = false) => {
  const rx = big ? 3 : 2.3, ry = big ? 3.6 : 2.9;
  return `<ellipse cx="${x}" cy="33" rx="${rx}" ry="${ry}" fill="#24160f"/><ellipse cx="${x}" cy="${33 + ry * 0.3}" rx="${rx * 0.66}" ry="${ry * 0.55}" fill="${ec}"/>
    <circle cx="${x + rx * 0.35}" cy="${33 - ry * 0.38}" r="${big ? 1.15 : 0.9}" fill="#fff"/><circle cx="${x - rx * 0.3}" cy="${33 + ry * 0.55}" r=".45" fill="#fff" opacity=".85"/>
    ${big ? `<path d="M${x - 3.4} 30.4 Q${x} 28.4 ${x + 3.6} 30.6" stroke="#24160f" stroke-width="1.1" fill="none" stroke-linecap="round"/>` : ''}`;
};
const ARC = (x, up) => `<path d="M${x - 2.6} ${up ? 34 : 32.6} Q${x} ${up ? 30.6 : 35.2} ${x + 2.6} ${up ? 34 : 32.6}" stroke="#24160f" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;
const EYES = [
  (ec) => EYE1(43, ec) + EYE1(57, ec),
  (ec) => EYE1(43, ec, true) + EYE1(57, ec, true),
  () => ARC(43, true) + ARC(57, true),
  () => ARC(43, false) + ARC(57, false),
  (ec) => [43, 57].map((x) => `<ellipse cx="${x}" cy="33.8" rx="2.4" ry="2" fill="#24160f"/><ellipse cx="${x}" cy="34.2" rx="1.5" ry="1.2" fill="${ec}"/><circle cx="${x + 0.8}" cy="33.4" r=".6" fill="#fff"/><path d="M${x - 3} 32 L${x + 3} 32" stroke="#24160f" stroke-width="1.2" stroke-linecap="round"/>`).join(''),
  (ec) => EYE1(43, ec) + ARC(57, true),
];
const BROWS = [
  (c) => `<path d="M40 28.4 Q43 27.6 46 28.2 M54 28.2 Q57 27.6 60 28.4" stroke="${c}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`,
  (c) => `<path d="M39.6 28.6 Q43 27.2 46.2 28.2 M53.8 28.2 Q57 27.2 60.4 28.6" stroke="${c}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
  (c) => `<path d="M40 27 L46 29 M60 27 L54 29" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
  (c) => `<path d="M40 29 L46 27.4 M60 29 L54 27.4" stroke="${c}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`,
  () => '',
];
const MOUTH = [
  () => `<path d="M47.3 40.6 Q50 42.2 52.7 40.6" stroke="#9a3a34" stroke-width="1.1" fill="none" stroke-linecap="round"/>`,
  () => `<path d="M47 40 Q50 40.4 53 40 Q52.6 44 50 44 Q47.4 44 47 40Z" fill="#8a2a2c"/><path d="M48.2 42.6 Q50 41.6 51.8 42.6 Q51 43.8 50 43.8 Q49 43.8 48.2 42.6Z" fill="#ff8a90"/>`,
  () => `<path d="M46.6 40.4 Q48.3 42 50 40.4 Q51.7 42 53.4 40.4" stroke="#9a3a34" stroke-width="1" fill="none" stroke-linecap="round"/>`,
  () => `<ellipse cx="50" cy="41.6" rx="1.4" ry="1.8" fill="#8a2a2c"/>`,
  () => `<path d="M46.6 40 Q50 43.6 53.4 40Z" fill="#fff" stroke="#9a3a34" stroke-width=".9" stroke-linejoin="round"/>`,
  () => `<path d="M47.3 40.4 Q50 42 52.7 40.4" stroke="#9a3a34" stroke-width="1" fill="none" stroke-linecap="round"/><path d="M49 41.2 Q49 44.2 50.4 44.2 Q51.6 44.2 51.4 41.3Z" fill="#ff7c88" stroke="#9a3a34" stroke-width=".5"/>`,
  () => `<path d="M48 41 L52 41" stroke="#9a3a34" stroke-width="1.1" stroke-linecap="round"/>`,
];
const CHEEK = [
  () => '',
  (g) => `<ellipse cx="39" cy="38.6" rx="3.6" ry="2.2" fill="${g.soft('#ff6a6a', 0.55)}"/><ellipse cx="61" cy="38.6" rx="3.6" ry="2.2" fill="${g.soft('#ff6a6a', 0.55)}"/>`,
  () => [[37.6, 37.6], [39.4, 38.6], [38.2, 39.6], [62.4, 37.6], [60.6, 38.6], [61.8, 39.6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".45" fill="#a0603c" opacity=".75"/>`).join(''),
  (g) => `<ellipse cx="39" cy="38.4" rx="4.4" ry="2.8" fill="${g.soft('#ff4a5a', 0.75)}"/><ellipse cx="61" cy="38.4" rx="4.4" ry="2.8" fill="${g.soft('#ff4a5a', 0.75)}"/>`,
];

// ── 머리카락: back(얼굴 뒤) · front(앞머리) ── g: 그리는 도구, c: 머리색
const SHINE = '<path d="M39 14.5 Q45 11.5 53 12.5" stroke="#fff" stroke-width="1.2" fill="none" opacity=".38" stroke-linecap="round"/>';
const HAIR = [
  // 0 짧은 머리
  (g, c) => ({ back: `<path d="M32 30 Q30 8 50 8 Q70 8 68 30 L67 37 L33 37Z" fill="${g.hair(c)}" ${g.ol(c)}/>`,
    front: `<path d="M33 29 Q32 11 50 10 Q68 11 67 29 Q63 20 57 19 Q55 24 49 20 Q45 25 39 21 Q36 25 33 29Z" fill="${g.hair(c)}" ${g.ol(c)}/>${SHINE}` }),
  // 1 단발
  (g, c) => ({ back: `<path d="M31 30 Q28 7 50 7 Q72 7 69 30 L70 47 Q66 50 62 46 L62 38 L38 38 L38 46 Q34 50 30 47Z" fill="${g.hair(c)}" ${g.ol(c)}/>`,
    front: `<path d="M33 30 Q32 10 50 9.5 Q68 10 67 30 Q66 23 63 21.5 L37 21.5 Q34 23 33 30Z" fill="${g.hair(c)}" ${g.ol(c)}/>${SHINE}` }),
  // 2 긴 생머리
  (g, c) => ({ back: `<path d="M31 30 Q28 6 50 6 Q72 6 69 30 L72 74 Q66 78 62 72 L62 44 L38 44 L38 72 Q34 78 28 74Z" fill="${g.hair(c)}" ${g.ol(c)}/>`,
    front: `<path d="M33 31 Q31 10 50 9 Q69 10 67 31 Q63 21 50 19 Q40 20 33 31Z" fill="${g.hair(c)}" ${g.ol(c)}/>${SHINE}` }),
  // 3 포니테일
  (g, c) => ({ back: `<path d="M31 30 Q28 6 50 7 Q72 6 69 30 L68 40 L32 40Z" fill="${g.hair(c)}" ${g.ol(c)}/><path d="M64 14 Q82 24 74 70 Q70 50 64 36Z" fill="${g.hair(c)}" ${g.ol(c)}/>`,
    front: `<path d="M33 30 Q32 11 50 10 Q68 11 67 30 Q64 20 56 18 Q54 24 46 21 Q40 25 33 30Z" fill="${g.hair(c)}" ${g.ol(c)}/><path d="M63 13 L68 17" stroke="#d63a3a" stroke-width="3" stroke-linecap="round"/>${SHINE}` }),
  // 4 땋은 양갈래
  (g, c) => {
    const braid = (x0, dx) => [0, 1, 2, 3, 4].map((i) => `<ellipse cx="${x0 + dx * i * 0.8}" cy="${45 + i * 6.2}" rx="${3.4 - i * 0.2}" ry="3.6" fill="${g.hair(c)}" ${g.ol(c)}/>`).join('') + `<circle cx="${x0 + dx * 4}" cy="74" r="2.2" fill="#e85a7a" ${g.ol('#e85a7a')}/>`;
    return { back: `<path d="M31 30 Q28 7 50 7 Q72 7 69 30 L68 42 L32 42Z" fill="${g.hair(c)}" ${g.ol(c)}/>${braid(33, -0.6)}${braid(67, 0.6)}`,
      front: `<path d="M33 30 Q32 10 50 9.5 Q68 10 67 30 Q60 18 50 17 Q40 18 33 30Z" fill="${g.hair(c)}" ${g.ol(c)}/><path d="M50 10 L50 17" stroke="${shade(c, -0.4)}" stroke-width=".8"/>${SHINE}` };
  },
  // 5 쪽머리 (머리 위 쪽)
  (g, c) => ({ back: `<path d="M31 30 Q28 6 50 6 Q72 6 69 30 Q70 44 66 46 L34 46 Q30 44 31 30Z" fill="${g.hair(c)}" ${g.ol(c)}/><circle cx="50" cy="5" r="6" fill="${g.hair(c)}" ${g.ol(c)}/>`,
    front: `<path d="M33 28 Q34 11 50 10 Q66 11 67 28 Q60 18 50 20 Q40 18 33 28Z" fill="${g.hair(c)}" ${g.ol(c)}/>${SHINE}` }),
  // 6 상투
  (g, c) => ({ back: `<path d="M32 30 Q30 8 50 8 Q70 8 68 30 L67 36 L33 36Z" fill="${g.hair(c)}" ${g.ol(c)}/><path d="M46 2 Q50 0 54 2 L55 10 L45 10Z" fill="${g.hair(c)}" ${g.ol(c)}/>`,
    front: `<path d="M34 27 Q36 13 50 12 Q64 13 66 27 Q56 20 50 22 Q44 20 34 27Z" fill="${g.hair(c)}" ${g.ol(c)}/><path d="M33.6 23 Q50 15 66.4 23" stroke="#3a2a22" stroke-width="2.2" fill="none" opacity=".75"/>${SHINE}` }),
  // 7 뽀글 머리
  (g, c) => {
    const pts = [[33, 30], [32, 22], [36, 15], [42, 10], [50, 8], [58, 10], [64, 15], [68, 22], [67, 30]];
    return { back: pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6.4" fill="${g.hair(c)}" ${g.ol(c)}/>`).join(''),
      front: [[37, 21], [43, 18], [50, 17], [57, 18], [63, 21]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.6" fill="${g.hair(c)}" ${g.ol(c)}/>`).join('') + SHINE };
  },
  // 8 옆가르마
  (g, c) => ({ back: `<path d="M32 30 Q30 8 50 8 Q70 8 68 30 L67 38 L33 38Z" fill="${g.hair(c)}" ${g.ol(c)}/>`,
    front: `<path d="M33 31 Q31 10 52 9 Q69 11 67 30 Q66 22 60 18 Q50 24 40 22 Q36 25 33 31Z" fill="${g.hair(c)}" ${g.ol(c)}/><path d="M44 12 Q52 12 60 18" stroke="${shade(c, -0.4)}" stroke-width=".8" fill="none"/>${SHINE}` }),
  // 9 더벅머리
  (g, c) => ({ back: `<path d="M32 30 Q30 8 50 8 Q70 8 68 30 L67 37 L33 37Z" fill="${g.hair(c)}" ${g.ol(c)}/>`,
    front: `<path d="M33 30 L29 22 L34 20 L32 11 L40 13 L43 5 L49 10 L55 4 L58 11 L66 8 L64 16 L71 19 L67 30 Q64 22 59 20 Q56 25 51 21 Q47 26 42 21 Q38 25 33 30Z" fill="${g.hair(c)}" ${g.ol(c)}/>${SHINE}` }),
];

// ── 상점 아이템 그림 ──
// 상의: { sleeve: 소매 색, long: 다리를 덮는 긴 옷, back?: 몸 뒤, body: 몸통 }
// 하의: { leg: 다리 색, body?: 치마 등 } · 신발 · 모자/안경/소품: (g) => 그림 · 배경: (g, rect) => 그림
const TORSO = (g, c) => `<path d="M37 51 Q50 47 63 51 L64 84 Q50 87 36 84Z" fill="${g.cyl(c)}" ${g.ol(c)}/>`;
const SHOE = (g, c) => `<path d="M39 108 Q40 103.5 48 104.5 L48 112 Q43 113 39 112Z M52 104.5 Q60 103.5 61 108 L61 112 Q57 113 52 112Z" fill="${g.cyl(c)}" ${g.ol(c)}/>`;
const TOPS = {
  _top: { sleeve: '#f1ead6', body: (g) => `${TORSO(g, '#f1ead6')}<path d="M45 50 Q50 54 55 50" stroke="#c9bc9a" stroke-width="1.2" fill="none"/>` },
  top_stripe: { sleeve: '#f6f4ee', body: (g) => `${TORSO(g, '#f6f4ee')}<path d="M37 58 L63 58 M36.8 64 L63.2 64 M36.6 70 L63.4 70 M36.4 76 L63.6 76" stroke="#3b5bd6" stroke-width="2.2" opacity=".85"/><path d="M45 50 Q50 54 55 50" stroke="#3b5bd6" stroke-width="1.3" fill="none"/>` },
  top_hoodie: { sleeve: '#4f9a66', body: (g) => `${TORSO(g, '#4f9a66')}<path d="M39 51 Q50 43 61 51 Q58 56 50 55.5 Q42 56 39 51Z" fill="${g.cyl('#3f8256')}" ${g.ol('#3f8256')}/><path d="M47 55 L46.4 63 M53 55 L53.6 63" stroke="#f4f4f4" stroke-width="1" stroke-linecap="round"/><path d="M42 72 L58 72 L57 80 L43 80Z" fill="#3f8256" opacity=".7"/>` },
  top_suit: { sleeve: '#2a2d3a', body: (g) => `${TORSO(g, '#f7f7f3')}<path d="M37 51 L46 55 L50 84 L36 84Z M63 51 L54 55 L50 84 L64 84Z" fill="${g.cyl('#2a2d3a')}" ${g.ol('#2a2d3a')}/><path d="M46 51 L50 53.5 L54 51 L54 55 L50 52.8 L46 55Z" fill="#c4283a"/><circle cx="48.6" cy="66" r=".9" fill="#e0b040"/><circle cx="48.6" cy="74" r=".9" fill="#e0b040"/>` },
  top_cape: { sleeve: '#f4ead0', back: (g) => `<path d="M36 52 Q50 46 64 52 L76 106 Q50 112 24 106Z" fill="${g.cyl('#b02234')}" ${g.ol('#b02234')}/><path d="M24 106 Q50 112 76 106" stroke="#f0c040" stroke-width="2" fill="none"/>`,
    body: (g) => `${TORSO(g, '#f4ead0')}<path d="M36 52 Q41 60 39 76 L35 74Z M64 52 Q59 60 61 76 L65 74Z" fill="${g.cyl('#c42a3e')}" ${g.ol('#c42a3e')}/><circle cx="50" cy="53" r="2.4" fill="${g.ball('#f0c040')}" ${g.ol('#f0c040')}/>` },
  top_hanbok: { sleeve: '#f4e8c8', long: true, body: (g) => `<path d="M38 63 Q50 59 62 63 L72 110 Q50 116 28 110Z" fill="${g.cyl('#cc3a50')}" ${g.ol('#cc3a50')}/><path d="M50 64 L50 112 M43 66 L37 110 M57 66 L63 110" stroke="#8a1e30" stroke-width=".8" opacity=".55"/>
    <path d="M37 51 Q50 47 63 51 L64 66 Q50 69 36 66Z" fill="${g.cyl('#f4e8c8')}" ${g.ol('#f4e8c8')}/><path d="M44 50 L50 58 L56 50" fill="none" stroke="#2f5d8a" stroke-width="2.2"/><path d="M50 58 Q46 64 44 71 M50 58 Q53 65 55.5 72" stroke="#b0283c" stroke-width="2.1" fill="none" stroke-linecap="round"/>` },
  top_dopo: { sleeve: '#f3eee2', long: true, body: (g) => `<path d="M37 51 Q50 47 63 51 L67 106 Q50 110 33 106Z" fill="${g.cyl('#f3eee2')}" ${g.ol('#f3eee2')}/><path d="M44 50 L52 76" stroke="#8a7a6a" stroke-width=".9"/><path d="M36 72 Q50 74 64 72" stroke="#6a2a3a" stroke-width="2.4"/>` },
  top_durumagi: { sleeve: '#6b8fb8', long: true, body: (g) => `<path d="M37 51 Q50 47 63 51 L68 108 Q50 112 32 108Z" fill="${g.cyl('#6b8fb8')}" ${g.ol('#6b8fb8')}/><path d="M50 51 L44 50 L50 74Z" fill="#f3efe6"/><path d="M44 50 L56 74 M56 50 L50 62" stroke="#2a3a5a" stroke-width="1" fill="none"/><path d="M36 74 Q50 77 64 74 L64 78 Q50 81 36 78Z" fill="${g.cyl('#2b3a5a')}" ${g.ol('#2b3a5a')}/>` },
  top_armor: { sleeve: '#2c3a5a', body: (g) => `<path d="M37 51 Q50 47 63 51 L66 92 Q50 96 34 92Z" fill="${g.cyl('#2c3a5a')}" ${g.ol('#2c3a5a')}/><path d="M38 60 L62 60 L62 80 L38 80Z" fill="${g.cyl('#9a2a2a')}" ${g.ol('#9a2a2a')}/><path d="M38 66 L62 66 M38 72 L62 72" stroke="#e8b830" stroke-width="1.1"/>` },
};
const BOTTOMS = {
  _bottom: { leg: '#6a4a36' },
  bot_jeans: { leg: '#4a6fa8', body: () => '<path d="M45 86 L45 92 M55 86 L55 92" stroke="#2f4f80" stroke-width=".7"/>' },
  bot_skirt: { leg: '#3a3040', body: (g) => `<path d="M36.5 80 L63.5 80 L69 98 Q50 102 31 98Z" fill="${g.cyl('#c4423a')}" ${g.ol('#c4423a')}/><path d="M42 80 L39 99 M50 80 L50 100 M58 80 L61 99 M34 90 L66 90" stroke="#7a1e1a" stroke-width=".9" opacity=".5"/>` },
};
const SHOES = {
  _shoes: (g) => SHOE(g, '#4a3428'),
  sh_boots: (g) => `<path d="M41 96 L48 96 L48 112 Q43 113 39 112 L40 104Z M52 96 L59 96 L60 104 L61 112 Q57 113 52 112Z" fill="${g.cyl('#7a4a24')}" ${g.ol('#7a4a24')}/><path d="M41 99 L48 99 M52 99 L59 99" stroke="#c48a4a" stroke-width="1"/>`,
  sh_gold: (g) => `${SHOE(g, '#f0c040')}<circle cx="42.5" cy="107" r=".8" fill="#fff"/><circle cx="55.5" cy="107" r=".8" fill="#fff"/>`,
  sh_kkot: (g) => `${SHOE(g, '#f08aa8')}${[[44, 107.6], [56, 107.6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.5" fill="#fff6a8"/><circle cx="${x}" cy="${y}" r=".7" fill="#e84a6a"/>`).join('')}`,
};
const HATS = {
  hat_gat: (g) => `<ellipse cx="50" cy="13.5" rx="27" ry="4.8" fill="rgba(24,16,14,.8)" stroke="#120a08" stroke-width=".8"/><ellipse cx="44" cy="12.4" rx="12" ry="1.4" fill="#fff" opacity=".18"/>
    <path d="M41 13 L42 1 Q50 -1.2 58 1 L59 13Z" fill="${g.cyl('#2a201c')}" stroke="#120a08" stroke-width=".8"/><path d="M36 15 Q36 40 40 52 M64 15 Q64 40 60 52" stroke="#8a6a4a" stroke-width=".7" fill="none" stroke-dasharray="1.4 1.4"/>`,
  hat_binyeo: (g) => `<path d="M36 6 L64 9" stroke="${g.cyl('#f0c040')}" stroke-width="2.2" stroke-linecap="round"/><circle cx="64" cy="9" r="2" fill="${g.ball('#ff4a5a')}"/><circle cx="36" cy="6" r="1.3" fill="#f0c040"/>`,
  hat_jokduri: (g) => `<path d="M42 10 L44 1 L56 1 L58 10Z" fill="${g.cyl('#1e1a26')}" ${g.ol('#1e1a26')}/><path d="M44 1 L50 -3 L56 1" fill="none" stroke="#f0c040" stroke-width="1.2"/>${[['#ff4a5a', 45, 5], ['#4ab0ff', 50, 4], ['#3ad08a', 55, 5]].map(([c, x, y]) => `<circle cx="${x}" cy="${y}" r="1.2" fill="${c}"/>`).join('')}<circle cx="50" cy="-3" r="1.6" fill="${g.ball('#f0c040')}"/>`,
  hat_crown: (g) => `<path d="M39 12 L37 0 L44 6 L50 -2 L56 6 L63 0 L61 12Z" fill="${g.cyl('#ffd34a')}" ${g.ol('#ffd34a')}/><rect x="38.5" y="10" width="23" height="4" rx="1.5" fill="${g.cyl('#f0b82a')}" ${g.ol('#f0b82a')}/><circle cx="50" cy="5" r="1.8" fill="${g.ball('#ff3d5a')}"/><circle cx="44" cy="9" r="1.1" fill="#3dc4ff"/><circle cx="56" cy="9" r="1.1" fill="#3dc4ff"/>`,
  hat_wizard: (g) => `<ellipse cx="50" cy="13" rx="22" ry="4.2" fill="${g.cyl('#4a2a8a')}" ${g.ol('#4a2a8a')}/><path d="M37 12 Q44 -8 66 -12 Q56 -3 63 12Z" fill="${g.cyl('#5d36a8')}" ${g.ol('#5d36a8')}/><path d="M38 11 Q50 7.5 62 11" stroke="#ffd34a" stroke-width="1.8" fill="none"/><path d="M52 0 l1.3 2.6 2.8 .4 -2 2 .5 2.8 -2.6 -1.4 -2.6 1.4 .5 -2.8 -2 -2 2.8 -.4Z" fill="#ffd34a"/>`,
  hat_beanie: (g) => `<path d="M32 24 Q31 6 50 6 Q69 6 68 24Z" fill="${g.cyl('#e2453c')}" ${g.ol('#e2453c')}/><rect x="31.5" y="19.5" width="37" height="6.5" rx="3" fill="${g.cyl('#c4322b')}" ${g.ol('#c4322b')}/><path d="M36 19.5 L36 26 M41 19.5 L41 26 M46 19.5 L46 26 M51 19.5 L51 26 M56 19.5 L56 26 M61 19.5 L61 26 M66 19.5 L66 26" stroke="#a82822" stroke-width=".8"/><circle cx="50" cy="5" r="4" fill="${g.ball('#f5f2ea')}"/>`,
  hat_cat: (g) => `<path d="M33 21 Q50 5 67 21" stroke="#2e2a33" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M34 16 L32 4 L42 10Z M66 16 L68 4 L58 10Z" fill="${g.cyl('#2e2a33')}" ${g.ol('#2e2a33')}/><path d="M34.6 13 L33.8 7 L39 10.4Z M65.4 13 L66.2 7 L61 10.4Z" fill="#ff9cbc"/>`,
};
const GLASSES = {
  gl_round: () => `<circle cx="43" cy="33" r="4.4" fill="rgba(255,255,255,.18)" stroke="#5a3a1a" stroke-width="1.1"/><circle cx="57" cy="33" r="4.4" fill="rgba(255,255,255,.18)" stroke="#5a3a1a" stroke-width="1.1"/><path d="M47.4 32.4 Q50 31 52.6 32.4 M38.6 32 L33.4 30.6 M61.4 32 L66.6 30.6" stroke="#5a3a1a" stroke-width="1" fill="none"/><path d="M40.6 31 L42.2 30" stroke="#fff" stroke-width=".8" opacity=".7"/>`,
  gl_sun: () => `<path d="M37.6 30.4 L48 30.4 L47.4 34.6 Q46.4 37 43 37 Q39 37 38.2 34.6Z M52 30.4 L62.4 30.4 L61.8 34.6 Q61 37 57 37 Q53.6 37 52.6 34.6Z" fill="#1d1f2a" stroke="#000" stroke-width=".8"/><path d="M48 31.4 L52 31.4 M37.6 31 L33.4 29.6 M62.4 31 L66.6 29.6" stroke="#000" stroke-width="1.2"/><path d="M39.6 32 L43 32 M54 32 L57.4 32" stroke="#8ab4ff" stroke-width=".9" opacity=".7"/>`,
  gl_mono: () => `<circle cx="57" cy="33" r="4.6" fill="rgba(255,255,255,.2)" stroke="#d4a52a" stroke-width="1.3"/><path d="M57 37.6 Q59 44 55 52" stroke="#d4a52a" stroke-width=".8" fill="none" stroke-dasharray="1.2 1.2"/>`,
};
const HANDS = {
  hand_fan: (g) => `<g transform="translate(72 70) rotate(-20)"><path d="M0 0 L-12 -14 Q0 -20 12 -14Z" fill="${g.cyl('#ecd8a0')}" ${g.ol('#ecd8a0')}/><path d="M0 0 L-6 -16 M0 0 L0 -17 M0 0 L6 -16" stroke="#a88a4a" stroke-width=".7"/></g>`,
  hand_spear: (g) => `<path d="M73 18 L73 108" stroke="#6a4422" stroke-width="2.6"/><path d="M73 5 L76.5 18 L69.5 18Z" fill="${g.cyl('#d8dee6')}" ${g.ol('#9aa4b0')}/><path d="M70 20 L76 20 L75 25 L71 25Z" fill="#d03030"/>`,
  hand_dice: (g) => `<g transform="translate(73 73) rotate(-12)"><rect x="-4.5" y="-4.5" width="9" height="9" rx="2" fill="${g.ball('#ffffff')}" stroke="#8a8a8a" stroke-width=".8"/><circle cx="-2" cy="-2" r=".9" fill="#e0303a"/><circle cx="0" cy="0" r=".9" fill="#e0303a"/><circle cx="2" cy="2" r=".9" fill="#e0303a"/></g>`,
  hand_cards: () => `<g transform="translate(73 72)">${[-24, 0, 24].map((r) => `<rect x="-3.4" y="-11" width="7" height="10" rx="1.2" fill="#fff" stroke="#888" stroke-width=".6" transform="rotate(${r})"/>`).join('')}<path d="M0 -9 l1.4 2 -1.4 2 -1.4 -2Z" fill="#e0303a"/></g>`,
  hand_wand: (g) => `<path d="M70 80 L79 58" stroke="#6a4422" stroke-width="1.8" stroke-linecap="round"/><path d="M80 50 l1.7 3.4 3.8 .6 -2.8 2.6 .7 3.8 -3.4 -1.8 -3.4 1.8 .7 -3.8 -2.8 -2.6 3.8 -.6Z" fill="${g.ball('#ffd34a')}" ${g.ol('#ffd34a', 0.6)}/>`,
};
const BGS = {
  bg_star: (g, r) => `<rect ${r} fill="#1b2350"/>${[[12, 8], [24, 96], [86, 14], [90, 84], [16, 56], [80, 110], [48, 116], [66, 2], [34, 28], [74, 50]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 0.8 : 1.4}" fill="#fff6c0"/>`).join('')}<circle cx="84" cy="10" r="6" fill="#fff3b0"/><circle cx="87" cy="8" r="5.4" fill="#1b2350"/>`,
  bg_casino: (g, r) => `<rect ${r} fill="#6a1220"/><g opacity=".2" fill="#ffd34a">${[[12, 10], [88, 20], [10, 90], [90, 100], [50, -2]].map(([x, y]) => `<path d="M${x} ${y - 5} l4 5 -4 5 -4 -5Z"/>`).join('')}</g><rect x="0" y="110" width="100" height="12" fill="#14532d"/>`,
  bg_library: (g, r) => `<rect ${r} fill="#3a2414"/>${[0, 1, 2, 3].map((k) => `<rect x="0" y="${k * 32 + 22}" width="100" height="3" fill="#6a4422"/>${[3, 9, 14, 20, 80, 86, 91, 96].map((x, i) => `<rect x="${x}" y="${k * 32 + 6 + (i % 3) * 2}" width="${4 + (i % 2)}" height="${16 - (i % 3) * 2}" fill="${['#8a2a2a', '#2a5a8a', '#c49a3a', '#3a7a4a'][(i + k) % 4]}"/>`).join('')}`).join('')}`,
  bg_palace: (g, r) => `<rect ${r} fill="#bfe0f0"/><path d="M-10 70 Q20 62 50 66 Q80 62 110 70 L110 124 L-10 124Z" fill="#8ab070"/><path d="M8 54 L92 54 L100 62 L0 62Z" fill="#3a4a5a"/><path d="M0 62 Q50 56 100 62" stroke="#2a3440" stroke-width="2" fill="none"/><rect x="12" y="62" width="76" height="20" fill="#c44a3a"/><path d="M20 62 L20 82 M34 62 L34 82 M66 62 L66 82 M80 62 L80 82" stroke="#8a2a22" stroke-width="2"/><rect x="10" y="82" width="80" height="6" fill="#d8d0c0"/>`,
};
const SETS = [['hat', HATS], ['glasses', GLASSES], ['top', TOPS], ['bottom', BOTTOMS], ['shoes', SHOES], ['hand', HANDS], ['bg', BGS]];
const SLOT_OF = Object.fromEntries(SETS.flatMap(([slot, set]) => Object.keys(set).map((id) => [id, slot])));
const ITEM = Object.fromEntries(SETS.flatMap(([, set]) => Object.entries(set)));

// 아이템 id 검사 (그림이 있는 것만)
export const hasArt = (id) => typeof id === 'string' && !id.startsWith('_') && Object.prototype.hasOwnProperty.call(ITEM, id);
export const slotOfArt = (id) => SLOT_OF[id] || '';

export function avatarSvg(avIn, wear = {}, mode = 'full') {
  const av = cleanAv(avIn);
  const g = painter();
  const skin = AV_OPTS.skin[av.skin], hc = AV_OPTS.hc[av.hc], ec = AV_OPTS.ec[av.ec];
  const pick = (slot, set, def) => { const id = wear?.[slot]; return hasArt(id) && SLOT_OF[id] === slot ? set[id] : def; };
  const top = pick('top', TOPS, TOPS._top), bottom = pick('bottom', BOTTOMS, BOTTOMS._bottom), shoes = pick('shoes', SHOES, SHOES._shoes);
  const hat = pick('hat', HATS, null), gl = pick('glasses', GLASSES, null), hand = pick('hand', HANDS, null), bg = pick('bg', BGS, null);
  const hair = HAIR[av.hair](g, hc);
  const full = mode === 'full';
  const [vx, vy, vw, vh] = mode === 'face' ? [30, 11, 40, 40] : mode === 'bust' ? [21, -3, 58, 58] : [0, -4, 100, 124];
  const rect = `x="${vx}" y="${vy}" width="${vw}" height="${vh}"`;
  const bgLayer = bg ? bg(g, rect) : full ? '' : `<rect ${rect} fill="#f3e2c2"/><rect ${rect} fill="${g.soft('#fff8ea', 1)}"/>`;
  const legC = bottom.leg;
  const body = `
    ${hair.back}
    ${top.back ? top.back(g) : ''}
    <path d="M42 84 L48 84 L48 108 L42 108Z M52 84 L58 84 L58 108 L52 108Z" fill="${g.cyl(legC)}" ${g.ol(legC)}/>
    ${shoes(g)}
    ${!top.long && bottom.body ? bottom.body(g) : ''}
    ${top.body(g)}
    <path d="M36 54 Q29 60 27 76 L33 78 Q34 66 39 60Z" fill="${g.cyl(top.sleeve)}" ${g.ol(top.sleeve)}/><path d="M64 54 Q71 60 73 76 L67 78 Q66 66 61 60Z" fill="${g.cyl(top.sleeve)}" ${g.ol(top.sleeve)}/>
    <circle cx="29.5" cy="79" r="3.1" fill="${g.ball(skin)}" ${g.ol(skin)}/><circle cx="70.5" cy="79" r="3.1" fill="${g.ball(skin)}" ${g.ol(skin)}/>
    <path d="M45 44 L55 44 L55 52 Q50 54 45 52Z" fill="${shade(skin, -0.14)}"/>
    <ellipse cx="50" cy="50.5" rx="7" ry="2" fill="${g.soft('#3a1a10', 0.35)}"/>
    <ellipse cx="32.5" cy="33" rx="2.7" ry="3.7" fill="${g.ball(skin)}" ${g.ol(skin)}/><ellipse cx="67.5" cy="33" rx="2.7" ry="3.7" fill="${g.ball(skin)}" ${g.ol(skin)}/>
    <path d="${HEAD[av.face]}" fill="${g.ball(skin)}" ${g.ol(skin)}/>
    <ellipse cx="50" cy="21" rx="14" ry="5" fill="${g.soft('#3a1a10', 0.28)}"/>
    ${CHEEK[av.cheek](g)}
    ${EYES[av.eyes](ec)}
    <path d="M49.6 36.6 Q50.6 37.6 50 38.4" stroke="${shade(skin, -0.32)}" stroke-width=".8" fill="none" stroke-linecap="round"/>
    ${MOUTH[av.mouth]()}
    ${hair.front}
    ${BROWS[av.brows](shade(hc, -0.35))}
    ${gl ? gl(g) : ''}
    ${hat ? hat(g) : ''}
    ${hand ? hand(g) : ''}`;
  const shadow = full ? `<ellipse cx="50" cy="112.5" rx="21" ry="3.6" fill="${g.soft('#3a1a10', 0.5)}"/>` : '';
  const lift = full ? `<filter id="${g.P}ds" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="1.2" stdDeviation="1" flood-color="#2a1408" flood-opacity=".32"/></filter>` : '';
  return `<svg viewBox="${vx} ${vy} ${vw} ${vh}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>${g.defs.join('')}${lift}</defs>${bgLayer}${shadow}<g${full ? ` filter="url(#${g.P}ds)"` : ''}>${body}</g></svg>`;
}
