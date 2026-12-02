// 단어 숨바꼭질 — 화면 (진행은 서버: hiddenword-core.js)
// 왼쪽: 출제자·라운드 → 1·2·3차 힌트판(위 칸 95.0~99.9 / 아래 칸 0.0~94.9) → 제시어·힌트 입력(출제자만) → 참가자 프로필 → 채팅
// 오른쪽: 승점 순위 / 내 정보(봉투·남은 단어)
// 새 창: 봉투 고르기(선플레이어부터 차례로) · 제시어 고르기 · 정답 입력
import { morph } from './morph.js';
import { dealing } from './server-deal.js';
import { faceHtml } from './face.js';
import { bigFlash } from './turn-alert.js';
import { sfxClick, sfxFlip, sfxSubmit, sfxHint, sfxGuessTime, sfxCorrect, sfxWrong, sfxRevealWord } from '../sound.js';
import { MIN_P, MAX_P, MAX_HINTS, STOP_SCORE, STAGES, ENVELOPES, ENV_MS, PICK_MS, HINT_MS, GUESS_MS, REVEAL_MS, RESULT_MS, rewardsFor, finalResult } from './hiddenword-core.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ENV_COLORS = [['빨강', '#e8453c'], ['주황', '#f28c28'], ['노랑', '#f2c230'], ['초록', '#3daa5c'], ['파랑', '#3b7be0'], ['남색', '#34459e'], ['보라', '#8a4fd1'], ['분홍', '#e86aa6']];
const ui = { timer: 0, tickTimer: 0, flashed: '', seen: new Set(), turnSeen: '', envSel: null, wordSel: null, $pop: null };
const PHASE_MS = { env: ENV_MS, pick: PICK_MS, hint: HINT_MS, guess: GUESS_MS, reveal: REVEAL_MS, result: RESULT_MS };
const fmt = (v) => Number(v).toFixed(1);
// 힌트가 나오면 화면 가운데에 크게 떴다가 사라져요 (출제자 말고 다른 사람 화면)
function hintPop(h) {
  const $p = document.createElement('div');
  $p.className = `hw-hpop ${h.s >= STOP_SCORE ? 'top' : h.s >= 80 ? 'hot' : h.s >= 50 ? 'warm' : 'cold'} ${h.near ? 'near' : ''}`;
  $p.innerHTML = `${h.near ? '<small>🤖 AI가 공개한 단어</small>' : '<small>💡 새 힌트</small>'}<b>${esc(h.w)}</b><em>${fmt(h.s)}</em>`;
  document.body.appendChild($p);
  setTimeout(() => $p.remove(), 2000);
}
const envSvg = (color) => `<svg viewBox="0 0 64 46" aria-hidden="true"><rect x="2" y="2" width="60" height="42" rx="5" fill="${color}" stroke="rgba(0,0,0,.35)" stroke-width="2"/><path d="M3 5l29 22L61 5" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="2.5"/><path d="M3 43l21-19M61 43L40 24" stroke="rgba(0,0,0,.22)" stroke-width="2"/></svg>`;

