// 알쏭달쏭 거래소 (4~8명) — 데블스 플랜 시즌3 '미스터리 거래소' 모티브, 회사·규칙·그림은 모두 새로 만든 것
// 화면: 위 = 메인 전광판(회사 7곳 주가·그래프·거래 현황 + 자산 순위), 아래 = 참가자 줄(각자 PDA·규칙)
// 내 PDA를 누르면 사고팔기 창, 내 규칙(두루마리)을 누르면 가려진 규칙 목록 창이 떠요. 남의 PDA·규칙은 눌리지 않아요.
import { morph } from './morph.js';
import { dealing } from './server-deal.js';
import { faceHtml } from './face.js';
import { bigFlash } from './turn-alert.js';
import { sfxClick, sfxCoins, sfxFlip } from '../sound.js';
import { START_CASH, START_PRICE, ROUND_MS, ROUND_CHOICES, MIN_P, MAX_P, rewardsFor, revealRounds, allRevealRound, won, totalOf, finalResult } from './stock-core.js';
export { rewardsFor } from './stock-core.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (a, b) => (b ? ((a - b) / b) * 100 : 0);
const sign = (v) => (v > 0 ? 'up' : v < 0 ? 'dn' : 'eq');
const arrow = (v) => (v > 0 ? '▲' : v < 0 ? '▼' : '−');
const short = (n) => (Math.abs(n) >= 10000 ? `${(n / 10000).toFixed(1)}만` : Math.round(n).toLocaleString('ko-KR'));

const logo = (co, sz = 26) => `<span class="ax-logo" style="--cc:${co.color};width:${sz}px;height:${sz}px;font-size:${sz * 0.56}px">${co.emoji}</span>`;
// PDA · 두루마리 아이콘 (그림을 받으면 이미지로 바꿔요)
const PDA_SVG = '<svg viewBox="0 0 40 52" aria-hidden="true"><rect x="5" y="2" width="30" height="48" rx="6" fill="#1d2430" stroke="#c9a24a" stroke-width="2.4"/><rect x="9" y="7" width="22" height="26" rx="2" fill="#3ddcb0"/><path d="M11 27l5-6 4 3 5-8 4 5" fill="none" stroke="#0b3b2e" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="14" cy="41" r="3" fill="#c9a24a"/><circle cx="26" cy="41" r="3" fill="#c9a24a"/></svg>';
const SCROLL_SVG = '<svg viewBox="0 0 44 52" aria-hidden="true"><rect x="9" y="6" width="26" height="40" fill="#f1dfb0" stroke="#8a6a32" stroke-width="2"/><rect x="5" y="2" width="34" height="8" rx="4" fill="#b98a3c" stroke="#6a4a18" stroke-width="2"/><rect x="5" y="42" width="34" height="8" rx="4" fill="#b98a3c" stroke="#6a4a18" stroke-width="2"/><path d="M14 17h16M14 23h16M14 29h12M14 35h14" stroke="#8a6a32" stroke-width="2" stroke-linecap="round"/></svg>';

function view(pub, sec, me) {
  const s = { ...pub };
  s.cash = { ...(pub.cash || {}) }; s.hold = { ...(pub.hold || {}) };
  const fresh = sec && (sec.round === pub.round || pub.phase === 'done');
  if (sec) { s.cash[me] = sec.cash; s.hold[me] = sec.hold; }
  if (s.cash[me] == null) s.cash[me] = START_CASH;
  if (!s.hold[me]) s.hold[me] = Array(s.cos.length).fill(0);
  s.myOrder = fresh ? sec.order : null;
  return s;
}

