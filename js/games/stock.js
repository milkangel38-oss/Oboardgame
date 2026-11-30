// 미스터리 거래소 (3~10명) — 데블스 플랜 시즌3 '미스터리 거래소' 모티브, 회사·규칙·그림은 모두 새로 만든 것
// 7개 회사의 주가는 각자 숨은 규칙으로 움직여요. 라운드마다 사고팔 주문을 넣고 '준비 완료' → 모두 준비하면(최대 2분) 체결·새 주가 발표.
// 규칙·모두의 지갑은 서버만 알고, 각자는 자기 지갑·주문·엿본 규칙만 받아요.
import { morph } from './morph.js';
import { dealing } from './server-deal.js';
import { faceHtml } from './face.js';
import { bigFlash } from './turn-alert.js';
import { askConfirm } from '../alert.js';
import { COMPANIES, START_CASH, START_PRICE, ROUND_MS, PIECES, PIECE_CASH, ROUND_CHOICES, rewardsFor, revealRounds, pieceLast, won, totalOf, finalResult } from './stock-core.js';
export { COMPANIES, rewardsFor } from './stock-core.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const N = COMPANIES.length;
const pct = (a, b) => (b ? ((a - b) / b) * 100 : 0);
const sign = (v) => (v > 0 ? 'up' : v < 0 ? 'dn' : 'eq');
const arrow = (v) => (v > 0 ? '▲' : v < 0 ? '▼' : '−');
const short = (n) => (Math.abs(n) >= 10000 ? `${(n / 10000).toFixed(1)}만` : Math.round(n).toLocaleString('ko-KR'));

// 회사 로고: 색 원 + 이모지 (직접 만든 간단한 배지)
const logo = (c, sz = 30) => `<span class="mx-logo" style="--cc:${COMPANIES[c].color};width:${sz}px;height:${sz}px;font-size:${sz * 0.56}px">${COMPANIES[c].emoji}</span>`;

// 공개 상태 + 내 비밀 → 화면용 상태
function view(pub, sec, me) {
  const s = { ...pub };
  s.cash = { ...(pub.cash || {}) }; s.hold = { ...(pub.hold || {}) };
  const fresh = sec && (sec.round === pub.round || pub.phase === 'done');
  if (sec) { s.cash[me] = sec.cash; s.hold[me] = sec.hold; }
  if (s.cash[me] == null) s.cash[me] = START_CASH;
  if (!s.hold[me]) s.hold[me] = Array(N).fill(0);
  s.myOrder = fresh ? sec.order : null;
  s.myHidden = fresh ? !!sec.hidden : false;
  s.peeks = sec?.peeks || {};
  s.trades = sec?.trades || [];
  return s;
}

