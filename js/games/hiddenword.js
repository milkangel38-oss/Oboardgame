// 히든 워드 — 화면 (진행은 서버: hiddenword-core.js)
// 위: 라운드·출제자·차·남은 시간 / 가운데: 힌트 보드(유사도 막대) / 오른쪽: 승점판 / 아래: 내 할 일(고르기·힌트·추리)
import { morph } from './morph.js';
import { dealing } from './server-deal.js';
import { faceHtml } from './face.js';
import { bigFlash } from './turn-alert.js';
import { sfxClick, sfxFlip } from '../sound.js';
import { MIN_P, MAX_P, MAX_HINTS, STOP_SCORE, STAGES, PICK_MS, HINT_MS, GUESS_MS, REVEAL_MS, rewardsFor, finalResult } from './hiddenword-core.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ui = { timer: 0, tickTimer: 0, key: '', flashed: '' };
const PHASE_MS = { pick: PICK_MS, hint: HINT_MS, guess: GUESS_MS, reveal: REVEAL_MS };
const band = (v) => (v >= STOP_SCORE ? 'top' : v >= 80 ? 'hot' : v >= 50 ? 'warm' : v >= 20 ? 'cool' : 'cold');

function draw(el, ctx) {
  const { state: s, me, players, sendMove } = ctx;
  const sec = ctx.secret && (ctx.secret.round === s.round || s.phase === 'done') ? ctx.secret : null;
  const nm = (u) => esc(players[u]?.name || '?');
  const face = (u) => faceHtml({ ...players[u], uid: u });
  const done = s.phase === 'done';
  const setter = s.turnOrder?.[s.ti];
  const iAmSetter = setter === me;
  const stageHints = (s.hints || []).filter((h) => h.stage === s.stage && !h.near);
  const best = Math.max(0, ...(s.hints || []).map((h) => h.s));
  const myHidden = sec?.hidden;

  // ── 위: 머리줄 ──
  const head = `<div class="hw-head">
    <div class="hw-title"><b>🔍 히든 워드</b><span class="hw-rd">ROUND <em>${s.round}</em>/2${s.round === 2 ? ' <i class="x2">점수 ×2</i>' : ''}</span></div>
    ${done ? '<div class="hw-ph">🏁 게임 끝</div>' : s.phase === 'pick' ? `<div class="hw-ph">✉️ ${s.round}라운드 히든 워드 고르기</div>`
      : `<div class="hw-setter">${face(setter)}<span>출제자 <b>${nm(setter)}</b>${iAmSetter ? ' (나)' : ''}</span></div>
         <div class="hw-stages">${Array.from({ length: STAGES }, (_, i) => `<i class="${i + 1 < s.stage ? 'past' : i + 1 === s.stage ? 'on' : ''}">${i + 1}차</i>`).join('')}</div>`}
    ${done ? '' : `<div class="hw-timer"><i style="width:0%"></i><b></b></div>`}
  </div>`;

  // ── 가운데: 힌트 보드 ──
  const hintRow = (h) => `<div class="hw-h ${band(h.s)} ${h.near ? 'near' : ''}">
    <span class="w">${esc(h.w)}${h.near ? '<i class="ai">🤖 AI 공개</i>' : ''}${h.test ? '<i class="tst">테스트</i>' : ''}</span>
    <span class="bar"><i style="width:${h.s}%"></i></span>
    <b class="n">${h.s}${h.s >= STOP_SCORE ? ' 🎯' : ''}</b>
  </div>`;
  const stagesShown = s.phase === 'pick' || done ? [] : Array.from({ length: s.stage }, (_, i) => i + 1);
  const board = `<div class="hw-board">
    <div class="hw-secret">${s.phase === 'pick' || done ? '' : iAmSetter && myHidden ? `내 히든 워드 <b>${esc(myHidden)}</b> <small>숨겨야 해요!</small>` : s.phase === 'reveal' && s.last?.word ? `히든 워드는 <b class="rv">${esc(s.last.word)}</b>` : `<b class="q">? ? ?</b> <small>${nm(setter)}의 히든 워드</small>`}</div>
    ${stagesShown.length ? stagesShown.slice().reverse().map((st) => {
      const hs = (s.hints || []).filter((h) => h.stage === st);
      return `<div class="hw-stg"><div class="hw-stg-t">${st}차 힌트 <small>${hs.filter((h) => !h.near).length}/${MAX_HINTS}</small></div>
        ${hs.length ? hs.map(hintRow).join('') : `<div class="hw-empty">${st === s.stage && s.phase === 'hint' ? (iAmSetter ? '히든 워드와 가까운 한글 명사를 힌트로 내 보세요' : '출제자가 힌트를 고르는 중…') : '힌트 없음'}</div>`}</div>`;
    }).join('') : ''}
    ${s.phase === 'pick' ? pickArea() : ''}
    ${done ? doneArea() : ''}
    ${(s.hints || []).some((h) => h.test) ? '<div class="hw-test">⚠️ 테스트 점수예요 (AI 키가 없을 때 쓰는 흉내 점수)</div>' : ''}
  </div>`;

  function pickArea() {
    const words = sec?.words || [];
    return `<div class="hw-pick">
      <div class="hw-pick-t">✉️ 내 봉투 · ${s.round === 1 ? '1라운드에 숨길 단어 하나를 골라요' : '2라운드에 숨길 단어 (1라운드 단어 빼고)'}</div>
      <div class="hw-cards">${words.map((w) => { const used = s.round === 2 && sec?.used === w; return `<button class="hw-card ${sec?.pick === w ? 'on' : ''} ${used ? 'used' : ''}" data-pick="${esc(w)}" ${used || sec?.pick ? 'disabled' : ''}>${esc(w)}${used ? '<small>1R 사용</small>' : ''}</button>`; }).join('')}</div>
      <div class="hw-who">${s.order.map((u) => `<span class="${s.picked?.[u] ? 'ok' : ''}">${face(u)}${s.picked?.[u] ? '✓' : '…'}</span>`).join('')}</div>
    </div>`;
  }
  function doneArea() {
    const r = finalResult(s, players);
    return `<div class="hw-done"><div class="hw-pick-t">🏁 최종 순위</div>${r.ranking.map((x) => `<div class="hw-fr"><em>${x.place}위</em>${face(x.uid)}<b>${nm(x.uid)}</b><span>${x.score}점</span><i>인장 ${x.garnets}</i></div>`).join('')}
      <div class="hw-words">${s.order.map((u) => `<div><b>${nm(u)}</b> ${(s.allWords?.[u] || []).map((w) => `<span>${esc(w)}</span>`).join('')}</div>`).join('')}</div></div>`;
  }

  // ── 오른쪽: 승점판 ──
  const rank = [...s.order].sort((a, b) => s.scores[b] - s.scores[a]);
  const side = `<div class="hw-side"><div class="hw-side-t">🏆 승점</div>
    ${rank.map((u) => `<div class="hw-p ${u === setter && !done && s.phase !== 'pick' ? 'setter' : ''} ${u === me ? 'me' : ''}">${face(u)}<b>${nm(u)}</b>
      ${s.phase === 'guess' && u !== setter ? `<i class="st">${s.guessed?.[u] ? '✓' : '…'}</i>` : ''}${u === setter && !done && s.phase !== 'pick' ? '<i class="st">출제</i>' : ''}<strong>${s.scores[u]}</strong></div>`).join('')}
    ${s.log?.length ? `<div class="hw-side-t sm">📜 지난 히든 워드</div>${s.log.map((l) => `<div class="hw-lg"><span>${l.r}R ${nm(l.setter)}</span><b>${esc(l.word)}</b><small>${l.right.length ? `${l.stage}차 ${l.right.map(nm).join('·')} 정답` : '아무도 못 맞힘'}</small></div>`).join('')}` : ''}
  </div>`;

  // ── 아래: 내 할 일 ──
  let act = '';
  if (s.phase === 'hint' && iAmSetter) {
    act = `<form class="hw-act" data-form="hint"><span class="lbl">💡 힌트</span><input name="w" maxlength="8" autocomplete="off" placeholder="한글 명사 한 단어" enterkeyhint="send"><button class="btn primary">내기</button>
      <button type="button" class="btn ghost" data-stop ${stageHints.length ? '' : 'disabled'}>힌트 그만 (${stageHints.length}/${MAX_HINTS})</button></form>
      <div class="hw-tip">${STOP_SCORE} 이상이 나오면 바로 추리로 넘어가요. ${STOP_SCORE} 이상 없이 끝나면 AI가 아주 가까운 단어(90~94) 하나를 공개해요.</div>`;
  } else if (s.phase === 'guess' && !iAmSetter) {
    act = sec?.guess ? `<div class="hw-act wait">✅ 내 답 <b>${esc(sec.guess)}</b> · 다른 사람을 기다리는 중…</div>`
      : `<form class="hw-act" data-form="guess"><span class="lbl">🎯 정답</span><input name="w" maxlength="8" autocomplete="off" placeholder="${nm(setter)}의 히든 워드는?" enterkeyhint="send"><button class="btn primary">제출</button></form>
        <div class="hw-tip">한 번만 낼 수 있어요. 맞히면 +${s.round}점, 시간 안에 안 내면 -1점.</div>`;
  } else if (s.phase === 'guess') act = '<div class="hw-act wait">🤔 다른 사람들이 답을 고르는 중…</div>';
  else if (s.phase === 'hint') act = `<div class="hw-act wait">💡 ${nm(setter)}님이 힌트를 내는 중… 힌트와 유사도를 보고 히든 워드를 추리하세요</div>`;
  else if (s.phase === 'reveal' && s.last) {
    const L = s.last;
    act = `<div class="hw-act rv">${L.right.length ? `🎉 <b>${L.right.map(nm).join(', ')}</b> 정답! +${L.pts}점` : `😶 아무도 못 맞혔어요 · 출제자 +${L.setterPts}점`}
      <span class="ans">${Object.entries(L.answers || {}).map(([u, a]) => `<i class="${a && L.word && a === L.word ? 'ok' : ''}">${nm(u)}: ${a ? esc(a) : '(안 냄 -1)'}</i>`).join('')}</span></div>`;
  }

  morph(el, `<div class="hw">${head}<div class="hw-mid">${board}${side}</div>${act}</div>`);

  // 버튼·입력
  el.onclick = (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.pick) { sfxClick(); sendMove({ type: 'pick', w: b.dataset.pick }); return; }
    if (b.matches('[data-stop]')) { sfxClick(); sendMove({ type: 'stop' }); }
  };
  el.querySelectorAll('form[data-form]').forEach((f) => {
    f.onsubmit = (e) => {
      e.preventDefault();
      const inp = f.querySelector('input'), w = inp.value.trim();
      if (!w) return;
      sfxClick(); inp.value = '';
      sendMove({ type: f.dataset.form, w }, { onError: () => { inp.value = w; } });
    };
  });

  // 남은 시간 막대 + 시간이 다 되면 tick (서버가 확인)
  clearInterval(ui.timer); clearTimeout(ui.tickTimer);
  if (!done && s.deadline) {
    const total = PHASE_MS[s.phase] || 60000;
    const paint = () => {
      if (!el.isConnected) { clearInterval(ui.timer); return; }
      const left = Math.max(0, s.deadline - Date.now());
      const $t = el.querySelector('.hw-timer');
      if ($t) { $t.querySelector('i').style.width = `${(left / total) * 100}%`; $t.querySelector('b').textContent = `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`; $t.classList.toggle('low', left < 15000); }
    };
    paint(); ui.timer = setInterval(paint, 500);
    const fire = () => { sendMove({ type: 'tick' }, { silent: true }); ui.tickTimer = setTimeout(fire, 4000 + Math.random() * 2000); };
    ui.tickTimer = setTimeout(fire, Math.max(0, s.deadline - Date.now()) + 500 + Math.random() * 800);
  }

  // 알림
  const key = `${s.round}:${s.ti}:${s.stage}:${s.phase}`;
  if (key !== ui.flashed) {
    ui.flashed = key;
    if (s.phase === 'hint' && s.stage > 1 && s.last && !s.last.end) bigFlash(`😶 아무도 못 맞혔어요<small>출제자 +${s.last.setterPts}점 · ${s.stage}차 힌트로!</small>`, 2000, 'sx-note');
    else if (s.phase === 'hint' && s.stage === 1) bigFlash(`🔍 ${nm(setter)} 출제<small>${iAmSetter ? '내 히든 워드를 숨기면서 힌트를 내요' : '힌트로 히든 워드를 추리해요'}</small>`, 1600, 'sx-note');
    else if (s.phase === 'guess') { sfxFlip(); bigFlash(`🎯 추리 시간!<small>${iAmSetter ? '다른 사람들이 답을 내요' : '히든 워드를 맞혀 보세요'}</small>`, 1400, 'sx-note'); }
    else if (s.phase === 'reveal' && s.last?.word) bigFlash(`히든 워드: ${esc(s.last.word)}<small>${s.last.right.length ? '정답자가 나왔어요!' : '아무도 못 맞혔어요'}</small>`, 2200, 'sx-note');
    else if (s.phase === 'pick' && s.round === 2) bigFlash('2라운드!<small>점수 2배 · 남은 4개 중 히든 워드를 골라요</small>', 1800, 'sx-note');
  }
  void best;
}