function draw(el, ctx) {
  const { state: s, me, players, sendMove } = ctx;
  const sec = ctx.secret && (ctx.secret.round === s.round || s.phase === 'done') ? ctx.secret : null;
  const nm = (u) => esc(players[u]?.name || '?');
  const face = (u) => faceHtml({ ...players[u], uid: u }); // 말풍선이 뜨는 프로필 (참가자 줄)
  const faceNo = (u) => face(u).replace(/ data-pf="[^"]*"/, ''); // 말풍선 안 뜨는 작은 얼굴
  const done = s.phase === 'done';
  const setter = s.turnOrder?.[s.ti];
  const playing = !done && ['hint', 'guess', 'result', 'reveal'].includes(s.phase);
  const iAmSetter = playing && setter === me;
  const hints = s.hints || [];
  const stageCount = (st) => hints.filter((h) => h.stage === st && !h.near).length;
  const turnKey = `${s.round}:${s.ti}`;
  const firstLook = ui.turnSeen !== turnKey; // 이 차례를 처음 그릴 때(새로고침 등)는 이미 나온 힌트를 띄우지 않아요
  ui.turnSeen = turnKey;
  const freshHints = [];

  // ── 위: 출제자 + 라운드 + 차 + 시간 ──
  const top = `<div class="hw-top">
    ${playing ? `<span class="hw-tface">${faceNo(setter)}</span><span class="hw-tname">출제자 <b>${nm(setter)}</b>${iAmSetter ? ' (나)' : ''}</span>` : `<span class="hw-tname"><b>🔍 단어 숨바꼭질</b></span>`}
    <span class="hw-round">ROUND <em>${s.round}</em>${s.round === 2 ? '<i class="x2">점수 ×2</i>' : ''}</span>
    ${playing ? `<span class="hw-stages">${Array.from({ length: STAGES }, (_, i) => `<i class="${i + 1 < s.stage ? 'past' : i + 1 === s.stage ? 'on' : ''}">${i + 1}차</i>`).join('')}</span>` : ''}
    ${done ? '<span class="hw-tname">🏁 게임 끝</span>' : '<div class="hw-timer"><i></i><b></b></div>'}
  </div>`;

  // ── 힌트판: 1·2·3차 × (95.0~99.9 / 0.0~94.9) ──
  const chip = (h, idx) => {
    const k = `${turnKey}:${idx}`, fresh = !ui.seen.has(k);
    if (fresh) { ui.seen.add(k); if (!firstLook) freshHints.push(h); }
    return `<span class="hw-chip ${h.s >= STOP_SCORE ? 'top' : h.s >= 80 ? 'hot' : h.s >= 50 ? 'warm' : 'cold'} ${h.near ? 'near' : ''} ${fresh ? 'new' : ''}">
      <b>${esc(h.w)}</b><em>${fmt(h.s)}</em>${h.near ? '<i class="ai">🤖 AI</i>' : ''}${h.test ? '<i class="tst">테스트</i>' : ''}</span>`;
  };
  const cell = (st, hi) => {
    const list = hints.map((h, i) => [h, i]).filter(([h]) => h.stage === st && (hi ? h.s >= STOP_SCORE : h.s < STOP_SCORE));
    return `<div class="hw-cell ${hi ? 'hi' : 'lo'} ${playing && st === s.stage ? 'cur' : ''} ${playing && st > s.stage ? 'later' : ''}">${list.map(([h, i]) => chip(h, i)).join('')}</div>`;
  };
  const board = `<div class="hw-board">
    <div class="hw-lab"></div>${Array.from({ length: STAGES }, (_, i) => `<div class="hw-colh ${playing && i + 1 === s.stage ? 'cur' : ''}">${i + 1}차 힌트 <small>${playing ? `${stageCount(i + 1)}/${MAX_HINTS}` : ''}</small></div>`).join('')}
    <div class="hw-lab hi">99.9%<br>~95.0%</div>${Array.from({ length: STAGES }, (_, i) => cell(i + 1, true)).join('')}
    <div class="hw-lab">94.9%<br>~0.0%</div>${Array.from({ length: STAGES }, (_, i) => cell(i + 1, false)).join('')}
  </div>`;

  // ── 제시어 + 힌트 입력 (출제자만) / 다른 사람은 상태 한 줄 ──
  let ctl;
  if (iAmSetter && s.phase === 'hint') {
    ctl = `<form class="hw-ctl" data-form="hint">
      <span class="lbl red">제시어</span><span class="hw-word">${esc(sec?.hidden || '')}</span>
      <span class="lbl">힌트</span><input name="w" maxlength="8" autocomplete="off" placeholder="한글 명사 한 단어" enterkeyhint="send">
      <button class="btn primary">입력</button><button type="button" class="btn ghost" data-stop ${stageCount(s.stage) ? '' : 'disabled'}>힌트 그만</button>
    </form>`;
  } else if (iAmSetter) ctl = `<div class="hw-ctl msg"><span class="lbl red">제시어</span><span class="hw-word">${esc(sec?.hidden || '')}</span><span>${s.phase === 'guess' ? '🤔 다른 사람들이 정답을 고르는 중…' : ''}</span></div>`;
  else if (s.phase === 'hint') ctl = `<div class="hw-ctl msg">💡 <b>${nm(setter)}</b>님이 힌트를 내는 중… 힌트와 유사도를 보고 제시어를 추리하세요</div>`;
  else if (s.phase === 'guess') ctl = `<div class="hw-ctl msg">${sec?.guess ? `✅ 내 답 <b>${esc(sec.guess)}</b> · 다른 사람을 기다리는 중…` : '🎯 정답 입력 창에 답을 적어 주세요'}</div>`;
  else if (s.phase === 'result' && s.last) ctl = `<div class="hw-ctl rv wrong">❌ 오답! 아무도 못 맞혔어요 · 출제자 +${s.last.setterPts}점 <small>곧 ${s.stage + 1}차 힌트가 시작돼요</small></div>`;
  else if (s.phase === 'reveal' && s.last) {
    const L = s.last;
    ctl = `<div class="hw-ctl rv"><span>제시어 <b class="hw-word big">${esc(L.word || '')}</b></span><span>${L.right.length ? `🎉 ${L.right.map(nm).join(', ')} 정답! +${L.pts}점` : `😶 아무도 못 맞혔어요 · 출제자 +${L.setterPts}점`}</span></div>`;
  } else if (done) {
    const r = finalResult(s, players);
    ctl = `<div class="hw-ctl rv">🏆 ${r.ranking.filter((x) => x.place === 1).map((x) => nm(x.uid)).join(', ')} 1위!</div>`;
  } else ctl = `<div class="hw-ctl msg">✉️ ${s.phase === 'env' ? '봉투를 고르는 중…' : '제시어를 고르는 중…'}</div>`;

  // ── 참가자 프로필 (말풍선이 여기서 떠요) ──
  const answers = s.phase === 'reveal' || s.phase === 'result' ? s.last?.answers || {} : null;
  const people = `<div class="hw-people">${s.turnOrder.map((u) => `<div class="hw-pp ${u === setter && playing ? 'setter' : ''} ${u === me ? 'me' : ''}">
      <span class="hw-ppf">${face(u)}${s.phase === 'guess' && u !== setter && s.guessed?.[u] ? '<i class="ok">✓</i>' : ''}</span>
      <b>${nm(u)}</b>${u === setter && playing ? '<small class="tag">출제자</small>' : answers && u in answers ? `<span class="hw-ansbig ${answers[u] && s.last.right.includes(u) ? 'ok' : 'no'}">${answers[u] ? esc(answers[u]) : '안 냄'}<i>${s.last.right.includes(u) ? '⭕' : '❌'}</i></span>` : ''}
    </div>`).join('')}</div>`;
  const chat = `<form class="hw-chat" data-chat><span class="lbl">채팅</span><input maxlength="60" autocomplete="off" placeholder="말하면 내 프로필에 말풍선이 떠요" enterkeyhint="send"><button class="btn sm">보내기</button></form>`;

  // ── 오른쪽: 승점 순위 / 내 정보 ──
  const rank = [...s.order].sort((a, b) => s.scores[b] - s.scores[a]);
  const rankBox = `<div class="hw-rank"><div class="hw-rt">🏆 승점 순위</div>${rank.map((u) => `<div class="hw-rk ${u === me ? 'me' : ''}"><em>${1 + rank.filter((o) => s.scores[o] > s.scores[u]).length}</em>${faceNo(u)}<b>${nm(u)}</b><strong>${s.scores[u]}</strong></div>`).join('')}
    ${s.log?.length ? `<div class="hw-rt sm">📜 지난 제시어</div>${s.log.map((l) => `<div class="hw-lg"><span>${l.r}R ${nm(l.setter)}</span><b>${esc(l.word)}</b></div>`).join('')}` : ''}</div>`;
  const myEnv = s.envOf?.[me];
  const myWords = sec?.words || [];
  const meBox = `<div class="hw-me"><div class="hw-rt">🙋 내 정보</div>
    <div class="hw-me-h">${faceNo(me)}<b>${nm(me)}</b>${myEnv != null ? `<span class="hw-env-s">${envSvg(ENV_COLORS[myEnv][1])}${ENV_COLORS[myEnv][0]} 봉투</span>` : ''}</div>
    ${sec?.pick ? `<div class="hw-me-l">이번 제시어 <b class="hw-word">${esc(sec.pick)}</b></div>` : ''}
    <div class="hw-me-l">남은 단어</div>
    <div class="hw-left">${myWords.length ? myWords.map((w) => `<span class="${w === sec?.used && s.round === 2 ? 'used' : ''} ${w === sec?.pick ? 'now' : ''}">${esc(w)}</span>`).join('') : '<small>봉투를 고르면 보여요</small>'}</div>
  </div>`;

  const wrongs = s.wrongs || [];
  const wrongBox = `<div class="hw-wrong"><div class="hw-rt">❌ 오답 리스트 <small>${playing ? `${nm(setter)}의 제시어` : ''}</small></div>
    ${wrongs.length ? Array.from({ length: STAGES }, (_, i) => i + 1).filter((st) => wrongs.some((w) => w.stage === st)).map((st) => `<div class="hw-wl"><em>${st}차</em>${wrongs.filter((w) => w.stage === st).map((w) => `<span><b>${esc(w.w)}</b><small>${nm(w.u)}</small></span>`).join('')}</div>`).join('') : '<small class="hw-none">아직 오답이 없어요</small>'}</div>`;
  morph(el, `<div class="hw"><div class="hw-l">${top}${board}${ctl}${people}${chat}</div><div class="hw-r">${rankBox}${meBox}${wrongBox}</div></div>`);
  // 새 힌트: 소리 + (출제자 말고) 화면 가운데 크게
  freshHints.forEach((h, k) => setTimeout(() => { sfxHint(h.s); if (!iAmSetter) hintPop(h); }, k * 700));

  // ── 새 창 (body에 붙여요: 게임판의 흐림 효과 때문에 화면 기준으로 못 띄우는 문제) ──
  let pop = '';
  const myTurnEnv = s.phase === 'env' && s.turnOrder[s.envTurn] === me;
  if ((s.phase === 'env' || s.phase === 'pick') && !(sec?.pick)) {
    const taken = Object.fromEntries(Object.entries(s.envOf || {}).map(([u, i]) => [i, u]));
    const envPart = myEnv == null ? `
      <div class="hw-pt">✉️ 봉투 고르기 <small>선플레이어부터 차례로 · 남이 고른 봉투는 못 골라요</small></div>
      <div class="hw-eorder">${s.turnOrder.map((u, k) => `<span class="${k === s.envTurn ? 'on' : ''} ${s.envOf?.[u] != null ? 'done' : ''}">${k + 1}. ${faceNo(u)}${nm(u)}</span>`).join('')}</div>
      <div class="hw-envs">${ENV_COLORS.slice(0, ENVELOPES).map(([n, c], i) => `<button class="hw-env ${ui.envSel === i ? 'sel' : ''} ${taken[i] ? 'taken' : ''}" data-env="${i}" ${!myTurnEnv || taken[i] ? 'disabled' : ''}>${envSvg(c)}<small>${taken[i] ? nm(taken[i]) : n}</small></button>`).join('')}</div>
      ${myTurnEnv ? `<button class="btn primary block" data-envok ${ui.envSel == null || taken[ui.envSel] ? 'disabled' : ''}>${ui.envSel == null ? '봉투를 골라 주세요' : `${ENV_COLORS[ui.envSel][0]} 봉투로 확인`}</button>` : `<div class="hw-wait">⏳ ${nm(s.turnOrder[s.envTurn])}님이 봉투를 고르는 중…</div>`}` : '';
    const left = myWords.filter((w) => !(s.round === 2 && w === sec?.used));
    const wordPart = myEnv != null || s.round === 2 ? `
      <div class="hw-pt">${s.round === 1 ? `${myEnv != null ? `<span class="hw-penv">${envSvg(ENV_COLORS[myEnv][1])}</span>` : ''} 내 봉투 · 이번 라운드 제시어를 골라요` : '✉️ 2라운드 제시어 고르기 <small>점수 2배 · 1라운드 단어 빼고</small>'}</div>
      <div class="hw-cards">${left.map((w) => `<button class="hw-card ${ui.wordSel === w ? 'sel' : ''}" data-word="${esc(w)}">${esc(w)}</button>`).join('')}</div>
      <button class="btn primary block" data-wordok ${ui.wordSel && left.includes(ui.wordSel) ? '' : 'disabled'}>${ui.wordSel ? `'${esc(ui.wordSel)}'로 확인` : '제시어를 골라 주세요'}</button>
      <div class="hw-wait sm">제시어는 나만 알아요. 내가 출제자일 때 이 단어를 숨기면서 힌트를 내요.</div>` : '';
    pop = `<div class="hw-pop"><div class="hw-win">${envPart}${wordPart}<div class="hw-ptimer"><i></i></div></div></div>`;
  } else if ((s.phase === 'env' || s.phase === 'pick') && sec?.pick) {
    pop = `<div class="hw-pop"><div class="hw-win"><div class="hw-pt">✅ 준비 완료 <small>제시어: <b>${esc(sec.pick)}</b></small></div>
      <div class="hw-eorder">${s.turnOrder.map((u) => `<span class="${s.picked?.[u] ? 'done' : ''}">${faceNo(u)}${nm(u)} ${s.picked?.[u] ? '✓' : '…'}</span>`).join('')}</div>
      <div class="hw-wait">${s.phase === 'env' ? `⏳ ${nm(s.turnOrder[s.envTurn])}님이 봉투를 고르는 중…` : '⏳ 다른 사람들이 제시어를 고르는 중…'}</div><div class="hw-ptimer"><i></i></div></div></div>`;
  } else if (s.phase === 'guess' && setter !== me && !sec?.guess) {
    pop = `<div class="hw-pop low"><form class="hw-win guess" data-form="guess">
      <div class="hw-pt">🎯 정답 입력 <small>${nm(setter)}님의 제시어는? · 한 번만 · 맞히면 +${s.round}점</small></div>
      <div class="hw-gl">${hints.filter((h) => h.stage <= s.stage).sort((a, b) => b.s - a.s).slice(0, 6).map((h) => `<span>${esc(h.w)} <em>${fmt(h.s)}</em></span>`).join('')}</div>
      <div class="hw-gi"><input name="w" maxlength="8" autocomplete="off" placeholder="정답 단어" enterkeyhint="send"><button class="btn primary">제출</button></div>
      <div class="hw-ptimer"><i></i></div></form></div>`;
  }
  if (!ui.$pop || !ui.$pop.isConnected) { ui.$pop = document.createElement('div'); ui.$pop.className = 'hw-portal'; document.body.appendChild(ui.$pop); }
  const hadGuess = !!ui.$pop.querySelector('[data-form=guess]');
  morph(ui.$pop, pop);
  if (!hadGuess && ui.$pop.querySelector('[data-form=guess] input')) setTimeout(() => ui.$pop?.querySelector('[data-form=guess] input')?.focus(), 60);

  // ── 버튼·입력 ──
  ui.$pop.onclick = el.onclick = (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.env != null) { sfxClick(); ui.envSel = Number(b.dataset.env); draw(el, ctx); return; }
    if (b.matches('[data-envok]')) { sfxFlip(); const i = ui.envSel; ui.envSel = null; sendMove({ type: 'env', i }); return; }
    if (b.dataset.word != null) { sfxClick(); ui.wordSel = b.dataset.word; draw(el, ctx); return; }
    if (b.matches('[data-wordok]')) { sfxSubmit(); const w = ui.wordSel; ui.wordSel = null; sendMove({ type: 'pick', w }); return; }
    if (b.matches('[data-stop]')) { sfxClick(); sendMove({ type: 'stop' }); }
  };
  [...el.querySelectorAll('form[data-form]'), ...ui.$pop.querySelectorAll('form[data-form]')].forEach((f) => {
    f.onsubmit = (e) => {
      e.preventDefault();
      const inp = f.querySelector('input'), w = inp.value.trim();
      if (!w) return;
      sfxSubmit(); inp.value = '';
      sendMove({ type: f.dataset.form, w }, { onError: () => { inp.value = w; } });
    };
  });
  const $chat = el.querySelector('form[data-chat]');
  if ($chat) $chat.onsubmit = (e) => { e.preventDefault(); const inp = $chat.querySelector('input'); const t = inp.value.trim(); if (!t) return; inp.value = ''; ctx.chat?.(t); };

  // ── 남은 시간 + 시간이 다 되면 tick (서버가 확인) ──
  clearInterval(ui.timer); clearTimeout(ui.tickTimer);
  if (!done && s.deadline) {
    const total = PHASE_MS[s.phase] || 60000;
    const paint = () => {
      if (!el.isConnected) { clearInterval(ui.timer); clearTimeout(ui.tickTimer); ui.$pop?.remove(); ui.$pop = null; return; }
      const left = Math.max(0, s.deadline - Date.now()), pct = `${(left / total) * 100}%`;
      const $t = el.querySelector('.hw-timer');
      if ($t) { $t.querySelector('i').style.width = pct; $t.querySelector('b').textContent = `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`; $t.classList.toggle('low', left < 15000); }
      ui.$pop?.querySelectorAll('.hw-ptimer i').forEach((i) => { i.style.width = pct; });
    };
    paint(); ui.timer = setInterval(paint, 500);
    const fire = () => { sendMove({ type: 'tick' }, { silent: true }); ui.tickTimer = setTimeout(fire, 4000 + Math.random() * 2000); };
    ui.tickTimer = setTimeout(fire, Math.max(0, s.deadline - Date.now()) + 500 + Math.random() * 800);
  } else if (done) { ui.$pop?.remove(); ui.$pop = null; }

  // ── 알림 ──
  const key = `${s.round}:${s.ti}:${s.stage}:${s.phase}`;
  if (key !== ui.flashed) {
    ui.flashed = key;
    if (s.phase === 'result') { sfxWrong(); bigFlash(`❌ 오답!<small>아무도 못 맞혔어요 · 출제자 +${s.last?.setterPts || 0}점 · 곧 ${s.stage + 1}차 힌트</small>`, 2200, 'sx-note'); }
    else if (s.phase === 'hint' && s.stage > 1) bigFlash(`💡 ${s.stage}차 힌트<small>${iAmSetter ? '새 힌트를 내 주세요' : '새 힌트를 기다려요'}</small>`, 1400, 'sx-note');
    else if (s.phase === 'hint' && s.stage === 1) bigFlash(`🔍 ${nm(setter)} 출제${iAmSetter ? ' (나)' : ''}<small>${iAmSetter ? '내 제시어를 숨기면서 힌트를 내요' : '힌트로 제시어를 추리해요'}</small>`, 1600, 'sx-note');
    else if (s.phase === 'guess') { sfxGuessTime(); bigFlash(`🎯 정답 시간!<small>${iAmSetter ? '다른 사람들이 답을 내요' : '정답 입력 창에 답을 적어요'}</small>`, 1300, 'sx-note'); }
    else if (s.phase === 'reveal' && s.last?.word) {
      if (s.last.right.length) sfxCorrect(); else { sfxWrong(); setTimeout(sfxRevealWord, 700); }
      bigFlash(`${s.last.right.length ? '⭕ 정답!' : '❌ 오답!'} 제시어: ${esc(s.last.word)}<small>${s.last.right.length ? `${s.last.right.map(nm).join(', ')} 정답 +${s.last.pts}점` : `아무도 못 맞혔어요 · 출제자 +${s.last.setterPts}점`}</small>`, 2400, 'sx-note');
    }
    else if (s.phase === 'pick' && s.round === 2) bigFlash('2라운드!<small>점수 2배 · 남은 단어 중 제시어를 골라요</small>', 1800, 'sx-note');
  }
}

