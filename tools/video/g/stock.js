// 알쏭달쏭 거래소 게임 방법 영상 (회사·규칙은 예시)
const CO = [
  ['하늘테크', 'tech', '#3d7bff'], ['누리전자', 'elec', '#2fb5c8'], ['다솜해운', 'ship', '#3a6bd1'], ['별빛조선', 'yard', '#5a8acb'],
  ['한결철강', 'steel', '#9aa3ad'], ['마루은행', 'bank', '#d8a93a'], ['온새제과', 'snack', '#e07a3a'],
];
const logo = (i, s = 44) => `<img src="/img/stock/co/${CO[i][1]}.webp" style="width:${s}px;height:${s}px;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,.6)">`;
const tile = (i, price, ch = '', extra = '') => `<div class="sxv-co" style="--cc:${CO[i][2]}"><div class="h">${logo(i, 40)}<b>${CO[i][0]}</b></div><strong>${price}</strong>${ch ? `<span class="${ch[0] === '▲' ? 'up' : 'dn'}">${ch}</span>` : '<span class="eq">−0.0%</span>'}${extra}</div>`;
const tag = (html, x, y, at, cls = 'gold') => ({ h: `<div class="tag ${cls}">${html}</div>`, x, y, at, pop: true, z: 900 });
const box = (n, nx = false) => `<span class="sxv-hid ${nx ? 'nx' : ''}">${'<i></i>'.repeat(n)}</span>`;
const face = (c, e) => `<div class="sxv-face" style="background:${c}">${e}</div>`;
const rr = (i, parts) => `<div class="sxv-rr"><span class="n">${logo(i, 40)}<b>${CO[i][0]}</b></span><span class="t">${parts.map((p) => (typeof p === 'string' ? `<span class="w">${p}</span>` : box(p[0], p[1]))).join(' ')}</span></div>`;
export default {
  meta: { titleD: 5.0, endD: 5.0, name: '알쏭달쏭 거래소', emoji: '📈', sub: '두뇌 게임 · 4~8명', pills: ['숨은 규칙 추리', '총자산 <b>1등</b>이 승리'] },
  scenes: [
    { step: '준비', stepNo: 1, d: 12.0, bg: 'stock', cap: '모두 현금 <i>100,000원</i> · 일곱 회사 주가는 모두 <i>10,000원</i>에서 시작',
      narr: '네 명에서 여덟 명이 함께해요. 모두 현금 십만 원을 들고 시작하고, 일곱 회사의 주가는 모두 만 원에서 출발해요. 회사 이름은 판마다 바뀌어요.',
      items: [
        ...['#e8577a:🦊', '#3d7bff:🐼', '#3ddc84:🐯', '#f2a53a:🐰', '#9b6bff:🐻', '#2fb5c8:🐧'].map((v, k) => { const [c, e] = v.split(':'); return { h: face(c, e), x: 340 + k * 120, y: 105, at: 0.3 + k * 0.2, pop: true }; }),
        tag('4~8명', 1080, 105, 1.6),
        { h: '<div class="panel" style="font-size:30px">💼 현금 <i>100,000원</i></div>', x: 640, y: 200, at: 2.6, pop: true },
        ...CO.map((_, i) => ({ h: tile(i, '10,000'), x: 190 + (i % 4) * 300 + (i >= 4 ? 150 : 0), y: i < 4 ? 330 : 495, at: 3.6 + i * 0.25, pop: true })),
        tag('회사 이름은 판마다 바뀌어요', 640, 600, 9.0, 'dark'),
      ] },
    { step: '숨은 규칙', stepNo: 2, d: 13.7, bg: 'stock', cap: '회사마다 주가가 움직이는 <i>숨은 규칙</i>이 있어요',
      narr: '회사마다 주가가 움직이는 숨은 규칙이 있어요. 많이 사면 오르는 회사, 짝수 라운드에 오르는 회사, 다른 회사를 따라 움직이는 회사도 있어요. 규칙도 판마다 새로 정해져요.',
      items: [
        { h: '<img src="/img/stock/scroll.webp" style="width:170px">', x: 640, y: 200, at: 0.2, pop: true },
        { h: '<div class="sxv-q">?</div>', x: 640, y: 195, at: 1.2, pop: true, pulse: true, z: 60 },
        { h: `<div class="panel sxv-ex">${logo(0, 46)} 많이 살수록 <i>오른다</i> 📈</div>`, x: 640, y: 335, at: 3.8, pop: true },
        { h: `<div class="panel sxv-ex">${logo(6, 46)} <i>짝수</i> 라운드에 오른다</div>`, x: 640, y: 430, at: 6.0, pop: true },
        { h: `<div class="panel sxv-ex">${logo(3, 46)} ${logo(4, 46)} 한결철강이 오르면 <i>따라</i> 오른다</div>`, x: 640, y: 525, at: 8.2, pop: true },
        tag('판마다 새 규칙! ★ 난이도 1~4', 640, 615, 11.0, 'red'),
      ] },
    { step: 'PDA로 주문', stepNo: 3, d: 11.5, bg: 'stock', cap: '오른쪽 아래 내 <i>PDA</i>로 사고팔 수를 정하고 <i>준비 완료!</i> · 한 라운드 최대 <i>2분</i>',
      narr: '오른쪽 아래 내 PDA를 눌러 사고팔 주식 수를 정하고, 준비 완료를 눌러요. 모두 준비하거나 2분이 지나면 지금 주가로 거래가 체결돼요.',
      items: [
        { h: '<img src="/img/stock/pda.webp" style="width:150px">', x: 230, y: 300, at: 0.2, pop: true },
        tag('PDA', 230, 400, 0.8, 'red'),
        { h: `<div class="sxv-pda">${[[0, '+3', 'up'], [4, '0', ''], [5, '−2', 'dn']].map(([i, q, c]) => `<div class="r">${logo(i, 36)}<b>${CO[i][0]}</b><span>10,000</span><em class="${c}">${q}</em><i>−</i><i>+</i></div>`).join('')}</div>`, x: 700, y: 270, at: 1.6, pop: true },
        { h: '<div class="sxv-btn">✅ 주문하고 준비 완료</div>', x: 700, y: 455, at: 4.2, pop: true },
        { h: '<div class="panel" style="font-size:26px">⏱️ 모두 준비 <i>또는</i> 2분 → 체결!</div>', x: 700, y: 560, at: 6.6, pop: true },
      ] },
    { step: '새 주가 발표', stepNo: 4, d: 14.9, bg: 'stock', cap: '규칙대로 <i>새 주가</i> 발표 · 보유총량 · 매수 · 매도 · 자산 순위 공개',
      narr: '거래가 끝나면 규칙에 따라 새 주가가 발표돼요. 전광판에서 회사마다 보유총량과 매수, 매도 수량, 그리고 모두의 자산 순위를 볼 수 있어요. 다른 사람의 현금과 주식은 비밀이에요.',
      items: [
        ...[[0, '10,000', '11,200', '▲12.0%', 9, 5, 0], [4, '10,000', '9,400', '▼6.0%', 3, 1, 2], [5, '10,000', '10,800', '▲8.0%', 6, 4, 1]].flatMap(([i, a, b, ch, h, buy, sell], k) => [
          { h: tile(i, a), x: 230 + k * 300, y: 250, at: 0, out: 1.6 },
          { h: tile(i, b, ch, `<div class="v">보유총량 <b>${h}</b>주<br>매수 <b>${buy}</b> · 매도 <b>${sell}</b></div>`), x: 230 + k * 300, y: 280, at: 1.9 + k * 0.3, pop: true },
        ]),
        { h: '<div class="sxv-rank"><b>🏆 자산 순위</b><div><em>1등</em>🦊 여우<span>11.3만</span></div><div><em>2등</em>🐼 판다<span>10.4만</span></div><div><em>3등</em>🐯 호랑이<span>9.8만</span></div></div>', x: 1110, y: 290, at: 5.0, pop: true },
        tag('🔒 다른 사람의 현금·주식은 비밀', 640, 560, 11.0, 'dark'),
      ] },
    { step: '규칙 두루마리', stepNo: 5, d: 18.6, bg: 'stock', cap: '내 <i>규칙</i>을 누르면 규칙 목록 · 가려진 낱말은 <i>글자 수</i>만큼 네모 칸 · 눌러서 <i>메모</i>',
      narr: '내 규칙 두루마리를 누르면 회사별 규칙이 보여요. 처음에는 낱말 몇 개만 보이고, 나머지는 네모 칸으로 가려져 있어요. 네모 칸 수는 그 낱말의 글자 수예요. 네모 칸을 누르면 추리한 낱말을 메모할 수 있어요. 메모는 나만 볼 수 있어요.',
      items: [
        { h: '<img src="/img/stock/scroll.webp" style="width:130px">', x: 640, y: 150, at: 0.2, pop: true },
        { h: `<div class="sxv-rules">${rr(0, ['하늘테크는', [1], [5], '매수', [3], [5], [3]])}${rr(6, ['온새제과는', [2], '라운드에', [2], [3]])}${rr(4, ['한결철강은', [5], [3], [2], '오르면', [3]])}</div>`, x: 640, y: 380, at: 1.8, pop: true },
        { h: `<div class="panel" style="font-size:26px">${box(3)} = 3글자 낱말</div>`, x: 640, y: 590, at: 8.4, out: 11.8, pop: true },
        { h: `<div class="sxv-memo"><span class="ed">✏️ 2글자 낱말 메모</span><span class="in">짝수<i></i></span><span class="ok">입력</span></div>`, x: 640, y: 590, at: 12.2, pop: true },
        { h: '<div class="sxv-memo-tag">짝수</div>', x: 543, y: 376, at: 14.6, pop: true, z: 950 },
        tag("🔒 메모는 나만 보여요", 1100, 590, 15.8, 'dark'),
      ] },
    { step: '규칙 공개', stepNo: 6, d: 19.0, bg: 'stock', cap: '정해진 라운드마다 <i>모든 회사</i> 규칙이 조금씩 · <i>노란 칸</i> = 다음에 열릴 낱말',
      narr: '15라운드 게임은 4, 8, 12라운드가, 24라운드 게임은 5, 10, 15, 20라운드가 끝날 때마다 모든 회사의 규칙이 조금씩 열려요. 노란 칸은 다음에 열릴 낱말이에요. 마지막 라운드 바로 전 라운드가 끝나면 모든 규칙이 공개돼요.',
      items: [
        { h: '<div class="sxv-tl"><b>15라운드</b><span>4</span><span>8</span><span>12</span><span class="all">14 전부</span></div>', x: 640, y: 120, at: 0.3, pop: true },
        { h: '<div class="sxv-tl"><b>24라운드</b><span>5</span><span>10</span><span>15</span><span>20</span><span class="all">23 전부</span></div>', x: 640, y: 195, at: 3.0, pop: true },
        { h: `<div class="sxv-rules">${rr(0, ['하늘테크는', [1], [5, 1], '매수', [3], [5], [3, 1]])}${rr(6, ['온새제과는', [2, 1], '라운드에', [2], [3]])}</div>`, x: 640, y: 375, at: 5.5, out: 12.0, pop: true },
        { h: `<div class="sxv-rules">${rr(0, ['하늘테크는', [1], '라운드마다', '매수', [3], [5], '오른다'])}${rr(6, ['온새제과는', '짝수', '라운드에', [2], [3]])}</div>`, x: 640, y: 375, at: 12.2, out: 15.2 },
        tag('🔓 열렸어요!', 1060, 280, 12.4, 'green'),
        { h: `<div class="sxv-rules">${rr(0, ['하늘테크는', '매', '라운드마다', '매수', '1주당', '300원씩', '오른다'])}${rr(6, ['온새제과는', '짝수', '라운드에', '8%', '오른다'])}</div>`, x: 640, y: 375, at: 15.4, pop: true },
        tag('마지막 전 라운드 → 모두 공개!', 640, 585, 15.8, 'red'),
      ] },
    { step: '시크릿', stepNo: 7, d: 20.0, bg: 'stock', cap: '<i>시크릿</i>은 한 게임에 한 번 · 다음 라운드부터 <i>2라운드</i> 동안 그 회사 정보가 <i>SECRET</i>',
      narr: '시크릿은 한 게임에 딱 한 번 쓸 수 있어요. 회사 하나를 골라 쓰면, 다음 라운드부터 두 라운드 동안 그 회사의 주가와 매매 현황, 보유총량이 시크릿으로 가려져요. 그동안 순위는 보이지만 모두의 자산 금액은 자물쇠로 가려져요. 누가 썼는지는 아무도 몰라요.',
      items: [
        { h: '<div class="sxv-secbtn"><span>SECRET</span><small>시크릿</small></div>', x: 210, y: 210, at: 0.3, pop: true },
        tag('한 게임에 1번!', 210, 320, 1.4, 'red'),
        { h: tile(1, '10,000', '', '<div class="v">보유총량 <b>12</b>주<br>매수 <b>4</b> · 매도 <b>1</b></div>'), x: 560, y: 230, at: 3.9, out: 6.6, pop: true },
        { h: '<div class="sxv-co sxv-secret" style="--cc:#2fb5c8"><div class="h">' + logo(1, 40) + '<b>누리전자</b><span style="margin-left:auto">🔒</span></div><div class="sstamp">SECRET</div><strong>SECRET</strong><div class="v">보유총량 🔒<br>매수 🔒 · 매도 🔒</div></div>', x: 560, y: 245, at: 6.8, pop: true },
        { h: '<div class="sxv-tl"><b>사용</b><span class="use">5R</span><span class="sec">6R</span><span class="sec">7R</span><span>8R 공개</span></div>', x: 560, y: 430, at: 7.6, pop: true },
        { h: '<div class="sxv-rank"><b>🏆 자산 순위 🔒</b><div><em>1등</em>🦊 여우<span>🔒</span></div><div><em>2등</em>🐼 판다<span>🔒</span></div><div><em>3등</em>🐯 호랑이<span>🔒</span></div></div>', x: 1010, y: 260, at: 12.6, pop: true },
        tag('🤫 누가 썼는지는 아무도 몰라요', 640, 575, 17.2, 'dark'),
      ] },
    { step: '승리', stepNo: 8, d: 11.9, bg: 'stock', cap: '현금 + 주식 = <i>총자산 1등</i> 승리 · 인장은 <i>인원수</i>부터 1개씩 줄어요',
      narr: '마지막 라운드가 끝나면 현금과 주식을 합친 총자산이 가장 많은 사람이 1등! 1등은 인원수만큼 인장을 받고, 순위가 내려갈수록 하나씩 줄어요.',
      items: [
        { h: '<div class="panel" style="font-size:30px">💵 현금 + 📈 주식 = <i>총자산</i></div>', x: 640, y: 140, at: 0.3, pop: true },
        ...[['🦊', '1등', 6, 300, '#f2d27a'], ['🐼', '2등', 5, 480, '#d9dde3'], ['🐯', '3등', 4, 640, '#d08a4e'], ['🐰', '4등', 3, 800, '#8a7a6a']].map(([e, r, n, x, c], k) => ({
          h: `<div class="sxv-pod" style="--pc:${c}"><div class="f">${e}</div><b>${r}</b><span><img src="/img/app/seal-192.png">×${n}</span></div>`, x: 400 + k * 160, y: 370, at: 2.5 + k * 0.5, pop: true })),
        tag('6명이면 1등 인장 6개 → 5 → 4 …', 640, 560, 6.5, 'red'),
      ] },
  ],
};