const RULES_TEXT = [
  '각자 봉투에 든 단어 5개 중 하나를 <b>히든 워드</b>로 골라요. 2라운드는 남은 4개 중에서 골라요.',
  '라운드마다 모두 한 번씩 출제자가 돼요. 출제자는 한글 명사 <b>힌트</b>를 한 차에 최대 10개 내고, 힌트마다 AI가 매긴 히든 워드와의 <b>유사도(0~100)</b>가 공개돼요.',
  `유사도 <b>${STOP_SCORE} 이상</b>이 나오면 힌트는 바로 끝나요. ${STOP_SCORE} 이상 없이 끝나면 AI가 히든 워드와 아주 가까운 단어 하나를 공개해요.`,
  '다른 사람들은 답을 하나씩 내요. 맞힌 사람은 <b>+1점</b>이고 그 출제자의 차례가 끝나요.',
  '아무도 못 맞히면 출제자가 <b>1차 1점 · 2차 2점 · 3차 3점</b>을 받고 다음 차로 (최대 3차).',
  '<b>2라운드는 모든 점수 2배!</b> 시간 안에 힌트를 하나도 안 내거나 답을 안 내면 -1점.',
  '승점이 가장 높은 사람이 1위!',
];

export default {
  id: 'hiddenword',
  name: '히든 워드',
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
  move() { throw new Error('히든 워드는 서버가 진행해요'); },
  render(el, ctx0) {
    if (ctx0.state.phase === 'deal') { clearInterval(ui.timer); clearTimeout(ui.tickTimer); dealing(el, ctx0, '✉️ 봉투를 나눠 주는 중…'); return; }
    draw(el, ctx0);
  },
};
export { finalResult };