const RULES_TEXT = [
  '색깔 봉투 8개(단어 5개씩) 중 하나를 <b>선플레이어부터 차례로</b> 골라요. 남이 고른 봉투는 못 골라요.',
  '내 봉투의 단어 5개 중 하나를 <b>제시어</b>로 골라요. 2라운드는 남은 4개 중에서 골라요.',
  '라운드마다 모두 한 번씩 출제자가 돼요. 출제자는 한글 명사 <b>힌트</b>를 한 차에 최대 10개 내고, 힌트마다 AI가 매긴 제시어와의 <b>유사도(0.0~100.0)</b>가 공개돼요.',
  'AI는 의미적 거리(사전적 뜻·개념이 겹치는 정도) · 문맥적 공생(같은 문장·맥락에 함께 나오는 정도) · 관계적 구조(동의어·상위어·부분 등 관계)를 종합해 유사도를 매겨요.',
  `유사도 <b>${STOP_SCORE}.0 이상</b>이 나오면 힌트는 바로 끝나요. ${STOP_SCORE} 이상 없이 끝나면 AI가 제시어와 가장 가까운 단어(${STOP_SCORE} 이상) 하나를 공개해요.`,
  '다른 사람들은 정답 입력 창에 답을 하나씩 내요. 맞힌 사람은 <b>+1점</b>이고 그 출제자의 차례가 끝나요.',
  '아무도 못 맞히면 출제자가 <b>1차 1점 · 2차 2점 · 3차 3점</b>을 받고 다음 차로 (최대 3차).',
  '<b>2라운드는 모든 점수 2배!</b> 시간 안에 힌트를 하나도 안 내거나 답을 안 내면 -1점.',
  '승점이 가장 높은 사람이 1위!',
];

export default {
  id: 'hiddenword',
  name: '단어 숨바꼭질',
  emoji: '🔍',
  category: 'genius',
  minPlayers: MIN_P,
  maxPlayers: MAX_P,
  duration: '20~40분',
  rewards: rewardsFor(MAX_P),
  rewardLabel: '1위 = 인원수만큼',
  description: 'AI 유사도로 내 단어는 숨기고 남의 단어는 맞혀라',
  rules: [
    ...RULES_TEXT.map((r) => r.replace(/<\/?b>/g, '')),
    '인장: 1위는 인원수만큼, 그다음부터 1개씩 줄어요',
  ],
  serverMoves: true,
  setup(players) {
    return { phase: 'deal', order: players.map((p) => p.uid) };
  },
  move() { throw new Error('단어 숨바꼭질은 서버가 진행해요'); },
  render(el, ctx0) {
    if (ctx0.state.phase === 'deal') { clearInterval(ui.timer); clearTimeout(ui.tickTimer); ui.$pop?.remove(); ui.$pop = null; ui.seen.clear(); dealing(el, ctx0, '✉️ 봉투를 준비하는 중…'); return; }
    draw(el, ctx0);
  },
};
export { finalResult };
