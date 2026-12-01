// 히든 워드 게임 방법 영상 (단어·점수는 예시)
const ENV = ['#e8453c', '#f28c28', '#f2c230', '#3daa5c', '#3b7be0', '#34459e', '#8a4fd1', '#e86aa6'];
const ENVN = ['빨강', '주황', '노랑', '초록', '파랑', '남색', '보라', '분홍'];
const env = (c, w = 110) => `<svg viewBox="0 0 64 46" style="width:${w}px;filter:drop-shadow(0 6px 8px rgba(0,0,0,.5))"><rect x="2" y="2" width="60" height="42" rx="5" fill="${c}" stroke="rgba(0,0,0,.35)" stroke-width="2"/><path d="M3 5l29 22L61 5" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="2.5"/></svg>`;
const face = (c, e, s = 84) => `<div class="hwv-face" style="background:${c};width:${s}px;height:${s}px;font-size:${s * 0.55}px">${e}</div>`;
const FACES = [['#e8577a', '🦊'], ['#3d7bff', '🐼'], ['#3ddc84', '🐯'], ['#f2a53a', '🐰'], ['#9b6bff', '🐻'], ['#2fb5c8', '🐧']];
const tag = (html, x, y, at, cls = 'gold') => ({ h: `<div class="tag ${cls}">${html}</div>`, x, y, at, pop: true, z: 900 });
const chip = (w, s, cls = '') => `<span class="hwv-chip ${s >= 95 ? 'top' : s >= 80 ? 'hot' : s >= 50 ? 'warm' : 'cold'} ${cls}"><b>${w}</b><em>${s.toFixed(1)}</em></span>`;
const card = (w, on = false) => `<div class="hwv-card ${on ? 'on' : ''}">${w}</div>`;
const board = (cols) => `<div class="hwv-board"><div></div>${[1, 2, 3].map((n) => `<div class="hd ${cols.cur === n ? 'cur' : ''}">${n}차 힌트</div>`).join('')}<div class="lab hi">99.9~95.0</div>${[1, 2, 3].map((n) => `<div class="cell hi">${(cols.hi?.[n] || []).join('')}</div>`).join('')}<div class="lab">94.9~0.0</div>${[1, 2, 3].map((n) => `<div class="cell">${(cols.lo?.[n] || []).join('')}</div>`).join('')}</div>`;
const person = (i, extra = '') => `<div class="hwv-pp">${face(FACES[i][0], FACES[i][1], 70)}${extra}</div>`;
export default {
  meta: { titleD: 5.3, endD: 6.6, name: '히든 워드', emoji: '🔍', sub: '두뇌 게임 · 2~8명', pills: ['AI 유사도 추리', '승점 <b>1등</b>이 승리'] },
  scenes: [
    { step: '봉투 고르기', stepNo: 1, d: 13.8, bg: 'hiddenword', cap: '색깔 봉투 <i>8개</i> · 선플레이어부터 <i>차례로</i> 하나씩',
      narr: '두 명에서 여덟 명이 함께해요. 게임이 시작되면 색깔 봉투 여덟 개가 나와요. 선플레이어부터 차례로 봉투를 하나씩 골라요. 다른 사람이 고른 봉투는 고를 수 없어요.',
      items: [
        ...FACES.map(([c, e], k) => ({ h: face(c, e, 70), x: 340 + k * 120, y: 90, at: 0.3 + k * 0.15, pop: true })),
        tag('2~8명', 1080, 90, 1.4),
        ...ENV.map((c, i) => ({ h: `<div class="hwv-env">${env(c)}<small>${ENVN[i]}</small></div>`, x: 250 + (i % 4) * 260, y: i < 4 ? 250 : 420, at: 2.7 + i * 0.15, pop: true })),
        { h: '<div class="hwv-order"><b>1.</b> 🦊 → <b>2.</b> 🐼 → <b>3.</b> 🐯 → …</div>', x: 640, y: 545, at: 6.3, pop: true },
        { h: '<div class="hwv-taken">🦊</div>', x: 290, y: 215, at: 7.4, pop: true, z: 950 },
        { h: '<div class="hwv-x">✕</div>', x: 250, y: 245, at: 10.0, pop: true, z: 960 },
        tag('남이 고른 봉투는 못 골라요', 1040, 545, 10.2, 'red'),
      ] },
    { step: '제시어 고르기', stepNo: 2, d: 9.6, bg: 'hiddenword', cap: '봉투 속 단어 <i>5개</i> 중 하나가 이번 라운드 <i>제시어</i>',
      narr: '봉투에는 단어 다섯 개가 들어 있어요. 그중 하나를 이번 라운드의 제시어로 골라요. 제시어는 나만 알 수 있어요.',
      items: [
        { h: env(ENV[0], 150), x: 640, y: 160, at: 0.2, pop: true },
        ...['우산', '기차', '눈사람', '라면', '등대'].map((w, k) => ({ h: card(w), x: 240 + k * 200, y: 340, at: 0.8 + k * 0.2, pop: true })),
        { h: card('눈사람', true), x: 640, y: 340, at: 3.3, pop: true, z: 40 },
        tag('이번 라운드 제시어!', 640, 450, 3.6, 'red'),
        tag('🔒 제시어는 나만 알아요', 640, 560, 6.6, 'dark'),
      ] },
    { step: '힌트와 유사도', stepNo: 3, d: 14.2, bg: 'hiddenword', cap: '출제자는 한 차에 힌트 <i>최대 10개</i> · AI가 <i>유사도</i>를 매겨 모두에게 공개',
      narr: '라운드마다 모두 한 번씩 출제자가 돼요. 출제자는 한 차에 힌트를 최대 열 개까지 내요. 힌트를 내면 AI가 제시어와 얼마나 가까운지 유사도를 매겨서 모두에게 보여줘요.',
      items: [
        { h: `<div class="hwv-setter">${face('#e8577a', '🦊', 64)}<span>출제자 <b>여우</b></span><span class="rd">ROUND 1</span></div>`, x: 640, y: 80, at: 0.3, pop: true },
        { h: board({ cur: 1 }), x: 640, y: 330, at: 3.3, out: 7.0, pop: true },
        tag('한 차에 힌트 최대 10개', 1040, 80, 3.8),
        { h: board({ cur: 1, lo: { 1: [chip('겨울', 72.4)] } }), x: 640, y: 330, at: 7.2, out: 8.4 },
        { h: board({ cur: 1, lo: { 1: [chip('겨울', 72.4), chip('장갑', 41.8)] } }), x: 640, y: 330, at: 8.4, out: 9.6 },
        { h: board({ cur: 1, lo: { 1: [chip('겨울', 72.4), chip('장갑', 41.8), chip('당근', 63.5)] } }), x: 640, y: 330, at: 9.6 },
        { h: `<div class="hwv-pop">💡 새 힌트<b>당근</b><em>63.5</em></div>`, x: 640, y: 330, at: 9.7, out: 11.6, pop: true, z: 950 },
      ] },
    { step: 'AI 채점', stepNo: 4, d: 10.5, bg: 'hiddenword', cap: 'AI는 <i>세 가지</i>를 종합해 0.0~100.0으로 매겨요',
      narr: 'AI는 단어의 뜻이 얼마나 겹치는지, 같은 문장에 얼마나 자주 함께 나오는지, 서로 어떤 관계인지를 종합해서 유사도를 매겨요.',
      items: [
        { h: '<div class="hwv-ai">🤖</div>', x: 640, y: 120, at: 0.2, pop: true, pulse: true },
        { h: '<div class="hwv-crit"><b>① 의미적 거리</b><span>뜻·개념이 얼마나 겹치나</span></div>', x: 270, y: 330, at: 1.0, pop: true },
        { h: '<div class="hwv-crit"><b>② 문맥적 공생</b><span>같은 문장에 함께 나오나</span></div>', x: 640, y: 330, at: 3.6, pop: true },
        { h: '<div class="hwv-crit"><b>③ 관계적 구조</b><span>동의어·상위어·부분 등</span></div>', x: 1010, y: 330, at: 6.2, pop: true },
        { h: `<div class="panel" style="font-size:30px">눈사람 ↔ 겨울 = <i>72.4</i></div>`, x: 640, y: 520, at: 8.0, pop: true },
      ] },
    { step: '95점 규칙', stepNo: 5, d: 11.5, bg: 'hiddenword', cap: '<i>95.0 이상</i>이 나오면 힌트 끝 · 없으면 AI가 <i>가장 가까운 단어</i> 공개',
      narr: '유사도 95점 이상인 힌트가 나오면 힌트는 바로 끝나요. 95점 이상 없이 끝나면 AI가 제시어와 가장 가까운 단어 하나를 공개해요.',
      items: [
        { h: board({ cur: 1, lo: { 1: [chip('겨울', 72.4), chip('장갑', 41.8), chip('당근', 63.5)] } }), x: 640, y: 320, at: 0, out: 1.4 },
        { h: board({ cur: 1, hi: { 1: [chip('눈덩이', 96.2)] }, lo: { 1: [chip('겨울', 72.4), chip('장갑', 41.8), chip('당근', 63.5)] } }), x: 640, y: 320, at: 1.5, out: 5.2 },
        tag('🎯 95 이상 → 힌트 끝!', 640, 105, 1.8, 'red'),
        { h: board({ cur: 1, hi: { 1: [chip('설인', 97.0, 'ai')] }, lo: { 1: [chip('겨울', 72.4), chip('장갑', 41.8), chip('당근', 63.5)] } }), x: 640, y: 320, at: 5.4 },
        tag('🤖 95 이상 없으면 AI가 공개', 1030, 560, 5.8, 'dark'),
      ] },
    { step: '정답', stepNo: 6, d: 8.8, bg: 'hiddenword', cap: '출제자 빼고 모두 <i>정답 창</i>에 답 하나 · 맞히면 <i>+1점</i>',
      narr: '이제 출제자를 뺀 모두가 정답 창에 답을 하나씩 적어요. 맞힌 사람은 1점을 얻고, 그 출제자의 차례가 끝나요.',
      items: [
        { h: '<div class="hwv-ans">🎯 정답 입력<span>눈사람|</span></div>', x: 640, y: 140, at: 0.4, out: 3.6, pop: true },
        ...[[1, '눈사람', 1], [2, '스키', 0], [3, '썰매', 0]].map(([i, w, ok], k) => ({ h: person(i, `<span class="hwv-big ${ok ? 'ok' : 'no'}">${w} ${ok ? '⭕' : '❌'}</span>`), x: 400 + k * 240, y: 330, at: 2.4 + k * 0.2, pop: true })),
        tag('⭕ 정답! +1점', 400, 470, 4.2, 'green'),
        tag('출제자 차례 끝', 640, 580, 6.3, 'dark'),
      ] },
    { step: '출제자 점수', stepNo: 7, d: 13.5, bg: 'hiddenword', cap: '아무도 못 맞히면 출제자 <i>1차 1점 · 2차 2점 · 3차 3점</i> → 다음 차',
      narr: '아무도 못 맞히면 출제자가 점수를 얻어요. 1차는 1점, 2차는 2점, 3차는 3점이에요. 그리고 다음 차 힌트로 넘어가요. 힌트는 3차까지예요.',
      items: [
        { h: '<div class="hwv-wrong">❌ 오답!</div>', x: 640, y: 110, at: 0.4, pop: true },
        { h: `<div class="hwv-setter">${face('#e8577a', '🦊', 64)}<span>출제자 점수</span></div>`, x: 640, y: 230, at: 1.2, pop: true },
        ...[[1, 1], [2, 2], [3, 3]].map(([n, p], k) => ({ h: `<div class="hwv-stage"><b>${n}차</b><span>+${p}점</span></div>`, x: 400 + k * 240, y: 380, at: 3.7 + k * 1.0, pop: true })),
        tag('다음 차 힌트로 →', 640, 500, 7.9, 'gold'),
        tag('힌트는 3차까지!', 640, 590, 10.7, 'red'),
      ] },
    { step: '2라운드·승리', stepNo: 8, d: 10.3, bg: 'hiddenword', cap: '2라운드는 남은 <i>4개</i> 중 제시어 · 모든 점수 <i>2배</i> · 승점 1등이 승리',
      narr: '2라운드는 남은 네 단어 중에서 제시어를 고르고, 모든 점수가 두 배예요. 두 라운드가 끝났을 때 승점이 가장 높은 사람이 1등!',
      items: [
        ...['우산', '기차', '라면', '등대'].map((w, k) => ({ h: card(w), x: 340 + k * 200, y: 150, at: 0.3 + k * 0.15, pop: true })),
        tag('점수 ×2', 1100, 150, 2.8, 'red'),
        ...[['🦊', '1등', 18, '#f2d27a'], ['🐼', '2등', 14, '#d9dde3'], ['🐯', '3등', 9, '#d08a4e']].map(([e, r, p, c], k) => ({ h: `<div class="hwv-pod" style="--pc:${c}"><div class="f">${e}</div><b>${r}</b><span>${p}점</span></div>`, x: 480 + k * 160, y: 410, at: 5.9 + k * 0.3, pop: true })),
      ] },
  ],
};
