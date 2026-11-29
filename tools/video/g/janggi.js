// 장기 게임 방법 영상
const CX = 640, CY = 320, BW = 520, BH = 572, PAD = 34, SX = (BW - PAD * 2) / 8, SY = (BH - PAD * 2) / 9;
const px = (c, r) => ({ x: CX - BW / 2 + PAD + c * SX, y: CY - BH / 2 + PAD + r * SY });
const L = [];
for (let r = 0; r < 10; r++) L.push(`<line x1="${PAD}" y1="${PAD + r * SY}" x2="${PAD + 8 * SX}" y2="${PAD + r * SY}"/>`);
for (let c = 0; c < 9; c++) L.push(`<line x1="${PAD + c * SX}" y1="${PAD}" x2="${PAD + c * SX}" y2="${PAD + 9 * SY}"/>`);
const P = (c, r) => `${PAD + c * SX},${PAD + r * SY}`;
[[0, 2], [7, 9]].forEach(([a, b]) => { L.push(`<line x1="${P(3, a).split(',')[0]}" y1="${P(3, a).split(',')[1]}" x2="${P(5, b).split(',')[0]}" y2="${P(5, b).split(',')[1]}"/>`); L.push(`<line x1="${P(5, a).split(',')[0]}" y1="${P(5, a).split(',')[1]}" x2="${P(3, b).split(',')[0]}" y2="${P(3, b).split(',')[1]}"/>`); });
const BOARD = { h: `<div class="jgv-board"><svg viewBox="0 0 ${BW} ${BH}"><g stroke="#5a3a18" stroke-width="2">${L.join('')}</g></svg></div>`, x: CX, y: CY, z: 1 };
const HAN = { c: { K: '楚', R: '車', C: '包', H: '馬', E: '象', A: '士', P: '卒' }, h: { K: '漢', R: '車', C: '包', H: '馬', E: '象', A: '士', P: '兵' } };
const pc = (side, k, c, r, at = 0, extra = {}) => ({ h: `<div class="jgv ${k === 'A' || k === 'P' ? 'sm' : ''}"><span class="jg-p ${side} k${k}"><b>${HAN[side][k]}</b></span></div>`, ...px(c, r), at, pop: at > 0, z: 60, ...extra });
const dot = (c, r, at, red = false) => ({ h: `<div class="jgv-dot ${red ? 'red' : ''}"></div>`, ...px(c, r), at, pop: true, z: 70 });
const tag = (html, x, y, at, cls = 'gold') => ({ h: `<div class="tag ${cls}">${html}</div>`, x, y, at, pop: true, z: 900 });
const mv = (side, k, from, to, t) => ({ ...pc(side, k, ...from), k: [[0, { ...px(...from), s: 1 }], [t, { ...px(...from), s: 1 }], [t + .7, { ...px(...to), s: 1 }]] });
const SETUP = [['R', 0, 9], ['H', 1, 9], ['E', 2, 9], ['A', 3, 9], ['A', 5, 9], ['E', 6, 9], ['H', 7, 9], ['R', 8, 9], ['K', 4, 8], ['C', 1, 7], ['C', 7, 7], ['P', 0, 6], ['P', 2, 6], ['P', 4, 6], ['P', 6, 6], ['P', 8, 6]];
const full = (at0 = 0) => [...SETUP.map(([k, c, r], i) => pc('c', k, c, r, at0 + i * .05)), ...SETUP.map(([k, c, r], i) => pc('h', k, 8 - c, 9 - r, at0 + .4 + i * .05))];
export default {
  meta: { titleD: 5.6, endD: 4.7, name: '장기', emoji: '♟️', sub: '미니게임 · 1:1', pills: ['초와 한의 한판 승부', '상대 궁을 <b>외통</b>으로!'] },
  scenes: [
    { step: '준비', stepNo: 1, d: 8.0, bg: 'janggi', cap: '<i>초(초록)</i>와 <i>한(빨강)</i> · 상·마 배치를 고르고 <i>초가 먼저!</i>',
      narr: '두 사람이 초와 한을 나눠 맡아요. 시작하기 전에 각자 상과 마의 배치를 고르고, 초가 먼저 둬요.',
      items: [BOARD, ...full(.3), tag('초 · 먼저', 1060, 520, 2.2, 'green'), tag('한', 1060, 120, 2.6, 'red')] },
    { step: '궁 · 사', stepNo: 2, d: 7.3, bg: 'janggi', cap: '<i>궁</i>과 <i>사</i>는 궁성 안에서 선을 따라 <i>한 칸</i>씩',
      narr: '궁과 사는 궁성 안에서만, 선을 따라 한 칸씩 움직여요. 궁성의 대각선도 쓸 수 있어요.',
      items: [BOARD, pc('c', 'K', 4, 8, .2), ...[[3, 8], [5, 8], [4, 7], [4, 9], [3, 7], [5, 7], [3, 9], [5, 9]].map(([c, r], i) => dot(c, r, 1 + i * .12)), tag('궁성 안에서만!', 1060, 470, 2.6)] },
    { step: '차 · 포', stepNo: 3, d: 9.4, bg: 'janggi', cap: '<i>차</i>는 직선으로 원하는 만큼 · <i>포</i>는 말 하나를 <i>넘어서</i> 움직여요',
      narr: '차는 직선으로 원하는 만큼 갈 수 있어요. 포는 반드시 말 하나를 넘어서 움직이고, 포끼리는 넘거나 잡을 수 없어요.',
      items: [BOARD, pc('c', 'R', 0, 5, .2), ...[[0, 4], [0, 3], [0, 2], [1, 5], [2, 5], [3, 5], [0, 6], [0, 7]].map(([c, r], i) => dot(c, r, .8 + i * .08)),
        pc('c', 'C', 6, 7, 2.6), pc('h', 'P', 6, 5, 2.8), dot(6, 4, 3.6), dot(6, 3, 3.75), dot(6, 2, 3.9), tag('말 하나를 넘어서!', 1060, 300, 4.4)] },
    { step: '마 · 상', stepNo: 4, d: 10.1, bg: 'janggi', cap: '<i>마</i>: 한 칸 직선 + 한 칸 대각선 · <i>상</i>: 한 칸 직선 + 두 칸 대각선',
      narr: '마는 한 칸 직선으로 간 다음 한 칸 대각선으로, 상은 한 칸 직선으로 간 다음 두 칸 대각선으로 움직여요. 가는 길이 막히면 못 가요.',
      items: [BOARD, pc('c', 'H', 2, 5, .2), ...[[1, 3], [3, 3], [4, 4], [4, 6], [1, 7], [3, 7], [0, 4], [0, 6]].map(([c, r], i) => dot(c, r, .8 + i * .1)),
        pc('c', 'E', 6, 6, 2.6), ...[[4, 3], [8, 3], [3, 4], [3, 8], [4, 9], [8, 9]].map(([c, r], i) => dot(c, r, 3.2 + i * .1)), tag('가는 길이 막히면 못 가요', 1060, 300, 4.4, 'dark')] },
    { step: '졸 · 병', stepNo: 5, d: 6.2, bg: 'janggi', cap: '<i>졸·병</i>은 앞이나 옆으로 <i>한 칸</i> · 뒤로는 못 가요',
      narr: '졸과 병은 앞이나 옆으로 한 칸씩 움직여요. 뒤로는 갈 수 없어요.',
      items: [BOARD, pc('c', 'P', 4, 5, .2), dot(4, 4, .9), dot(3, 5, 1.1), dot(5, 5, 1.3), { h: '<div class="omv-x" style="font-size:34px">✕</div>', ...px(4, 6), at: 2, pop: true, z: 80 }] },
    { step: '장군 · 외통', stepNo: 6, d: 13.0, bg: 'janggi', cap: '상대 궁을 공격하면 <i>장군!</i> · 피할 수 없으면 <i>외통</i>으로 승리',
      narr: '상대 궁을 공격하면 장군이에요. 장군을 받으면 반드시 피해야 하고, 피할 수 없으면 외통으로 지게 돼요. 둘 곳이 마땅치 않으면 한수쉼으로 차례를 넘길 수도 있어요.',
      items: [BOARD, pc('h', 'K', 4, 1, 0), pc('h', 'A', 3, 0, 0), pc('h', 'A', 5, 0, 0), mv('c', 'R', [4, 6], [4, 2], 1), tag('장군!', 1060, 200, 1.9, 'red'), tag('못 피하면 외통 → 승리!', 1060, 300, 3.6)] },
    { step: '승부', stepNo: 7, d: 8.2, bg: 'janggi', cap: '200수가 지나면 <i>기물 점수</i>로 승부 · 이기면 인장 <i>+1</i>',
      narr: '이백 수가 지나면 남은 기물 점수로 승부를 가려요. 단판 승부로, 이긴 사람은 인장 하나를 받아요.',
      items: [{ h: '<div class="panel" style="font-size:26px;text-align:left">차 13 · 포 7 · 마 5<br>상 3 · 사 3 · 졸 2<br><small>한은 덤 1.5점</small></div>', x: 640, y: 300, at: .3, pop: true }, tag('🏆 승리 = 인장 +1', 640, 470, 1.6)] },
  ],
};