// 작은 주가 그래프
function spark(h, color, w = 120, hh = 34) {
  const pts = h.slice(-16);
  if (pts.length < 2) return `<svg class="mx-spark" viewBox="0 0 ${w} ${hh}"><line x1="0" y1="${hh / 2}" x2="${w}" y2="${hh / 2}" stroke="${color}" stroke-opacity=".5" stroke-dasharray="3 3"/></svg>`;
  const lo = Math.min(...pts), hi = Math.max(...pts), span = hi - lo || 1;
  const xy = pts.map((v, i) => `${((i / (pts.length - 1)) * w).toFixed(1)},${(hh - 3 - ((v - lo) / span) * (hh - 6)).toFixed(1)}`);
  return `<svg class="mx-spark" viewBox="0 0 ${w} ${hh}" preserveAspectRatio="none"><polyline points="${xy.join(' ')}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
}

// ── 화면 상태 (라운드마다 새 주문 초안) ──
const ui = { key: '', draft: Array(N).fill(0), peekMode: false, timer: 0, tickTimer: 0, deadline: 0, rulesOpen: false, flashed: '' };

function draw(el, ctx) {
  const { state: s, me, players, sendMove, finished } = ctx;
  const nm = (u) => esc(players[u]?.name || '?');
  const key = `${ctx.room?.code}:${ctx.room?.matchId}:${s.round}`;
  if (ui.key !== key) { ui.key = key; ui.draft = s.myOrder ? [...s.myOrder] : Array(N).fill(0); ui.peekMode = false; }
  const ready = !!s.ready?.[me];
  const draft = ready && s.myOrder ? s.myOrder : ui.draft;
  const cost = draft.reduce((a, q, c) => a + q * s.prices[c], 0);
  const cashAfter = s.cash[me] - cost;
  const myTotal = totalOf(s, me);
  const readyN = s.order.filter((u) => s.ready?.[u]).length;
  const done = s.phase === 'done';
  const reveals = revealRounds(s.rounds);
  const nextReveal = reveals.find((r) => r >= s.round);
  const piecesLeft = s.pieces?.[me] ?? 0;
  const canPiece = !done && !ready && piecesLeft > 0 && s.round <= pieceLast(s.rounds);
  const secretUsed = s.secret?.[me];
  const rank = [...s.order].sort((a, b) => (s.assets[b] || 0) - (s.assets[a] || 0));

  const card = (c) => {
    const co = COMPANIES[c], h = s.hist[c], p = s.prices[c], prev = h.length > 1 ? h[h.length - 2] : p;
    const ch = pct(p, prev);
    const open = s.rulesOpen?.[c], peek = s.peeks?.[c];
    const q = draft[c], mine = s.hold[me][c];
    const last = s.last;
    const maxBuy = Math.max(0, Math.floor((cashAfter + Math.max(q, 0) * p) / p));
    return `<div class="mx-co ${ui.peekMode && !open && !peek ? 'peekable' : ''}" style="--cc:${co.color}" ${ui.peekMode && !open && !peek ? `data-peek="${c}"` : ''}>
      <div class="mx-co-h">${logo(c, 26)}<b>${co.name}</b>${open ? '<i class="mx-rule-tag open" title="공개된 규칙">🔓</i>' : peek ? '<i class="mx-rule-tag peek" title="엿본 규칙 (나만 알아요)">👁</i>' : ''}</div>
      <div class="mx-co-p"><strong>${p.toLocaleString('ko-KR')}</strong><span class="${sign(ch)}">${arrow(ch)} ${Math.abs(ch).toFixed(1)}%</span></div>
      ${spark(h, co.color)}
      <div class="mx-co-v">${last ? `지난 라운드 매수 <b>${last.buy[c]}</b> · 매도 <b>${last.sell[c]}</b>` : '아직 거래 기록이 없어요'}</div>
      ${open || peek ? `<div class="mx-co-rule ${open ? 'open' : 'peek'}">${esc(open || peek)}</div>` : ''}
      ${done ? `<div class="mx-co-mine">보유 ${mine}주</div>` : `<div class="mx-co-ord">
        <span class="mx-own">보유 <b>${mine}</b>주</span>
        <div class="mx-step ${q > 0 ? 'buy' : q < 0 ? 'sell' : ''}">
          <button data-q="${c}" data-d="-1" ${ready || q <= -mine ? 'disabled' : ''} aria-label="1주 덜">−</button>
          <span class="mx-qty">${q > 0 ? `+${q}` : q}</span>
          <button data-q="${c}" data-d="1" ${ready || q >= maxBuy ? 'disabled' : ''} aria-label="1주 더">+</button>
        </div>
        <div class="mx-quick">${ready ? '' : `<button data-q="${c}" data-set="${-mine}" ${mine ? '' : 'disabled'}>전부 팔기</button><button data-q="${c}" data-set="${maxBuy}" ${maxBuy > q ? '' : 'disabled'}>최대 사기</button>`}</div>
      </div>`}
    </div>`;
  };

  const side = done ? `
      <div class="mx-box"><div class="mx-box-t">🏁 최종 순위</div>
        ${rank.map((u, i) => `<div class="mx-rk ${u === me ? 'me' : ''}"><em>${i + 1}</em>${faceHtml({ ...players[u], uid: u })}<b>${nm(u)}</b><strong>${won(s.assets[u])}</strong></div>`).join('')}
      </div>` : `
      <div class="mx-box mx-wallet">
        <div class="mx-box-t">💼 내 지갑</div>
        <div class="mx-wl"><span>현금</span><b>${won(s.cash[me])}</b></div>
        <div class="mx-wl"><span>주식</span><b>${won(myTotal - s.cash[me])}</b></div>
        <div class="mx-wl tot"><span>총자산</span><b>${won(myTotal)}</b></div>
        <div class="mx-wl ${cashAfter < 0 ? 'bad' : ''}"><span>주문 후 현금</span><b>${won(cashAfter)}</b></div>
        ${ready ? `<button class="btn block mx-ready on" data-unready>✅ 준비 완료 · 고치기</button>` : `<button class="btn primary block mx-ready" data-ready ${cashAfter < 0 ? 'disabled' : ''}>${draft.some((v) => v) ? '주문 넣고 준비 완료' : '이번 라운드 쉬기 (준비 완료)'}</button>`}
        ${draft.some((v) => v) && !ready ? '<button class="btn block sm mx-clear" data-clear>주문 비우기</button>' : ''}
      </div>
      <div class="mx-box mx-items">
        <div class="mx-box-t">🧩 피스 ${piecesLeft}개 <small>${pieceLast(s.rounds)}라운드까지</small></div>
        <div class="mx-row">
          <button class="btn sm ${ui.peekMode ? 'primary' : ''}" data-peekmode ${canPiece ? '' : 'disabled'}>${ui.peekMode ? '회사를 고르세요 ✕' : '👁 규칙 엿보기'}</button>
          <button class="btn sm" data-piececash ${canPiece ? '' : 'disabled'}>💰 +${won(PIECE_CASH)}</button>
        </div>
        <div class="mx-box-t" style="margin-top:6px">🤫 시크릿 <small>${secretUsed ? `${secretUsed}라운드에 사용` : '한 번'}</small></div>
        <button class="btn sm block" data-secret ${secretUsed || ready ? 'disabled' : ''}>${s.myHidden ? '이번 라운드 내 거래 숨김 중' : '이번 라운드 내 거래 숨기기'}</button>
      </div>
      <div class="mx-box"><div class="mx-box-t">🏆 자산 순위 <small>준비 ${readyN}/${s.order.length}</small></div>
        ${rank.map((u, i) => `<div class="mx-rk ${u === me ? 'me' : ''}"><em>${i + 1}</em>${faceHtml({ ...players[u], uid: u })}<b>${nm(u)}</b>${s.ready?.[u] ? '<i class="mx-ok">✓</i>' : ''}<strong>${short(s.assets[u] || 0)}</strong></div>`).join('')}
      </div>`;

  const logHtml = (s.log || []).slice().reverse().map((l) => `<div>${esc(l.text)}</div>`).join('');
  const lastHidden = s.last?.hidden ? ` · 🤫 숨긴 거래 ${s.last.hidden}명` : '';
  morph(el, `
    <div class="mx ${done ? 'done' : ''}">
      <div class="mx-top">
        <span class="mx-round">${done ? '장 마감' : `ROUND <b>${s.round}</b> / ${s.rounds}`}</span>
        ${done ? '' : `<span class="mx-timer"><i style="width:0%"></i><b data-time></b></span><span class="mx-ready-n">준비 ${readyN}/${s.order.length}</span>`}
        <button class="mx-help" data-rules>📜 규칙</button>
      </div>
      <div class="mx-note">${done ? '모든 규칙이 공개됐어요. 각 회사 카드에서 확인해 보세요!' : `🔍 회사마다 숨은 규칙이 있어요 · ${nextReveal ? `${nextReveal}라운드가 끝나면 규칙 하나 공개` : '공개될 규칙이 더 없어요'}${s.last ? ` · 지난 라운드(${s.last.r}R) 거래 현황${lastHidden}` : ''}`}</div>
      ${ui.peekMode ? '<div class="mx-pick">👁 규칙을 엿볼 회사를 누르세요 (피스 1개)</div>' : ''}
      <div class="mx-body">
        <div class="mx-cos">${Array.from({ length: N }, (_, c) => card(c)).join('')}</div>
        <aside class="mx-side">${side}${logHtml ? `<div class="mx-box mx-log"><div class="mx-box-t">📢 공개된 규칙</div>${logHtml}</div>` : ''}</aside>
      </div>
      ${ui.rulesOpen ? `<div class="mx-rules-pop" data-rules><div class="panel"><h3>📜 미스터리 거래소</h3><ul>${RULES_TEXT.map((r) => `<li>${r}</li>`).join('')}</ul><button class="btn primary block">닫기</button></div></div>` : ''}
    </div>`);

  // 버튼 (다시 그려도 겹치지 않게 onclick 하나로)
  el.onclick = (e) => {
    const b = e.target.closest('button, [data-peek], [data-rules]');
    if (!b || b.disabled) return;
    if (b.matches('[data-rules]')) { ui.rulesOpen = !ui.rulesOpen; draw(el, ctx); return; }
    if (b.dataset.peek != null) {
      const c = Number(b.dataset.peek);
      askConfirm(`피스 1개로 ${COMPANIES[c].name}의 규칙을 엿볼까요?\n(나만 볼 수 있어요)`, { ok: '엿보기' }).then((y) => { if (y) { ui.peekMode = false; sendMove({ type: 'piece', use: 'peek', c }); } });
      return;
    }
    if (b.dataset.q != null) {
      const c = Number(b.dataset.q);
      const mine = s.hold[me][c];
      let v = b.dataset.set != null ? Number(b.dataset.set) : ui.draft[c] + Number(b.dataset.d);
      v = Math.max(-mine, v);
      const others = ui.draft.reduce((a, q, k) => a + (k === c ? 0 : q * s.prices[k]), 0);
      const maxBuy = Math.floor((s.cash[me] - others) / s.prices[c]);
      ui.draft[c] = Math.min(v, Math.max(maxBuy, Math.min(0, v)));
      draw(el, ctx); return;
    }
    if (b.matches('[data-ready]')) { sendMove({ type: 'ready', orders: ui.draft }); return; }
    if (b.matches('[data-unready]')) { ui.draft = [...(s.myOrder || ui.draft)]; sendMove({ type: 'unready' }); return; }
    if (b.matches('[data-clear]')) { ui.draft = Array(N).fill(0); draw(el, ctx); return; }
    if (b.matches('[data-peekmode]')) { ui.peekMode = !ui.peekMode; draw(el, ctx); return; }
    if (b.matches('[data-piececash]')) { askConfirm(`피스 1개를 ${won(PIECE_CASH)}으로 바꿀까요?`, { ok: '바꾸기' }).then((y) => y && sendMove({ type: 'piece', use: 'cash' })); return; }
    if (b.matches('[data-secret]')) { askConfirm('시크릿을 쓸까요?\n이번 라운드 내 거래가 다른 사람에게 보이는 거래 현황에서 빠져요. (주가에는 그대로 반영돼요 · 게임에서 한 번)', { ok: '쓰기' }).then((y) => y && sendMove({ type: 'secret' })); }
  };

  // 남은 시간 (1초마다 글자만 고쳐요) + 시간이 다 되면 서버에 '시간 끝' 알리기
  clearInterval(ui.timer); clearTimeout(ui.tickTimer);
  if (!done && !finished) {
    const paint = () => {
      const left = Math.max(0, s.deadline - Date.now());
      const $t = el.querySelector('[data-time]'), $bar = el.querySelector('.mx-timer i');
      const sec = Math.ceil(left / 1000);
      if ($t) $t.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
      if ($bar) { $bar.style.width = `${(left / ROUND_MS) * 100}%`; $bar.parentElement.classList.toggle('urgent', left < 15000); }
    };
    paint();
    ui.timer = setInterval(paint, 1000);
    ui.tickTimer = setTimeout(() => sendMove({ type: 'tick' }, { silent: true }), Math.max(0, s.deadline - Date.now()) + 400 + Math.random() * 600);
  }
  // 새 라운드·규칙 공개 알림
  const fk = `${key}:${(s.log || []).length}`;
  if (ui.flashed && ui.flashed !== fk && s.round > 1 && !done) {
    const lastLog = s.log?.[s.log.length - 1];
    if (lastLog && lastLog.r === s.round - 1) bigFlash(`🔓 규칙 공개!<small>${esc(COMPANIES[lastLog.c].name)}</small>`, 2200, 'sx-note');
    else bigFlash(`📈 ${s.round}라운드<small>새 주가가 발표됐어요</small>`, 1400, 'sx-note');
  }
  ui.flashed = fk;
}

const RULES_TEXT = [
  `7개 회사 주식이 모두 ${won(START_PRICE)}에서 시작해요. 모두 현금 ${won(START_CASH)}을 가지고 시작해요.`,
  '회사마다 <b>숨은 주가 규칙</b>이 있어요. 판마다 새로 정해지니, 주가의 움직임을 보고 규칙을 추리하세요!',
  '라운드마다 사고팔 주식 수를 정하고 <b>준비 완료</b>를 눌러요. 모두 준비하거나 2분이 지나면, 지금 주가로 체결되고 규칙대로 새 주가가 발표돼요. (준비하지 않은 사람은 그 라운드에 거래하지 않아요)',
  '판 주식의 돈으로 같은 라운드에 다른 주식을 살 수 있어요. 주가는 100원 아래로 내려가지 않아요.',
  '라운드가 끝나면 회사별 매수·매도 수량과 모두의 총자산 순위가 공개돼요. 다른 사람의 현금·주식은 비공개예요.',
  '정해진 라운드가 끝날 때마다 회사 규칙이 하나씩 모두에게 공개돼요. (15라운드: 4·8·12라운드 / 24라운드: 6·12·18라운드)',
  `🧩 피스 ${PIECES}개: 하나로 아직 공개되지 않은 회사 규칙을 혼자 엿보거나, ${won(PIECE_CASH)}으로 바꿀 수 있어요. (마지막 3라운드 전까지)`,
  '🤫 시크릿 1번: 그 라운드 내 거래가 공개 거래 현황에서 빠져요. 그래도 주가에는 그대로 반영돼요.',
  '마지막 라운드가 끝나면 현금 + 주식 평가액이 가장 많은 사람이 1위! 모든 규칙도 공개돼요.',
];

export default {
  id: 'stock',
  name: '미스터리 거래소',
  emoji: '📈',
  category: 'genius',
  minPlayers: 3,
  maxPlayers: 10,
  duration: '15~40분',
  rewards: [5, 4, 3, 2, 1],
  rewardLabel: '1위 최대 +5',
  description: '숨은 규칙으로 움직이는 7개 주식! 규칙을 추리해 자산을 불려라',
  options: [{ key: 'rounds', label: '라운드 수', choices: ROUND_CHOICES, default: 15 }],
  rules: [
    ...RULES_TEXT.map((r) => r.replace(/<\/?b>/g, '')),
    '인장: 3~4명 → 1위 3, 2위 2, 3위 1 / 5~7명 → 4·3·2·1 / 8~10명 → 5·4·3·2·1',
  ],
  // 규칙·지갑은 서버가 맡아요 (방 문서엔 공개 정보만, 내 것은 secret으로 받아요)
  serverMoves: true,
  setup(players) {
    return { phase: 'deal', order: players.map((p) => p.uid) };
  },
  move() { throw new Error('미스터리 거래소는 서버가 진행해요'); },
  render(el, ctx0) {
    if (ctx0.state.phase === 'deal') { clearInterval(ui.timer); clearTimeout(ui.tickTimer); dealing(el, ctx0, '📈 거래소를 여는 중…'); return; }
    draw(el, { ...ctx0, state: view(ctx0.state, ctx0.secret, ctx0.me) });
  },
};
export { finalResult };
