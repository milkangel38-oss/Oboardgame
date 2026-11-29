// 오목 게임 방법 영상 (9×9 부분만 크게 보여 줘요)
const CX = 640, CY = 330, SZ = 440, G = 9, STEP = SZ / (G - 1 + 1.2), OFF = STEP * 0.6;
const px = (c, r) => ({ x: CX - SZ / 2 + OFF + c * STEP, y: CY - SZ / 2 + OFF + r * STEP });
const lines = Array.from({ length: G }, (_, k) => `<line x1="${OFF}" y1="${OFF + k * STEP}" x2="${OFF + (G - 1) * STEP}" y2="${OFF + k * STEP}"/><line x1="${OFF + k * STEP}" y1="${OFF}" x2="${OFF + k * STEP}" y2="${OFF + (G - 1) * STEP}"/>`).join('');
const BOARD = { h: `<div class="omv-board"><svg viewBox="0 0 ${SZ} ${SZ}"><g stroke="#5a3a18" stroke-width="1.6">${lines}</g><circle cx="${OFF + 4 * STEP}" cy="${OFF + 4 * STEP}" r="5" fill="#5a3a18"/></svg></div>`, x: CX, y: CY, z: 1 };
const st = (c, r, color, at = 0, cls = '') => ({ h: `<div class="omv-st ${color} ${cls}"></div>`, ...px(c, r), at, pop: true, z: 50 });
const tag = (html, x, y, at, cls = 'gold') => ({ h: `<div class="tag ${cls}">${html}</div>`, x, y, at, pop: true, z: 900 });
export default {
  meta: { titleD: 4.6, endD: 4.7, name: '오목', emoji: '⚫', sub: '미니게임 · 1:1', pills: ['가로·세로·대각선', '<b>5개</b>를 먼저 이으면 승리'] },
  scenes: [
    { step: '준비', stepNo: 1, d: 7.5, bg: 'omok', cap: '15×15 판에서 <i>흑돌</i>과 <i>백돌</i>을 나눠 가져요 · <i>흑이 먼저!</i>',
      narr: '두 사람이 흑돌과 백돌을 나눠 가져요. 흑과 백은 무작위로 정해지고, 흑돌이 먼저 둬요.',
      items: [BOARD, { h: '<div class="omv-st b" style="width:90px;height:90px"></div>', x: 220, y: 300, at: .6, pop: true }, tag('흑 · 먼저', 220, 400, 1),
        { h: '<div class="omv-st w" style="width:90px;height:90px"></div>', x: 1060, y: 300, at: 1.4, pop: true }, tag('백', 1060, 400, 1.8, 'dark')] },
    { step: '번갈아 두기', stepNo: 2, d: 7, bg: 'omok', cap: '번갈아 가며 <i>빈 교차점</i>에 돌을 하나씩 놓아요',
      narr: '번갈아 가며 판의 빈 교차점에 돌을 하나씩 놓아요. 한번 놓은 돌은 움직일 수 없어요.',
      items: [BOARD, st(4, 4, 'b', .4), st(5, 4, 'w', 1.2), st(5, 5, 'b', 2), st(3, 3, 'w', 2.8), st(6, 6, 'b', 3.6), st(4, 5, 'w', 4.4)] },
    { step: '승리', stepNo: 3, d: 6.2, bg: 'omok', cap: '가로 · 세로 · 대각선으로 <i>5개 이상</i> 먼저 이으면 승리!',
      narr: '가로, 세로, 대각선 중 한 줄로 돌 다섯 개를 먼저 이으면 승리예요!',
      items: [BOARD, st(5, 4, 'w', 0), st(3, 3, 'w', 0), st(4, 5, 'w', 0), st(6, 5, 'w', 0),
        ...[2, 3, 4, 5, 6].map((k, i) => st(k, k, 'b', i === 4 ? 1.6 : 0, '')), ...[2, 3, 4, 5, 6].map((k) => ({ ...st(k, k, 'b', 2.4, 'win'), z: 60 })),
        tag('5목 완성! 🎉', 1040, 330, 2.8)] },
    { step: '33 금지', stepNo: 4, d: 10.6, bg: 'omok', cap: '한 수로 <i>열린 3이 두 줄</i> 동시에 생기는 자리는 둘 수 없어요',
      narr: '단, 한 수로 막히지 않은 3이 두 줄 동시에 생기는 자리에는 둘 수 없어요. 이걸 삼삼 금지라고 해요. 흑과 백 모두 똑같아요.',
      items: [BOARD, st(2, 4, 'b', 0), st(3, 4, 'b', 0), st(4, 2, 'b', 0), st(4, 3, 'b', 0),
        { h: '<div class="omv-x">✕</div>', ...px(4, 4), at: 1.4, pop: true, z: 80 },
        ...[[2, 4], [3, 4], [4, 4]].map(([c, r]) => ({ h: '<div class="omv-ring"></div>', ...px(c, r), at: 2.4, z: 70 })),
        ...[[4, 2], [4, 3]].map(([c, r]) => ({ h: '<div class="omv-ring" style="box-shadow:0 0 0 4px #ff4f6e,0 0 16px #ff4f6e"></div>', ...px(c, r), at: 3.2, z: 70 })),
        tag('열린 3 + 열린 3 = 금지', 1040, 330, 3.8, 'red')] },
    { step: '결과', stepNo: 5, d: 9.6, bg: 'omok', cap: '판이 가득 차면 <i>무승부</i> · 언제든 <i>기권</i>할 수 있어요 · 이기면 인장 <i>+1</i>',
      narr: '판이 가득 차면 무승부예요. 언제든 기권할 수도 있어요. 단판 승부로, 이긴 사람은 인장 하나를 받아요.',
      items: [{ h: '<div class="panel" style="font-size:30px">🤝 가득 차면 무승부<br>🏳️ 언제든 기권 가능<br>🏆 승리 = 인장 +1</div>', x: 640, y: 320, at: .3, pop: true }] },
  ],
};
