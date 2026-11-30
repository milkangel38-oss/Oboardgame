// 알쏭달쏭 거래소 (4~8명) — 데블스 플랜 시즌3 '미스터리 거래소' 모티브, 회사·규칙·그림은 모두 새로 만든 것
// 화면: 전광판(회사 7곳 주가·그래프·거래 현황) + 오른쪽 칸(자산 순위 · 내 프로필 · PDA·규칙·시크릿)
// PDA = 사고팔기 창, 규칙 = 가려진 규칙 목록(빈 낱말을 눌러 메모), 시크릿 = 한 회사 정보를 2라운드 동안 가리기(한 판에 한 번)
import { morph } from './morph.js';
import { dealing } from './server-deal.js';
import { faceHtml } from './face.js';
import { bigFlash } from './turn-alert.js';
import { sfxClick, sfxCoins, sfxFlip } from '../sound.js';
import { START_CASH, START_PRICE, ROUND_MS, ROUND_CHOICES, MIN_P, MAX_P, SECRET_LEN, rewardsFor, revealRounds, allRevealRound, won, finalResult } from './stock-core.js';
export { rewardsFor } from './stock-core.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (a, b) => (b ? ((a - b) / b) * 100 : 0);
const sign = (v) => (v > 0 ? 'up' : v < 0 ? 'dn' : 'eq');
const arrow = (v) => (v > 0 ? '▲' : v < 0 ? '▼' : '−');
const short = (n) => (Math.abs(n) >= 10000 ? `${(n / 10000).toFixed(1)}만` : Math.round(n).toLocaleString('ko-KR'));

const logo = (co, sz = 26) => (co.img
  ? `<img class="ax-logo img" src="/img/stock/co/${co.img}.webp" alt="" style="width:${sz}px;height:${sz}px" draggable="false">`
  : `<span class="ax-logo" style="--cc:${co.color};width:${sz}px;height:${sz}px;font-size:${sz * 0.56}px">${co.emoji}</span>`);
// PDA · 두루마리 아이콘 (img/stock/pda.webp · scroll.webp)
const PDA_SVG = '<img src="/img/stock/pda.webp" alt="" draggable="false">';
const SCROLL_SVG = '<img src="/img/stock/scroll.webp" alt="" draggable="false">';
const SECRET_SVG = '<svg viewBox="0 0 40 40" aria-hidden="true"><defs><linearGradient id="axsg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2a52"/><stop offset="1" stop-color="#16101f"/></linearGradient></defs><rect x="5" y="9" width="30" height="24" rx="3" fill="url(#axsg)" stroke="#b98cff" stroke-width="2"/><path d="M5 11l15 11 15-11" fill="none" stroke="#b98cff" stroke-width="2"/><circle cx="20" cy="24" r="6" fill="#b3121f" stroke="#ffcf6b" stroke-width="1.5"/><text x="20" y="27.5" text-anchor="middle" font-size="9" font-weight="900" fill="#ffcf6b">S</text></svg>';
const LOCK = '<i class="ax-lock" aria-label="비공개">🔒</i>';
// 규칙 메모: 내 기기에만 저장 (판마다 따로)
const memoKey = (ctx, cos) => `axmemo:${ctx.room?.code || ''}:${cos.map((c) => c.name).join('')}`;
const loadMemo = (k) => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch { return {}; } };
const saveMemo = (k, m) => { try { localStorage.setItem(k, JSON.stringify(m)); } catch {} };

function view(pub, sec, me) {
  const s = { ...pub };
  s.cash = { ...(pub.cash || {}) }; s.hold = { ...(pub.hold || {}) };
  const fresh = sec && (sec.round === pub.round || pub.phase === 'done');
  if (sec) { s.cash[me] = sec.cash; s.hold[me] = sec.hold; }
  if (s.cash[me] == null) s.cash[me] = START_CASH;
  if (!s.hold[me]) s.hold[me] = Array(s.cos.length).fill(0);
  s.myOrder = fresh ? sec.order : null;
  s.mySecret = sec?.secret || null;
  s.hidden = pub.hidden || [];
  return s;
}