function spark(h, color) {
  const w = 120, hh = 34, pts = h;
  if (pts.length < 2) return `<svg class="ax-spark" viewBox="0 0 ${w} ${hh}" preserveAspectRatio="none"><line x1="0" y1="${hh / 2}" x2="${w}" y2="${hh / 2}" stroke="${color}" stroke-opacity=".55" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/></svg>`;
  const lo = Math.min(...pts), hi = Math.max(...pts), span = hi - lo || 1;
  const xy = pts.map((v, i) => `${((i / (pts.length - 1)) * w).toFixed(1)},${(hh - 3 - ((v - lo) / span) * (hh - 6)).toFixed(1)}`);
  return `<svg class="ax-spark" viewBox="0 0 ${w} ${hh}" preserveAspectRatio="none"><polygon points="0,${hh} ${xy.join(' ')} ${w},${hh}" fill="${color}" fill-opacity=".14"/><polyline points="${xy.join(' ')}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
}

const ui = { key: '', draft: [], pda: false, rules: false, timer: 0, tickTimer: 0, flashed: '' };

function draw(el, ctx) {
  const { state: s, me, players, sendMove, finished } = ctx;
  const cos = s.cos, N = cos.length;
  const nm = (u) => esc(players[u]?.name || '?');
  const key = `${ctx.room?.code}:${ctx.room?.matchId}:${s.round}`;
  if (ui.key !== key) { ui.key = key; ui.draft = s.myOrder ? [...s.myOrder] : Array(N).fill(0); }
  const ready = !!s.ready?.[me];
  const done = s.phase === 'done';
  const draft = ready && s.myOrder ? s.myOrder : ui.draft;
  const cost = draft.reduce((a, q, c) => a + q * s.prices[c], 0);
  const cashAfter = s.cash[me] - cost;
  const myTotal = totalOf(s, me);
  const readyN = s.order.filter((u) => s.ready?.[u]).length;
  const rank = [...s.order].sort((a, b) => (s.assets[b] || 0) - (s.assets[a] || 0));
  const priceRank = [...cos.keys()].sort((a, b) => s.prices[b] - s.prices[a]);
  const nextRound = revealRounds(s.rounds).find((r) => r >= s.round) ?? allRevealRound(s.rounds);
  const allOpen = s.ruleView.every((wds) => wds.every((w) => typeof w === 'string'));

  // ── 메인 전광판 ──
  const coBox = (c) => {
    const co = cos[c], h = s.hist[c], p = s.prices[c], prev = h.length > 1 ? h[h.length - 2] : p, ch = pct(p, prev);
    const L = s.last;
    return `<div class="ax-co" style="--cc:${co.color}">
      <div class="ax-co-h">${logo(co, 20)}<b>${esc(co.name)}</b><i class="ax-prk">${priceRank.indexOf(c) + 1}위</i></div>
      ${spark(h, co.color)}
      <div class="ax-co-p"><strong>${p.toLocaleString('ko-KR')}</strong><span class="${sign(ch)}">${arrow(ch)}${Math.abs(ch).toFixed(1)}%</span></div>
      <div class="ax-co-v">${L ? `보유총량 <b>${L.held[c]}</b>주<br>매수 <b>${L.buy[c]}</b> · 매도 <b>${L.sell[c]}</b>` : '보유총량 0주<br>거래 기록 없음'}</div>
    </div>`;
  };
  const main = `<div class="ax-main">
    <div class="ax-title">
      <img src="/img/seal-64.webp" alt="" class="ax-seal">
      <b>알쏭달쏭 거래소</b>
      <span class="ax-round">${done ? '장 마감' : `ROUND <em>${s.round}</em><small>/${s.rounds}</small>`}</span>
      ${done ? '' : `<span class="ax-timer"><i></i><b data-time></b></span><span class="ax-readyn">준비 ${readyN}/${s.order.length}</span>`}
    </div>
    ${cos.map((_, c) => coBox(c)).join('')}
    <div class="ax-rank">
      <div class="ax-rank-t">${done ? '🏁 최종 순위' : '🏆 자산 순위'}</div>
      ${rank.map((u, i) => `<div class="ax-rk ${u === me ? 'me' : ''}"><em>${i + 1}등</em><b>${nm(u)}</b><strong>${short(s.assets[u] || 0)}</strong></div>`).join('')}
    </div>
  </div>`;

  // ── 참가자 줄: 얼굴 + PDA + 규칙 (내 것만 눌러져요) ──
  const usersRow = `<div class="ax-users">${s.order.map((u) => {
    const mine = u === me;
    return `<div class="ax-user ${mine ? 'me' : ''} ${s.ready?.[u] ? 'rdy' : ''}">
      <div class="ax-face">${faceHtml({ ...players[u], uid: u })}${s.ready?.[u] && !done ? '<i class="ax-ok">✓</i>' : ''}</div>
      <span class="ax-uname">${nm(u)}</span>
      <div class="ax-tools">
        ${mine ? `<button class="ax-tool pda" data-open="pda" aria-label="PDA 열기">${PDA_SVG}<small>PDA</small></button><button class="ax-tool scroll" data-open="rules" aria-label="규칙 열기">${SCROLL_SVG}<small>규칙</small></button>`
          : `<span class="ax-tool pda off" aria-hidden="true">${PDA_SVG}<small>PDA</small></span><span class="ax-tool scroll off" aria-hidden="true">${SCROLL_SVG}<small>규칙</small></span>`}
      </div>
    </div>`;
  }).join('')}</div>`;

  // ── PDA 창: 사고팔기 + 내 지갑 ──
  const pdaRow = (c) => {
    const co = cos[c], p = s.prices[c], h = s.hist[c], ch = pct(p, h.length > 1 ? h[h.length - 2] : p);
    const q = draft[c], mine = s.hold[me][c];
    const maxBuy = Math.max(0, Math.floor((cashAfter + Math.max(q, 0) * p) / p));
    return `<div class="ax-pr">
      <span class="ax-pr-n">${logo(co, 22)}<b>${esc(co.name)}</b></span>
      <span class="ax-pr-p">${p.toLocaleString('ko-KR')}<i class="${sign(ch)}">${arrow(ch)}${Math.abs(ch).toFixed(1)}%</i></span>
      <span class="ax-pr-h">보유 <b>${mine}</b></span>
      ${done ? '' : `<span class="ax-step ${q > 0 ? 'buy' : q < 0 ? 'sell' : ''}">
        <button data-q="${c}" data-d="-1" ${ready || q <= -mine ? 'disabled' : ''} aria-label="1주 덜">−</button><em>${q > 0 ? `+${q}` : q}</em><button data-q="${c}" data-d="1" ${ready || q >= maxBuy ? 'disabled' : ''} aria-label="1주 더">+</button>
      </span>
      <span class="ax-quick"><button data-q="${c}" data-set="${-mine}" ${ready || !mine ? 'disabled' : ''}>전부 팔기</button><button data-q="${c}" data-set="${maxBuy}" ${ready || maxBuy <= q ? 'disabled' : ''}>최대</button></span>`}
    </div>`;
  };
  const pda = ui.pda ? `<div class="ax-pop" data-close>
    <div class="ax-win pda-win" role="dialog" aria-label="PDA">
      <div class="ax-win-h">📟 PDA · ${done ? '장 마감' : `${s.round}라운드 주문`}<button class="ax-x" data-close aria-label="닫기">✕</button></div>
      <div class="ax-pda">
        <div class="ax-plist">${cos.map((_, c) => pdaRow(c)).join('')}</div>
        <div class="ax-wallet">
          <div class="ax-wl-t">💼 내 지갑</div>
          <div class="ax-wl"><span>현금</span><b>${won(s.cash[me])}</b></div>
          <div class="ax-wl"><span>주식</span><b>${won(myTotal - s.cash[me])}</b></div>
          <div class="ax-wl tot"><span>총자산</span><b>${won(myTotal)}</b></div>
          ${done ? '' : `<div class="ax-wl ${cashAfter < 0 ? 'bad' : ''}"><span>주문 후 현금</span><b>${won(cashAfter)}</b></div>
          ${ready ? '<button class="btn block ax-ready on" data-unready>✅ 준비 완료 · 고치기</button>' : `<button class="btn primary block ax-ready" data-ready ${cashAfter < 0 ? 'disabled' : ''}>${draft.some((v) => v) ? '주문하고 준비 완료' : '이번 라운드 쉬기'}</button>`}
          ${draft.some((v) => v) && !ready ? '<button class="btn sm block" data-clear>주문 비우기</button>' : ''}`}
        </div>
      </div>
    </div></div>` : '';

  // ── 규칙 창: 가린 낱말은 글자 수만큼 네모칸 ──
  const ruleRow = (c) => {
    const wds = s.ruleView[c], open = wds.every((w) => typeof w === 'string');
    const isNext = !done && !open && s.nextReveal === c;
    const lv = s.ruleLv?.[c] || 1;
    return `<div class="ax-rr ${open ? 'open' : ''} ${isNext ? 'next' : ''}" style="--cc:${cos[c].color}">
      <span class="ax-rr-n">${logo(cos[c], 22)}<b>${esc(cos[c].name)}</b><i class="ax-lv">${'★'.repeat(lv)}${'☆'.repeat(4 - lv)}</i></span>
      <span class="ax-rr-t">${wds.map((w) => (typeof w === 'string' ? `<span class="w">${esc(w)}</span>` : `<span class="hid">${'<i></i>'.repeat(w)}</span>`)).join(' ')}</span>
      ${isNext ? `<span class="ax-next">🔜 ${nextRound}라운드 후 공개</span>` : ''}
    </div>`;
  };
  const rulesWin = ui.rules ? `<div class="ax-pop" data-close>
    <div class="ax-win rules-win" role="dialog" aria-label="규칙">
      <div class="ax-win-h">📜 회사별 주가 규칙 <small>${allOpen ? '모두 공개됐어요' : `${revealRounds(s.rounds).join('·')}라운드 후 하나씩 · ${allRevealRound(s.rounds)}라운드 후 전부 공개`}</small><button class="ax-x" data-close aria-label="닫기">✕</button></div>
      <div class="ax-rlist">${cos.map((_, c) => ruleRow(c)).join('')}</div>
      <div class="ax-rnote">★ 난이도(섞인 요소 수) · 네모칸 = 아직 가려진 낱말(글자 수만큼) · 🔜 = 다음에 공개될 규칙</div>
    </div></div>` : '';

  morph(el, `<div class="ax ${done ? 'done' : ''}">${main}${usersRow}${pda}${rulesWin}</div>`);
  document.documentElement.classList.toggle('ax-modal', !!(ui.pda || ui.rules)); // 창이 열리면 위쪽 버튼들을 잠깐 숨겨요

  el.onclick = (e) => {
    const b = e.target.closest('button, .ax-pop');
    if (!b || b.disabled) return;
    if (b.classList.contains('ax-pop')) { if (e.target !== b) return; ui.pda = false; ui.rules = false; sfxClick(); draw(el, ctx); return; } // 창 바깥을 누르면 닫기
    sfxClick();
    if (b.matches('[data-close]')) { ui.pda = false; ui.rules = false; draw(el, ctx); return; }
    if (b.dataset.open) { ui.pda = b.dataset.open === 'pda'; ui.rules = b.dataset.open === 'rules'; draw(el, ctx); return; }
    if (b.dataset.q != null) {
      const c = Number(b.dataset.q), mine = s.hold[me][c];
      let v = b.dataset.set != null ? Number(b.dataset.set) : ui.draft[c] + Number(b.dataset.d);
      v = Math.max(-mine, v);
      const others = ui.draft.reduce((a, q, k) => a + (k === c ? 0 : q * s.prices[k]), 0);
      const maxBuy = Math.floor((s.cash[me] - others) / s.prices[c]);
      ui.draft[c] = Math.min(v, Math.max(maxBuy, Math.min(0, v)));
      draw(el, ctx); return;
    }
    if (b.matches('[data-ready]')) { if (ui.draft.some((v) => v)) sfxCoins(4, 0.05); ui.pda = false; sendMove({ type: 'ready', orders: ui.draft }); return; }
    if (b.matches('[data-unready]')) { ui.draft = [...(s.myOrder || ui.draft)]; sendMove({ type: 'unready' }); return; }
    if (b.matches('[data-clear]')) { ui.draft = Array(N).fill(0); draw(el, ctx); }
  };

  // 남은 시간 + 시간이 다 되면 서버에 알리기
  clearInterval(ui.timer); clearTimeout(ui.tickTimer);
  if (!done && !finished) {
    const paint = () => {
      const left = Math.max(0, s.deadline - Date.now()), sec = Math.ceil(left / 1000);
      const $t = el.querySelector('[data-time]'), $bar = el.querySelector('.ax-timer i');
      if ($t) $t.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
      if ($bar) { $bar.style.width = `${(left / ROUND_MS) * 100}%`; $bar.parentElement.classList.toggle('urgent', left < 15000); }
    };
    paint();
    ui.timer = setInterval(paint, 1000);
    ui.tickTimer = setTimeout(() => sendMove({ type: 'tick' }, { silent: true }), Math.max(0, s.deadline - Date.now()) + 400 + Math.random() * 600);
  }
  // 새 라운드 · 규칙 공개 알림
  const fk = `${key}:${(s.log || []).length}`;
  if (ui.flashed && ui.flashed !== fk && s.round > 1) {
    const last = s.log?.[s.log.length - 1];
    sfxFlip();
    if (last && last.r === (done ? s.rounds : s.round - 1)) bigFlash(`🔓 규칙 공개!<small>${last.c != null ? esc(cos[last.c].name) : '모든 규칙'}</small>`, 2200, 'sx-note');
    else if (!done) bigFlash(`📈 ${s.round}라운드<small>새 주가가 발표됐어요</small>`, 1400, 'sx-note');
  }
  ui.flashed = fk;
}

const RULES_TEXT = [
  `회사 7곳의 주가는 모두 ${won(START_PRICE)}에서 시작하고, 모두 현금 ${won(START_CASH)}을 가지고 시작해요. 회사 이름은 판마다 바뀌어요.`,
  '회사마다 <b>숨은 주가 규칙</b>이 있어요. 판마다 새로 정해지니 주가의 움직임을 보고 추리하세요! (난이도 ★1~4)',
  '화면 아래 내 <b>PDA</b>를 눌러 사고팔 주식 수를 정하고 <b>준비 완료</b>! 모두 준비하거나 2분이 지나면 지금 주가로 체결되고 규칙대로 새 주가가 발표돼요.',
  '판 주식의 돈으로 같은 라운드에 다른 주식을 살 수 있어요. 주가는 100원 아래로 내려가지 않아요.',
  '라운드가 끝나면 회사마다 보유총량·매수·매도와, 모두의 자산 순위가 전광판에 떠요. 다른 사람의 현금·주식은 비공개예요.',
  '내 <b>규칙</b>(두루마리)을 누르면 규칙 목록이 보여요. 처음엔 낱말 일부만 보이고 나머지는 네모칸으로 가려져 있어요.',
  '15라운드는 4·8·12라운드, 24라운드는 5·10·15·20라운드가 끝날 때 규칙이 하나씩 통째로 공개되고, 마지막 라운드 전 라운드가 끝나면 모든 규칙이 공개돼요. 다음에 공개될 규칙은 🔜 표시!',
  '마지막 라운드가 끝나면 현금 + 주식 평가액이 가장 많은 사람이 1위!',
];

export default {
  id: 'stock',
  name: '알쏭달쏭 거래소',
  emoji: '📈',
  category: 'genius',
  minPlayers: MIN_P,
  maxPlayers: MAX_P,
  duration: '15~40분',
  rewards: rewardsFor(MAX_P),
  rewardLabel: '1위 = 인원수만큼',
  description: '숨은 규칙으로 움직이는 7개 주식! 가려진 규칙을 추리해 자산을 불려라',
  options: [{ key: 'rounds', label: '라운드 수', choices: ROUND_CHOICES, default: 15 }],
  rules: [
    ...RULES_TEXT.map((r) => r.replace(/<\/?b>/g, '')),
    '인장: 1위는 인원수만큼, 그다음부터 1개씩 줄어요 (8명 → 8·7·6·5·4·3·2·1)',
  ],
  serverMoves: true,
  setup(players) {
    return { phase: 'deal', order: players.map((p) => p.uid) };
  },
  move() { throw new Error('알쏭달쏭 거래소는 서버가 진행해요'); },
  render(el, ctx0) {
    document.documentElement.classList.remove('ax-modal');
    if (ctx0.state.phase === 'deal') { clearInterval(ui.timer); clearTimeout(ui.tickTimer); dealing(el, ctx0, '📈 거래소를 여는 중…'); return; }
    draw(el, { ...ctx0, state: view(ctx0.state, ctx0.secret, ctx0.me) });
  },
};
export { finalResult };