function spark(h, color) {
  const w = 120, hh = 34, pts = h;
  if (pts.length < 2) return `<svg class="ax-spark" viewBox="0 0 ${w} ${hh}" preserveAspectRatio="none"><line x1="0" y1="${hh / 2}" x2="${w}" y2="${hh / 2}" stroke="${color}" stroke-opacity=".55" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/></svg>`;
  const lo = Math.min(...pts), hi = Math.max(...pts), span = hi - lo || 1;
  const xy = pts.map((v, i) => `${((i / (pts.length - 1)) * w).toFixed(1)},${(hh - 3 - ((v - lo) / span) * (hh - 6)).toFixed(1)}`);
  return `<svg class="ax-spark" viewBox="0 0 ${w} ${hh}" preserveAspectRatio="none"><polygon points="0,${hh} ${xy.join(' ')} ${w},${hh}" fill="${color}" fill-opacity=".14"/><polyline points="${xy.join(' ')}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
}

const ui = { key: '', draft: [], pda: false, rules: false, sec: false, secPick: null, memoAt: null, memo: {}, memoK: '', timer: 0, tickTimer: 0, flashed: '', $pop: null };

function draw(el, ctx) {
  const { state: s, me, players, sendMove, finished } = ctx;
  const cos = s.cos, N = cos.length;
  const nm = (u) => esc(players[u]?.name || '?');
  const key = `${ctx.room?.code}:${ctx.room?.matchId}:${s.round}`;
  if (ui.key !== key) { ui.key = key; ui.draft = s.myOrder ? [...s.myOrder] : Array(N).fill(0); }
  const ready = !!s.ready?.[me];
  const done = s.phase === 'done';
  const draft = ready && s.myOrder ? s.myOrder : ui.draft;
  const hid = new Set(s.hidden); // 시크릿으로 가려진 회사
  const cost = draft.reduce((a, q, c) => a + (hid.has(c) ? 0 : q * s.prices[c]), 0);
  const cashAfter = s.cash[me] - cost;
  const stockKnown = s.hold[me].reduce((a, q, c) => a + (hid.has(c) ? 0 : q * s.prices[c]), 0);
  const stockLocked = s.hold[me].some((q, c) => q > 0 && hid.has(c));
  const myTotal = s.cash[me] + stockKnown;
  const readyN = s.order.filter((u) => s.ready?.[u]).length;
  const assetsHidden = !s.assets; // 시크릿이 걸린 동안은 순위만, 금액은 자물쇠
  const rank = assetsHidden ? (s.rankOrder || s.order) : [...s.order].sort((a, b) => (s.assets[b] || 0) - (s.assets[a] || 0));
  const priceRank = [...cos.keys()].filter((c) => !hid.has(c)).sort((a, b) => s.prices[b] - s.prices[a]);
  if (ui.memoK !== memoKey(ctx, cos)) { ui.memoK = memoKey(ctx, cos); ui.memo = loadMemo(ui.memoK); ui.memoAt = null; }
  const nextRound = revealRounds(s.rounds).find((r) => r >= s.round) ?? allRevealRound(s.rounds);
  const allOpen = s.ruleView.every((wds) => wds.every((w) => typeof w === 'string'));

  // ── 메인 전광판 ──
  const coBox = (c) => {
    const co = cos[c], h = s.hist[c], p = s.prices[c], prev = h.length > 1 ? h[h.length - 2] : p, ch = pct(p, prev);
    const L = s.last;
    if (hid.has(c)) return `<div class="ax-co secret" style="--cc:${co.color}">
      <div class="ax-co-h">${logo(co, 24)}<b>${esc(co.name)}</b><i class="ax-prk">${LOCK}</i></div>
      <div class="ax-secret">SECRET</div>
      <div class="ax-co-p"><strong>SECRET</strong><span>${LOCK}</span></div>
      <div class="ax-co-v">보유총량 ${LOCK}<br>매수 ${LOCK} · 매도 ${LOCK}</div>
    </div>`;
    return `<div class="ax-co" style="--cc:${co.color}">
      <div class="ax-co-h">${logo(co, 24)}<b>${esc(co.name)}</b><i class="ax-prk">${priceRank.indexOf(c) + 1}위</i></div>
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
    <div class="ax-side">
      <div class="ax-rank">
        <div class="ax-rank-t">${done ? '🏁 최종 순위' : '🏆 자산 순위'}${assetsHidden ? ' <small>🔒 시크릿</small>' : ''}</div>
        ${rank.map((u, i) => `<div class="ax-rk ${u === me ? 'me' : ''} ${s.ready?.[u] && !done ? 'rdy' : ''}"><em>${i + 1}등</em><b>${nm(u)}</b><strong>${assetsHidden ? LOCK : short(s.assets[u] || 0)}</strong></div>`).join('')}
      </div>
      <div class="ax-me ${ready ? 'rdy' : ''}">
        <div class="ax-face">${faceHtml({ ...players[me], uid: me })}${ready && !done ? '<i class="ax-ok">✓</i>' : ''}</div>
        <span class="ax-uname">${nm(me)}</span>
        <div class="ax-tools">
          <button class="ax-tool pda" data-open="pda" aria-label="PDA 열기">${PDA_SVG}<small>PDA</small></button>
          <button class="ax-tool scroll" data-open="rules" aria-label="규칙 열기">${SCROLL_SVG}<small>규칙</small></button>
          <button class="ax-tool secret ${s.mySecret ? 'used' : ''}" data-open="sec" aria-label="시크릿 열기">${SECRET_SVG}<small>시크릿</small></button>
        </div>
      </div>
    </div>
  </div>`;

  // ── PDA 창: 사고팔기 + 내 지갑 ──
  const pdaRow = (c) => {
    const co = cos[c], p = s.prices[c], h = s.hist[c], ch = pct(p, h.length > 1 ? h[h.length - 2] : p);
    const q = draft[c], mine = s.hold[me][c], lock = hid.has(c);
    const maxBuy = lock ? 999 : Math.max(0, Math.floor((cashAfter + Math.max(q, 0) * p) / p));
    return `<div class="ax-pr ${lock ? 'secret' : ''}">
      <span class="ax-pr-n">${logo(co, 30)}<b>${esc(co.name)}</b></span>
      <span class="ax-pr-p">${lock ? `<span class="ax-sec-t">SECRET</span><i>${LOCK}</i>` : `${p.toLocaleString('ko-KR')}<i class="${sign(ch)}">${arrow(ch)}${Math.abs(ch).toFixed(1)}%</i>`}</span>
      <span class="ax-pr-h">보유 <b>${mine}</b></span>
      ${done ? '' : `<span class="ax-step ${q > 0 ? 'buy' : q < 0 ? 'sell' : ''}">
        <button data-q="${c}" data-d="-1" ${ready || q <= -mine ? 'disabled' : ''} aria-label="1주 덜">−</button><em>${q > 0 ? `+${q}` : q}</em><button data-q="${c}" data-d="1" ${ready || q >= maxBuy ? 'disabled' : ''} aria-label="1주 더">+</button>
      </span>
      <span class="ax-quick"><button data-q="${c}" data-set="${-mine}" ${ready || !mine ? 'disabled' : ''}>전부 팔기</button><button data-q="${c}" data-set="${maxBuy}" ${ready || lock || maxBuy <= q ? 'disabled' : ''}>최대</button></span>`}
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
          <div class="ax-wl"><span>주식</span><b>${stockLocked ? `${won(stockKnown)} + ${LOCK}` : won(stockKnown)}</b></div>
          <div class="ax-wl tot"><span>총자산</span><b>${stockLocked ? LOCK : won(myTotal)}</b></div>
          ${hid.size && !done ? '<div class="ax-wl-n">🔒 SECRET 회사는 가격이 가려져 있어요. 사는 주문은 남은 현금만큼만 체결돼요</div>' : ''}
          ${done ? '' : `<div class="ax-wl ${cashAfter < 0 ? 'bad' : ''}"><span>주문 후 현금</span><b>${won(cashAfter)}</b></div>
          ${ready ? '<button class="btn block ax-ready on" data-unready>✅ 준비 완료 · 고치기</button>' : `<button class="btn primary block ax-ready" data-ready ${cashAfter < 0 ? 'disabled' : ''}>${draft.some((v) => v) ? '주문하고 준비 완료' : '이번 라운드 쉬기'}</button>`}
          ${draft.some((v) => v) && !ready ? '<button class="btn sm block" data-clear>주문 비우기</button>' : ''}`}
        </div>
      </div>
    </div></div>` : '';

  // ── 규칙 창: 가린 낱말은 글자 수만큼 네모칸 ──
  const ruleRow = (c) => {
    const wds = s.ruleView[c], open = wds.every((w) => typeof w === 'string');
    const nx = new Set(!done && s.nextOpen ? s.nextOpen[c] || [] : []); // 다음 공개 때 열릴 낱말 = 노란 칸
    const lv = s.ruleLv?.[c] || 1;
    return `<div class="ax-rr ${open ? 'open' : ''}" style="--cc:${cos[c].color}">
      <span class="ax-rr-n">${logo(cos[c], 30)}<b>${esc(cos[c].name)}</b><i class="ax-lv">${'★'.repeat(lv)}${'☆'.repeat(4 - lv)}</i></span>
      <span class="ax-rr-t">${wds.map((w, i) => {
        if (typeof w === 'string') return `<span class="w">${esc(w)}</span>`;
        const m = ui.memo[`${c}:${i}`], at = ui.memoAt === `${c}:${i}`;
        return `<button class="hid ${nx.has(i) ? 'nx' : ''} ${m ? 'memo' : ''} ${at ? 'at' : ''}" data-memo="${c}:${i}" aria-label="${w}글자 낱말 메모">${m ? `<span>${esc(m)}</span>` : '<i></i>'.repeat(w)}</button>`;
      }).join(' ')}</span>
      ${ui.memoAt?.startsWith(`${c}:`) ? (() => { const i = Number(ui.memoAt.split(':')[1]), w = wds[i]; return `<div class="ax-memo-ed"><span>✏️ ${w}글자 낱말 메모</span><input data-memo-in maxlength="16" placeholder="${w}글자 · 추리한 낱말" value="${esc(ui.memo[ui.memoAt] || '')}" enterkeyhint="done"><button class="ok" data-memo-ok>입력</button>${ui.memo[ui.memoAt] ? '<button data-memo-del>지우기</button>' : ''}<button data-memo-x>취소</button></div>`; })() : ''}
    </div>`;
  };
  const rulesWin = ui.rules ? `<div class="ax-pop" data-close>
    <div class="ax-win rules-win" role="dialog" aria-label="규칙">
      <div class="ax-win-h">📜 회사별 주가 규칙 <small>${allOpen ? '모두 공개됐어요' : `${revealRounds(s.rounds).join('·')}라운드 후 조금씩 · ${allRevealRound(s.rounds)}라운드 후 전부 공개 · 다음 공개: ${nextRound}라운드 후`}</small><button class="ax-x" data-close aria-label="닫기">✕</button></div>
      <div class="ax-rlist">${cos.map((_, c) => ruleRow(c)).join('')}</div>
      <div class="ax-rnote">★ 난이도(섞인 요소 수) · 네모칸 = 아직 가려진 낱말(글자 수만큼) · <span class="hid nx"><i></i><i></i></span> 노란 칸 = ${nextRound}라운드가 끝나면 열릴 낱말 · 네모칸을 누르면 ✏️ 메모 (나만 보여요)</div>
    </div></div>` : '';

  // ── 시크릿 창: 한 판에 한 번, 고른 회사의 주가·매매 현황·보유총량을 다음 라운드부터 2라운드 동안 가려요 ──
  const lastR = s.round >= s.rounds;
  const secWin = ui.sec ? `<div class="ax-pop" data-close>
    <div class="ax-win sec-win" role="dialog" aria-label="시크릿">
      <div class="ax-win-h">🤫 시크릿 <small>한 판에 한 번 · 다음 라운드부터 ${SECRET_LEN}라운드 동안 정보 비공개</small><button class="ax-x" data-close aria-label="닫기">✕</button></div>
      <div class="ax-sec">
        <p>고른 회사의 <b>주가 · 매매 현황 · 보유총량</b>이 전광판에 <b>SECRET</b>으로 가려지고, 그동안 모두의 자산 금액도 🔒로 가려져요 (순위는 보여요). 여러 명이 같은 회사에 써도 효과는 같고, 쓴 사람은 모두 시크릿을 쓴 걸로 쳐요. 누가 썼는지는 아무도 몰라요.</p>
        ${s.mySecret ? `<div class="ax-sec-used">✅ 이미 썼어요 · <b>${esc(cos[s.mySecret.c]?.name)}</b> (${s.mySecret.r}라운드에 사용 → ${s.mySecret.r + 1}~${s.mySecret.r + SECRET_LEN}라운드 비공개)</div>`
          : done ? '' : lastR ? '<div class="ax-sec-used">마지막 라운드에는 쓸 수 없어요</div>' : `<div class="ax-sec-list">${cos.map((co, c) => `<button class="ax-sec-co ${ui.secPick === c ? 'on' : ''}" data-secpick="${c}" style="--cc:${co.color}">${logo(co, 30)}<b>${esc(co.name)}</b></button>`).join('')}</div>
          <button class="btn primary block ax-sec-go" data-secgo ${ui.secPick == null ? 'disabled' : ''}>${ui.secPick == null ? '회사를 골라 주세요' : `🤫 ${esc(cos[ui.secPick].name)}에 시크릿 쓰기`}</button>`}
      </div>
    </div></div>` : '';

  morph(el, `<div class="ax ${done ? 'done' : ''}">${main}</div>`);
  // PDA·규칙 창은 body에 바로 붙여요 (게임판 칸의 흐림 효과 때문에 화면 기준으로 못 띄우고 잘리던 문제)
  if (!ui.$pop || !ui.$pop.isConnected) { ui.$pop = document.createElement('div'); ui.$pop.className = 'ax-portal'; document.body.appendChild(ui.$pop); }
  morph(ui.$pop, `<div class="ax ax-portal-in">${pda}${rulesWin}${secWin}</div>`);
  document.documentElement.classList.toggle('ax-modal', !!(ui.pda || ui.rules || ui.sec)); // 창이 열리면 위쪽 버튼들을 잠깐 숨겨요

  const memoOk = () => {
    const v = (ui.$pop?.querySelector('[data-memo-in]')?.value || '').trim().slice(0, 16);
    if (v) ui.memo[ui.memoAt] = v; else delete ui.memo[ui.memoAt];
    saveMemo(ui.memoK, ui.memo); ui.memoAt = null; draw(el, ctx);
  };
  ui.$pop.onkeydown = (e) => { if (e.key === 'Enter' && e.target.matches?.('[data-memo-in]')) { e.preventDefault(); sfxClick(); memoOk(); } };
  ui.$pop.onclick = el.onclick = (e) => {
    const b = e.target.closest('button, .ax-pop');
    if (!b || b.disabled) return;
    if (b.classList.contains('ax-pop')) { if (e.target !== b) return; ui.pda = ui.rules = ui.sec = false; ui.memoAt = null; sfxClick(); draw(el, ctx); return; } // 창 바깥을 누르면 닫기
    sfxClick();
    if (b.matches('[data-close]')) { ui.pda = ui.rules = ui.sec = false; ui.memoAt = null; draw(el, ctx); return; }
    if (b.dataset.open) { ui.pda = b.dataset.open === 'pda'; ui.rules = b.dataset.open === 'rules'; ui.sec = b.dataset.open === 'sec'; ui.memoAt = null; draw(el, ctx); return; }
    if (b.dataset.memo) { ui.memoAt = ui.memoAt === b.dataset.memo ? null : b.dataset.memo; draw(el, ctx); if (ui.memoAt) setTimeout(() => ui.$pop?.querySelector('[data-memo-in]')?.focus(), 30); return; }
    if (b.matches('[data-memo-ok]')) { memoOk(); return; }
    if (b.matches('[data-memo-del]')) { delete ui.memo[ui.memoAt]; saveMemo(ui.memoK, ui.memo); ui.memoAt = null; draw(el, ctx); return; }
    if (b.matches('[data-memo-x]')) { ui.memoAt = null; draw(el, ctx); return; }
    if (b.dataset.secpick != null) { ui.secPick = Number(b.dataset.secpick); draw(el, ctx); return; }
    if (b.matches('[data-secgo]')) { const c = ui.secPick; ui.sec = false; ui.secPick = null; sendMove({ type: 'secret', c }); bigFlash(`🤫 시크릿 사용!<small>${esc(cos[c].name)} · 다음 라운드부터 ${SECRET_LEN}라운드 동안 비공개</small>`, 1800, 'sx-note'); return; }
    if (b.dataset.q != null) {
      const c = Number(b.dataset.q), mine = s.hold[me][c];
      let v = b.dataset.set != null ? Number(b.dataset.set) : ui.draft[c] + Number(b.dataset.d);
      v = Math.max(-mine, v);
      const others = ui.draft.reduce((a, q, k) => a + (k === c || hid.has(k) ? 0 : q * s.prices[k]), 0);
      const maxBuy = hid.has(c) ? 999 : Math.floor((s.cash[me] - others) / s.prices[c]);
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
      if (!el.isConnected) { clearInterval(ui.timer); ui.$pop?.remove(); ui.$pop = null; document.documentElement.classList.remove('ax-modal'); return; }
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
    const secNow = !done && (s.secrets || []).filter((x) => x.from === s.round);
    if (secNow && secNow.length) bigFlash(`🤫 시크릿 발동!<small>${secNow.map((x) => esc(cos[x.c].name)).join(' · ')} 정보가 ${SECRET_LEN}라운드 동안 가려져요</small>`, 2400, 'sx-note');
    else if (last && last.r === (done ? s.rounds : s.round - 1)) bigFlash(`🔓 규칙 공개!<small>${last.all ? '모든 규칙이 열렸어요' : '회사마다 낱말이 조금씩 열렸어요'}</small>`, 2200, 'sx-note');
    else if (!done) bigFlash(`📈 ${s.round}라운드<small>새 주가가 발표됐어요</small>`, 1400, 'sx-note');
  }
  ui.flashed = fk;
}

const RULES_TEXT = [
  `회사 7곳의 주가는 모두 ${won(START_PRICE)}에서 시작하고, 모두 현금 ${won(START_CASH)}을 가지고 시작해요. 회사 이름은 판마다 바뀌어요.`,
  '회사마다 <b>숨은 주가 규칙</b>이 있어요. 판마다 새로 정해지니 주가의 움직임을 보고 추리하세요! (난이도 ★1~4)',
  '오른쪽 내 <b>PDA</b>를 눌러 사고팔 주식 수를 정하고 <b>준비 완료</b>! 모두 준비하거나 2분이 지나면 지금 주가로 체결되고 규칙대로 새 주가가 발표돼요.',
  '판 주식의 돈으로 같은 라운드에 다른 주식을 살 수 있어요. 주가는 100원 아래로 내려가지 않아요.',
  '라운드가 끝나면 회사마다 보유총량·매수·매도와, 모두의 자산 순위가 전광판에 떠요. 다른 사람의 현금·주식은 비공개예요.',
  '내 <b>규칙</b>(두루마리)을 누르면 규칙 목록이 보여요. 처음엔 낱말 일부만 보이고 나머지는 네모칸으로 가려져 있어요.',
  '15라운드는 4·8·12라운드, 24라운드는 5·10·15·20라운드가 끝날 때 모든 회사의 규칙이 낱말 몇 개씩 열리고, 마지막 라운드 전 라운드가 끝나면 모든 규칙이 공개돼요. 다음에 열릴 낱말은 <b>노란 칸</b>으로 미리 보여요!',
  '가려진 낱말(네모칸)을 누르면 추리한 낱말을 적어 둘 수 있어요. 메모는 나만 보여요.',
  `<b>시크릿</b>은 한 판에 한 번! 회사 하나를 골라 쓰면 다음 라운드부터 ${SECRET_LEN}라운드 동안 그 회사의 주가·매매 현황·보유총량이 SECRET으로 가려지고, 그동안 모두의 자산 금액도 🔒(순위만 공개). 여러 명이 같은 회사에 써도 효과는 같아요.`,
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
    if (ctx0.state.phase === 'deal') { ui.$pop?.remove(); ui.$pop = null; clearInterval(ui.timer); clearTimeout(ui.tickTimer); dealing(el, ctx0, '📈 거래소를 여는 중…'); return; }
    draw(el, { ...ctx0, state: view(ctx0.state, ctx0.secret, ctx0.me) });
  },
};
export { finalResult };
