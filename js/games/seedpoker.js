// 더 지니어스: 시드포커 (6~7명)
// - 1~15 숫자카드, 각자 칩 20개
// - 라운드 시작: 카드 한 장씩 비공개로 받고, 더미 맨 위 1장을 뒤집어 첫 시드카드
// - 선부터 차례로 [카드 받기: 1장 더 받고 둘 중 하나 공개해서 버리기] 또는 [시드 추가: 더미에서 1장 뒤집어 시드에 추가]
//   시드는 높은 3장만 남김
// - 베팅: 모두 기본 1개, 선부터 차례로 포기 또는 1~3개 베팅 → 끝나면 모두 가장 큰 베팅에 맞춰 칩 추가
// - 승부: 베팅한 사람 카드 공개 → 가장 낮은 카드부터 가장 높은 시드를 차례로 더함 → 합이 가장 큰 사람이 판돈 획득
// - 10라운드 후 칩 순위로 인장 1등 3, 2등 2, 3등 1
import { turnAlert, bigFlash } from './turn-alert.js';
let firstShown = '';
let revealSeen = '';
const spChat = { draft: '', focus: false };
import { GARNET } from '../profile.js';
import { personHtml } from './face.js';
import { sfxCoins, sfxFlip } from '../sound.js';

const SEAT_COLORS = ['#ff4f6e', '#3d7bff', '#3ddc84', '#ffb02e', '#b26bff', '#2ee6d6', '#ff8ad8'];

const START_CHIPS = 20;
const ROUNDS = 10;
const MAX_BET = 3;
const ACTION_MS = 25000;
const BET_MS = 20000;
const REVEAL_MS = 8000;
const REWARDS = [3, 2, 1];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

function newRound(state, roundNo, now) {
  const n = state.order.length;
  const s0 = (roundNo - 1) % n; // 선 플레이어가 라운드마다 돌아가요
  const turnOrder = [...state.order.slice(s0), ...state.order.slice(0, s0)];
  const deck = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  const hands = {};
  turnOrder.forEach((u) => (hands[u] = deck.pop()));
  const first = deck.pop();
  return {
    ...state, round: roundNo, phase: 'action', turnOrder, turnIdx: 0, turnDeadline: now + ACTION_MS,
    deck, hands, seeds: [first], table: [{ card: first, kind: 'seed', by: '' }],
    pending: null, actions: {}, bets: {}, pot: 0, base: {}, last: null, revealUntil: 0,
  };
}

const cur = (s) => s.turnOrder[s.turnIdx];

function addSeed(state, uid) {
  const deck = [...state.deck];
  const card = deck.pop();
  let seeds = [...state.seeds, card].sort((a, b) => b - a);
  const table = [...state.table, { card, kind: 'seed', by: uid }];
  if (seeds.length > 3) {
    const dropped = seeds.slice(3);
    seeds = seeds.slice(0, 3);
    dropped.forEach((d) => table.push({ card: d, kind: 'burned', by: '' }));
  }
  return { ...state, deck, seeds, table, actions: { ...state.actions, [uid]: 'seed' } };
}

function startBet(state, now) {
  const chips = { ...state.chips };
  const base = {};
  const bets = {};
  let pot = state.carry || 0;
  state.turnOrder.forEach((u) => {
    if (chips[u] >= 1) { chips[u] -= 1; pot += 1; base[u] = true; } else bets[u] = 'fold'; // 칩이 없으면 자동 포기
  });
  const next = { ...state, phase: 'bet', chips, base, bets, pot, carry: 0, turnIdx: -1, pending: null };
  return nextBetter(next, now);
}

function nextBetter(state, now) {
  for (let i = state.turnIdx + 1; i < state.turnOrder.length; i++) {
    const u = state.turnOrder[i];
    if (state.bets[u] === undefined) {
      // 걸 칩이 없거나, 앞 사람만큼 걸 칩이 모자라면 자동 포기
      if (state.chips[u] <= 0 || state.chips[u] < minBet(state)) { state = { ...state, bets: { ...state.bets, [u]: 'fold' } }; continue; }
      return { ...state, turnIdx: i, turnDeadline: now + BET_MS };
    }
  }
  return resolve(state, now);
}

function nextAction(state, now) {
  const turnIdx = state.turnIdx + 1;
  if (turnIdx >= state.turnOrder.length) return startBet(state, now);
  return { ...state, turnIdx, turnDeadline: now + ACTION_MS, pending: null };
}

// 승부: 가장 낮은 카드부터 가장 높은 시드를 차례로 더해요
export function showdown(bettors, hands, seeds) {
  const sortedSeeds = [...seeds].sort((a, b) => b - a);
  const byCard = [...bettors].sort((a, b) => hands[a] - hands[b]);
  const rows = byCard.map((u, i) => ({ uid: u, card: hands[u], seed: sortedSeeds[i] || 0, total: hands[u] + (sortedSeeds[i] || 0) }));
  const best = Math.max(...rows.map((r) => r.total));
  return { rows, winners: rows.filter((r) => r.total === best).map((r) => r.uid), best };
}

function resolve(state, now) {
  const chips = { ...state.chips };
  const bets = { ...state.bets };
  let pot = state.pot;
  // 베팅이 끝나면 모두 가장 큰 베팅에 맞춰 칩을 더 내요. 모자라면 포기(낸 칩은 판돈에 남아요)
  const top = Math.max(0, ...Object.values(bets).filter((b) => typeof b === 'number'));
  const topups = [];
  state.turnOrder.forEach((u) => {
    const b = bets[u];
    if (typeof b !== 'number' || b >= top) return;
    const need = top - b;
    if (chips[u] >= need) { chips[u] -= need; pot += need; bets[u] = top; topups.push({ uid: u, add: need }); }
    else { bets[u] = 'fold'; topups.push({ uid: u, add: 0, fold: true }); }
  });
  state = { ...state, bets, pot };
  const bettors = state.turnOrder.filter((u) => typeof state.bets[u] === 'number');
  let carry = 0;
  let last;
  if (!bettors.length) {
    // 모두 포기 → 기본 베팅 돌려주기
    let refunded = 0;
    Object.keys(state.base).forEach((u) => { chips[u] += 1; refunded += 1; });
    carry = state.pot - refunded;
    last = { rows: [], winners: [], pot: state.pot, share: 0, carry, allFold: true, topups };
  } else {
    const { rows, winners } = showdown(bettors, state.hands, state.seeds);
    const share = Math.floor(state.pot / winners.length);
    winners.forEach((u) => (chips[u] += share));
    carry = state.pot - share * winners.length;
    last = { rows, winners, pot: state.pot, share, carry, allFold: false, topups, top };
  }
  return { ...state, chips, carry, pot: 0, phase: 'reveal', revealUntil: now + REVEAL_MS, last, turnIdx: -1 };
}

export function rank(order, chips) {
  return order
    .map((uid) => ({ uid, score: chips[uid] }))
    .sort((a, b) => b.score - a.score)
    .map((r, _, all) => {
      const place = 1 + all.filter((o) => o.score > r.score).length;
      return { ...r, place, garnets: REWARDS[place - 1] || 0 };
    });
}

// 앞서 베팅한 사람들 중 가장 큰 금액 이상으로만 걸 수 있어요
// 칩을 실제 개수만큼 쌓아요: 10개씩 한 기둥
function chipStack(n) {
  const cols = [];
  for (let i = 0; i < n; i += 10) cols.push(Math.min(10, n - i));
  return cols.map((k) => `<span class="sp-col">${'<i class="sp-chip"></i>'.repeat(k)}</span>`).join('') || '<span class="sp-empty">없음</span>';
}

// 카드를 내거나 칩을 걸면 그 자리에서 테이블 가운데로 날아가요
let fx = { key: '', table: 0, bets: {} };
function flyEffects(el, state, code, me) {
  const key = `${code}:${state.round}`;
  const prev = fx.key === key ? fx : { table: state.table.length, bets: { ...state.bets } };
  const $t = el.querySelector('.sp-table');
  const from = (u) => el.querySelector(`.sp-seat[data-u="${CSS.escape(u)}"] .sp-body`);
  const shoot = (u, html, target) => {
    const a = from(u), b = el.querySelector(target);
    if (!a || !b || !$t) return;
    const T = $t.getBoundingClientRect(), A = a.getBoundingClientRect(), B = b.getBoundingClientRect();
    const f = document.createElement('div');
    f.className = 'sp-fly'; f.innerHTML = html;
    f.style.left = `${A.left - T.left + A.width / 2}px`; f.style.top = `${A.top - T.top + A.height / 2}px`;
    $t.appendChild(f);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      f.style.transform = `translate(${B.left + B.width / 2 - A.left - A.width / 2}px, ${B.top + B.height / 2 - A.top - A.height / 2}px) rotate(${u.length % 2 ? 8 : -8}deg)`;
      f.style.opacity = '.2';
    }));
    setTimeout(() => f.remove(), 750);
  };
  state.table.slice(prev.table).forEach((t) => {
    if (t.by && (t.kind === 'discard' || t.kind === 'seed')) shoot(t.by, cardHtml(t.card, t.kind === 'seed' ? 'seed' : 'open'), t.kind === 'seed' ? '.sp-seeds' : '.sp-seen, .sp-seeds');
  });
  Object.entries(state.bets || {}).forEach(([u, b]) => {
    if (typeof b === 'number' && prev.bets[u] !== b) { shoot(u, '<i class="sp-coin big"></i>'.repeat(Math.min(3, b)), '.sp-pot'); if (fx.key === key && u !== me) sfxCoins(2 + Math.min(3, b), 0.35); }
  });
  fx = { key, table: state.table.length, bets: { ...state.bets } };
}

// 가운데 알림창: 모두에게 같은 내용을 잠깐 보여주고 사라져요 (라운드마다 한 번)
let noticeKey = '';
function carryNotice(key, { why, n }) {
  if (typeof document === 'undefined' || noticeKey === key) return;
  noticeKey = key;
  const box = document.createElement('div');
  box.className = 'sp-notice';
  box.innerHTML = `<b>이월 <i class="sp-coin"></i>${n}개</b><span>${esc(why)}</span><small>다음 라운드 판돈에 더해져요</small>`;
  document.body.appendChild(box);
  setTimeout(() => box.classList.add('out'), 3600);
  setTimeout(() => box.remove(), 4200);
}

export const minBet = (state) => Math.max(1, ...Object.values(state.bets || {}).filter((b) => typeof b === 'number'));

// 카드: 숫자만큼 인장 (11~15는 큰 인장 + 작은 인장 n-11개)
// 카드 위 인장은 검정색
// 카드 위 무늬: 검은 보석(가넷 모양) — 직접 그린 작은 그림
const GEM = `<svg viewBox="0 0 20 20"><path d="M10 1.5 17.5 7 10 18.5 2.5 7Z" fill="#2b2b33"/><path d="M10 1.5 13.6 7H6.4Z" fill="#6b6b76"/><path d="M2.5 7H6.4L10 18.5Z" fill="#3c3c46"/><path d="M17.5 7H13.6L10 18.5Z" fill="#0b0b0f"/><path d="M6.4 7H13.6L10 18.5Z" fill="#1d1d24"/><path d="M10 1.5 6.4 7 2.5 7Z" fill="#a4a4b0"/><path d="M10 1.5 13.6 7 17.5 7Z" fill="#4a4a55"/><path d="M7.2 4.2 8.6 3.1" stroke="#cfcfd8" stroke-width=".9" stroke-linecap="round"/></svg>`;
const SP_PIPS = {
  1: [[25, 35]], 2: [[25, 20], [25, 50]], 3: [[25, 18], [25, 35], [25, 52]],
  4: [[17, 20], [33, 20], [17, 50], [33, 50]], 5: [[17, 20], [33, 20], [25, 35], [17, 50], [33, 50]],
  6: [[17, 18], [33, 18], [17, 35], [33, 35], [17, 52], [33, 52]],
  7: [[17, 18], [33, 18], [25, 26.5], [17, 35], [33, 35], [17, 52], [33, 52]],
  8: [[17, 18], [33, 18], [25, 26.5], [17, 35], [33, 35], [25, 43.5], [17, 52], [33, 52]],
  9: [[17, 16], [33, 16], [17, 28], [33, 28], [25, 35], [17, 42], [33, 42], [17, 54], [33, 54]],
  10: [[17, 16], [33, 16], [25, 22], [17, 28], [33, 28], [17, 42], [33, 42], [25, 48], [17, 54], [33, 54]],
};
const SMALL_AROUND = [[10, 35], [40, 35], [25, 16], [25, 54]];
const gem = (x, y, w) => `<svg x="${x - w / 2}" y="${y - w / 2}" width="${w}" height="${w}" viewBox="0 0 20 20">${GEM.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`;
function faceSvg(n) {
  let mid;
  if (n <= 10) mid = SP_PIPS[n].map(([x, y]) => gem(x, y, n >= 7 ? 9 : 10)).join('');
  else mid = gem(25, 35, 19) + SMALL_AROUND.slice(0, n - 11).map(([x, y]) => gem(x, y, 8)).join('');
  const corner = `<text x="5.5" y="10" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="${n > 9 ? 7.2 : 8.5}" letter-spacing="${n > 9 ? -0.5 : 0}" fill="#15151a">${n}</text>`;
  return `<svg viewBox="0 0 50 70" class="sp-face">${mid}${corner}<g transform="rotate(180 25 35)">${corner}</g></svg>`;
}
const TRASH_ICON = `<svg class="sp-trash" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6l1 2h4v2H4V5h4z" fill="#cfd3dc"/><path d="M5.5 8h13l-1.2 12.2A2 2 0 0 1 15.3 22H8.7a2 2 0 0 1-2-1.8z" fill="#9aa1ae"/><path d="M9.5 11v8M12 11v8M14.5 11v8" stroke="#5c6370" stroke-width="1.4" stroke-linecap="round"/></svg>`;
export const cardHtml = (n, cls = '') => `<span class="sp-card ${cls} ${n == null ? 'back' : ''}">${n == null ? '' : faceSvg(n)}</span>`;

export default {
  id: 'seedpoker',
  name: '서포트 포커',
  emoji: '🃏',
  category: 'genius',
  minPlayers: 6,
  maxPlayers: 7,
  duration: '20~30분',
  rewards: REWARDS,
  description: '낮은 카드에 높은 시드! 심리 베팅',
  rules: [
    `1~15 숫자카드로 진행하고, 모두 칩 ${START_CHIPS}개로 시작해요. 총 ${ROUNDS}라운드, 선은 라운드마다 돌아가요.`,
    '라운드가 시작되면 각자 카드 1장을 몰래 받고, 더미 맨 위 1장이 첫 번째 시드카드로 공개돼요.',
    '선부터 차례로 둘 중 하나를 골라요: [카드 받기] 1장 더 받고 둘 중 하나를 공개해서 버리기 / [시드 추가] 더미에서 1장을 뒤집어 시드에 추가.',
    '시드카드는 가장 높은 3장만 남아요. 밀려난 시드는 휴지통으로 가요.',
    `베팅: 모두 기본 1개를 내고, 선부터 차례로 [포기] 또는 [1~${MAX_BET}개 베팅]. 앞 사람이 건 것보다 적게 걸 수는 없어요(같거나 많게). 포기한 사람의 카드는 공개되지 않아요.`,
    '베팅이 한 바퀴 끝나면 모두 가장 큰 베팅에 맞춰 칩을 더 내요. (예: 1번 1개, 2번 2개, 3번 3개 → 1번은 2개, 2번은 1개 추가) 맞출 칩이 모자라면 포기돼요.',
    '카드에는 숫자만큼 인장이 있어요. 11~15는 큰 인장 1개(11) + 작은 인장이에요.',
    '버린 카드는 누가 버렸는지 함께 공개되고, 시드에서 밀려난 카드는 휴지통으로 가서 보이지 않아요.',
    '참가자 목록은 매 라운드 끝날 때마다 칩이 많은 순서로 다시 정렬돼요. (①②③은 이번 라운드 차례 순서)',
    '승부: 베팅한 사람들의 카드를 공개하고, 가장 낮은 카드부터 가장 높은 시드를 차례로 더해요. 합이 가장 큰 사람이 판돈을 모두 가져가요.',
    '동점이면 판돈을 나누고 남는 칩은 다음 판돈으로 넘어가요. 모두 포기하면 기본 베팅을 돌려받아요.',
    `차례 제한 시간: 카드 ${ACTION_MS / 1000}초(넘기면 시드 추가) · 베팅 ${BET_MS / 1000}초(넘기면 포기)`,
    `${ROUNDS}라운드 후 칩 순위로 인장! 1등 3개, 2등 2개, 3등 1개 (동점은 같은 등수)`,
  ],

  setup(players, room) {
    const ids = shuffle(players.map((p) => p.uid)); // 자리(순서)는 추첨
    const base = { rounds: ROUNDS, order: ids, chips: Object.fromEntries(ids.map((u) => [u, START_CHIPS])), carry: 0 };
    return newRound(base, 1, Date.now());
  },

  move(state, move, uid, players) {
    const now = Date.now();
    const me = cur(state);

    if (move?.type === 'draw' || move?.type === 'seed' || move?.type === 'keep') {
      if (state.phase !== 'action') throw new Error('지금은 카드를 고를 수 없어요');
      if (me !== uid) throw new Error('내 차례가 아니에요');
      if (move.type === 'draw') {
        if (state.pending) throw new Error('이미 카드를 받았어요');
        const deck = [...state.deck];
        const card = deck.pop();
        return { state: { ...state, deck, pending: { uid, card }, turnDeadline: now + ACTION_MS, actions: { ...state.actions, [uid]: 'draw' } } };
      }
      if (move.type === 'seed') {
        if (state.pending) throw new Error('받은 카드 중 하나를 골라 주세요');
        return { state: nextAction(addSeed(state, uid), now) };
      }
      // keep: 'old'(원래 카드) | 'new'(새 카드)
      if (!state.pending) throw new Error('먼저 카드를 받아 주세요');
      const keepNew = move.keep === 'new';
      const kept = keepNew ? state.pending.card : state.hands[uid];
      const thrown = keepNew ? state.hands[uid] : state.pending.card;
      const next = { ...state, hands: { ...state.hands, [uid]: kept }, table: [...state.table, { card: thrown, kind: 'discard', by: uid }], pending: null };
      return { state: nextAction(next, now) };
    }

    if (move?.type === 'bet' || move?.type === 'fold') {
      if (state.phase !== 'bet') throw new Error('지금은 베팅 시간이 아니에요');
      if (me !== uid) throw new Error('내 베팅 차례가 아니에요');
      if (move.type === 'fold') return { state: nextBetter({ ...state, bets: { ...state.bets, [uid]: 'fold' } }, now) };
      const n = Number(move.n);
      if (!(n >= 1 && n <= MAX_BET && Number.isInteger(n))) throw new Error(`1~${MAX_BET}개까지 걸 수 있어요`);
      const min = minBet(state);
      if (n < min) throw new Error(`앞 사람보다 적게 걸 수 없어요 (최소 ${min}개)`);
      if (n > state.chips[uid]) throw new Error('칩이 부족해요');
      const chips = { ...state.chips, [uid]: state.chips[uid] - n };
      return { state: nextBetter({ ...state, chips, pot: state.pot + n, bets: { ...state.bets, [uid]: n } }, now) };
    }

    if (move?.type === 'tick') {
      if (state.phase === 'action' && now >= state.turnDeadline) {
        const u = me;
        if (state.pending) {
          // 시간 초과: 원래 카드를 남기고 새 카드를 버려요
          const next = { ...state, table: [...state.table, { card: state.pending.card, kind: 'discard', by: u }], pending: null };
          return { state: nextAction(next, now) };
        }
        return { state: nextAction(addSeed(state, u), now) };
      }
      if (state.phase === 'bet' && now >= state.turnDeadline) {
        return { state: nextBetter({ ...state, bets: { ...state.bets, [me]: 'fold' } }, now) };
      }
      if (state.phase === 'reveal' && now >= state.revealUntil) {
        if (state.round >= state.rounds) {
          const ranking = rank(state.order, state.chips);
          const top = ranking.filter((r) => r.place === 1).map((r) => players[r.uid]?.name || '?');
          return {
            state: { ...state, phase: 'done' },
            result: {
              message: `${top.join(', ')}님 1등! 🎉`,
              winners: ranking.filter((r) => r.place === 1).map((r) => r.uid),
              ranking,
              rewards: Object.fromEntries(ranking.map((r) => [r.uid, r.garnets])),
            },
          };
        }
        return { state: newRound(state, state.round + 1, now) };
      }
      throw new Error('__noop');
    }

    throw new Error('알 수 없는 동작이에요');
  },

  render(el, { state, me, players, finished, sendMove, room }) {
    const name = (u) => esc(players[u]?.name || '나간 사람');
    const isPlayer = state.order.includes(me);

    if (finished) {
      const ranking = room?.result?.ranking || rank(state.order, state.chips);
      el.innerHTML = `
        <div class="sp">
          <ol class="nb-final">
            ${ranking.map((r) => `<li class="${r.uid === me ? 'me' : ''}">
              <span class="nb-place">${r.place <= 3 ? ['🥇', '🥈', '🥉'][r.place - 1] : r.place + '등'}</span>
              <span class="nb-name">${name(r.uid)}</span>
              <span class="nb-score"><i class="sp-coin"></i>${r.score}</span>
              <span class="nb-reward">${r.garnets ? `${GARNET}+${r.garnets}` : ''}</span>
            </li>`).join('')}
          </ol>
        </div>`;
      return;
    }

    const turnUid = state.turnIdx >= 0 ? state.turnOrder[state.turnIdx] : null;
    const myTurn = turnUid === me;
    turnAlert(room?.code, `sp:${state.round}:${state.phase}:${state.turnIdx}:${JSON.stringify(state.actions || {})}:${JSON.stringify(state.bets || {})}`, myTurn && !finished && ['action', 'bet'].includes(state.phase));
    // 게임을 처음 시작하면 기다리는 사람들에게 'OOO님 차례'를 1초 보여 줘요
    if (!finished && room && state.round === 1 && state.phase === 'action' && state.turnIdx === 0 && turnUid && !myTurn) {
      const k = `${room.code}:${room.startedAt}`;
      if (firstShown !== k) { firstShown = k; bigFlash(`<div class="spl-myturn" style="font-size:26px">${esc(players[turnUid]?.name || '')}님 차례</div>`, 1000, 'sp-first'); }
    }
    const myCard = state.hands?.[me];
    const pendingMine = state.pending && state.pending.uid === me;
    const last = state.last;
    const lastRow = (u) => last?.rows?.find((r) => r.uid === u);

    const statusOf = (u) => {
      if (state.phase === 'reveal') {
        const r = lastRow(u);
        if (r) return `<span class="sp-sum rv ${last.winners.includes(u) ? 'win' : ''}">${r.card}${r.seed ? `<i>+</i>${r.seed}` : ''}<i>=</i><b>${r.total}</b></span>`;
        return state.bets[u] === 'fold' ? '<span class="sp-fold">포기</span>' : '';
      }
      if (state.phase === 'bet') {
        const b = state.bets[u];
        if (b === 'fold') return '<span class="sp-fold">포기</span>';
        if (typeof b === 'number') return `<span class="sp-bet"><i class="sp-coin"></i>${b} 베팅</span>`;
        return u === turnUid ? '<span class="sp-now">고민 중…</span>' : '';
      }
      const a = state.actions[u];
      if (a === 'draw') return u === turnUid ? '<span class="sp-now">카드 고르는 중…</span>' : '<span class="sp-act">카드 받음</span>';
      if (a === 'seed') return '<span class="sp-act">시드 추가</span>';
      return u === turnUid ? '<span class="sp-now">차례</span>' : '';
    };

    let banner = '';
    if (state.phase === 'reveal') {
      banner = last.allFold
        ? '<span>모두 포기! 기본 베팅을 돌려받았어요</span>'
        : `<span><b>${last.winners.map(name).join(', ')}</b>님 승리! <span class="gold"><i class="sp-coin"></i>${last.share}${last.winners.length > 1 ? '씩' : ''}</span>${last.carry ? ` · 남은 ${last.carry}개는 다음 판돈으로` : ''}</span>${last.topups?.length ? `<small class="sp-topups">최대 베팅 <i class="sp-coin"></i>${last.top}에 맞춰 ${last.topups.map((t) => t.fold ? `${name(t.uid)} 칩 부족으로 포기` : `${name(t.uid)} +${t.add}`).join(' · ')}</small>` : ''}`;
    } else if (state.phase === 'bet') {
      const min = minBet(state);
      banner = myTurn
        ? `<span><b>내 베팅 차례!</b> 포기하거나 칩을 거세요 · 최소 <b><i class="sp-coin"></i>${min}</b>${min > state.chips[me] ? ' (칩이 모자라 포기만 가능)' : ''}</span>`
        : `<span><b>${name(turnUid)}</b>님 베팅 차례 · 현재 최소 <i class="sp-coin"></i>${min}</span>`;
    } else {
      banner = myTurn ? (pendingMine ? '<span><b>둘 중 남길 카드</b>를 고르세요. 다른 한 장은 공개돼요</span>' : '<span><b>내 차례!</b> 카드를 받거나 시드를 추가하세요</span>') : `<span><b>${name(turnUid)}</b>님 차례</span>`;
    }

    const discards = state.table.filter((t) => t.kind === 'discard');
    // 공개 화면 움직임은 라운드마다 한 번만 (채팅 등으로 다시 그려도 처음부터 다시 날지 않게)
    const rvKey = `${room?.code}:${state.round}`;
    const animRv = state.phase === 'reveal' && !last?.allFold && revealSeen !== rvKey;
    if (animRv && typeof document !== 'undefined') { last.rows.forEach((r, i) => { sfxFlip(0.1 + i * 0.12); if (r.seed) sfxFlip(0.5 + i * 0.45 + 0.6); }); } // 패 뒤집기 + 시드 도착
    if (state.phase === 'reveal') revealSeen = rvKey;
    // 공개 결과판: 가장 낮은 카드부터 높은 시드를 차례로 더한 합계를 한눈에
    const board = state.phase === 'reveal' && !last?.allFold && last?.rows?.length ? `<div class="sp-rboard ${animRv ? 'anim' : ''}">
      <div class="sp-rb-t">낮은 카드부터 높은 시드를 받아요</div>
      ${[...last.rows].sort((a, b) => b.total - a.total || a.card - b.card).map((r) => `<div class="sp-rb-row ${last.winners.includes(r.uid) ? 'win' : ''}">
        <b class="sp-rb-n">${last.winners.includes(r.uid) ? '👑 ' : ''}${name(r.uid)}</b>
        <span class="sp-rb-eq"><em>${r.card}</em><i>+</i><em class="sd">${r.seed || 0}</em><i>=</i><strong>${r.total}</strong></span>
      </div>`).join('')}
    </div>` : '';
    // 테이블 자리: 나는 맨 아래, 나머지는 시계 방향으로 둘러앉아요
    const n = state.order.length;
    const meIdx = Math.max(0, state.order.indexOf(me));
    const seatPos = {};
    const seatsHtml = state.order.map((u, k) => {
      const i = (k - meIdx + n) % n;
      const ang = Math.PI / 2 + (i / n) * Math.PI * 2;
      const x = 50 + Math.cos(ang) * 44, y = 50 + Math.sin(ang) * 42;
      seatPos[u] = { x, y };
      const color = SEAT_COLORS[k % SEAT_COLORS.length];
      const fold = state.bets?.[u] === 'fold';
      const r = state.phase === 'reveal' ? lastRow(u) : null;
      // 공개: 내 패(크게, 금테) + 규칙대로 받은 시드카드가 가운데에서 날아와요 (가장 낮은 카드가 가장 높은 시드)
      const fly = r && r.seed ? `style="--fx:calc(${(50 - x).toFixed(1)} * 1cqw);--fy:calc(${(48 - y).toFixed(1)} * 1cqh);--fd:${(0.5 + last.rows.indexOf(r) * 0.45).toFixed(2)}s"` : '';
      const showCard = r ? `${cardHtml(r.card, 'seat open rv')}${r.seed ? `<span class="sp-rvseed ${animRv ? 'anim' : ''}" ${fly}>${cardHtml(r.seed, 'seat open rv seedc')}</span>` : ''}` : (state.phase !== 'reveal' && !fold ? cardHtml(null, 'seat') : '');
      const bet = typeof state.bets?.[u] === 'number' ? `<em class="sp-sbet"><i class="sp-coin"></i>${state.bets[u]}</em>` : '';
      return `<div data-u="${esc(u)}" class="sp-seat ${u === me ? 'me' : ''} ${u === turnUid ? 'turn' : ''} ${fold ? 'fold' : ''} ${r && last.winners.includes(u) ? 'win' : ''} ${y < 50 ? 'up' : ''} ${x > 55 ? 'rt' : ''}" style="left:${x}%;top:${y}%">
        <span class="seat-bubble sp-bub" data-bub="${esc(u)}"></span>
        <span class="sp-body">${personHtml(color, players[u] || { name: '?' })}</span>
        <b class="sp-sname">${name(u)}</b>
        <span class="sp-sstat">${statusOf(u)}</span>
        <span class="sp-shand">${showCard}${bet}</span>
        <span class="sp-schips"><i class="sp-coin"></i>${state.chips[u]}</span>
      </div>`;
    }).join('');
    const trash = state.table.filter((t) => t.kind === 'burned').length;

    el.innerHTML = `
      <div class="sp">
        <div class="nb-top">
          <span class="nb-round">ROUND <b>${state.round}</b> / ${state.rounds}</span>
          <span class="nb-timer" data-timer></span>
        </div>
        <div class="nb-bar"><i data-bar></i></div>

        <div class="sp-table">
        ${seatsHtml}
        <div class="sp-felt">
          ${board || `<div class="sp-seeds">
            <span class="sp-label">시드카드</span>
            ${state.seeds.map((n) => cardHtml(n, 'seed')).join('')}
          </div>`}
          <div class="sp-pot">${state.phase === 'bet' ? `판돈 <i class="sp-coin"></i><b>${state.pot}</b>` : state.carry ? `이월 <i class="sp-coin"></i>${state.carry}` : ''} <small>더미 ${state.deck.length}장${trash ? ` · 🗑️ 휴지통 ${trash}장` : ''}</small></div>
          ${discards.length && !board ? `<div class="sp-seen"><span class="sp-label">${TRASH_ICON}버린 카드</span>${discards.map((t) => `
            <span class="sp-dis"><small>${name(t.by)}</small>${cardHtml(t.card, 'open')}<i class="sp-dx">✕</i></span>`).join('')}</div>` : ''}
        </div>
        </div>

        <div class="nb-banner">${banner}</div>

        ${isPlayer ? `<form class="sp-chat"><input maxlength="60" placeholder="💬 채팅 (내 캐릭터 말풍선으로 떠요)" autocomplete="off" enterkeyhint="send"><button class="btn sm primary">전송</button></form>` : ''}
        ${isPlayer && state.phase !== 'reveal' ? `
          <div class="sp-mine">
            <div class="sp-mcol">
              <span class="sp-label">내 칩</span>
              <div class="sp-stack" title="칩 ${state.chips[me]}개">${chipStack(state.chips[me])}</div>
              <b class="sp-cnt"><i class="sp-coin"></i>${state.chips[me]}</b>
            </div>
            <div class="sp-mcol">
            <span class="sp-label">내 카드</span>
            <div class="sp-mcards">
            ${pendingMine
              ? `<button class="sp-pick" data-keep="old">${cardHtml(myCard, 'mine big')}<small>원래 카드 남기기</small></button>
                 <button class="sp-pick" data-keep="new">${cardHtml(state.pending.card, 'mine big new')}<small>새 카드 남기기</small></button>`
              : cardHtml(myCard, 'mine big')}
            </div></div>
          </div>` : ''}

        ${myTurn && state.phase === 'action' && !pendingMine ? `
          <div class="sp-actions">
            <button class="btn primary big" data-act="draw">🂠 카드 받기</button>
            <button class="btn gold-btn big" data-act="seed">🌱 시드 추가</button>
          </div>` : ''}
        ${myTurn && state.phase === 'bet' ? `
          <div class="sp-actions bet">
            <button class="btn ghost big" data-fold>포기</button>
            ${[1, 2, 3].map((n) => `<button class="btn primary big" data-bet="${n}" ${n > state.chips[me] || n < minBet(state) ? 'disabled' : ''}><i class="sp-coin"></i>${n}</button>`).join('')}
          </div>` : ''}

        <ul class="sp-players">
          ${[...state.turnOrder].sort((a, b) => state.chips[b] - state.chips[a] || state.turnOrder.indexOf(a) - state.turnOrder.indexOf(b)).map((u) => {
            const i = state.turnOrder.indexOf(u);
            return `
            <li class="${u === me ? 'me' : ''} ${u === turnUid ? 'turn' : ''} ${state.phase === 'reveal' && last?.winners?.includes(u) ? 'win' : ''}">
              <span class="sp-pname"><i class="sp-no">${'①②③④⑤⑥⑦'[i]}</i>${i === 0 ? '<i class="sp-dealer">선</i>' : ''}${name(u)}</span>
              <span class="sp-pstat">${statusOf(u)}</span>
              <span class="sp-pchips"><i class="sp-coin"></i>${state.chips[u]}</span>
            </li>`;
          }).join('')}
        </ul>
      </div>`;

    if (state.phase === 'reveal' && last?.carry > 0) carryNotice(`${room?.code}:${state.round}`, last.allFold
      ? { why: '모두 포기해서 이번 판의 승자가 없어요', n: last.carry }
      : { why: `${last.winners.length}명이 동점이라 판돈 ${last.pot}개를 똑같이 나누고 남은 칩이에요`, n: last.carry });

    flyEffects(el, state, room?.code, me);

    // 채팅: 방 채팅으로 보내면 자리 캐릭터 위에 말풍선으로 떠요
    const $cf = el.querySelector('.sp-chat');
    if ($cf) {
      const $in = $cf.querySelector('input');
      $in.value = spChat.draft;
      $in.oninput = () => (spChat.draft = $in.value);
      $in.onfocus = () => (spChat.focus = true);
      $in.onblur = () => setTimeout(() => { if ($in.isConnected) spChat.focus = false; }, 0);
      if (spChat.focus) $in.focus({ preventScroll: true });
      $cf.onsubmit = (e) => {
        e.preventDefault();
        const text = $in.value.trim();
        const $g = document.querySelector('.gchat');
        if (!text || !$g) return;
        $g.querySelector('input').value = text;
        $g.requestSubmit();
        spChat.draft = ''; $in.value = '';
      };
    }

    el.querySelectorAll('[data-act]').forEach((b) => (b.onclick = () => sendMove({ type: b.dataset.act })));
    el.querySelectorAll('[data-keep]').forEach((b) => (b.onclick = () => sendMove({ type: 'keep', keep: b.dataset.keep })));
    el.querySelectorAll('[data-bet]').forEach((b) => (b.onclick = () => sendMove({ type: 'bet', n: Number(b.dataset.bet) })));
    const $fold = el.querySelector('[data-fold]');
    if ($fold) $fold.onclick = () => sendMove({ type: 'fold' });

    // 타이머 + 진행 신호
    const $t = el.querySelector('[data-timer]');
    const $bar = el.querySelector('[data-bar]');
    const myIndex = Math.max(0, state.order.indexOf(me));
    let lastTick = 0;
    const update = () => {
      if (!el.isConnected) return clearInterval(timer);
      const now = Date.now();
      let due, total;
      if (state.phase === 'reveal') { due = state.revealUntil; total = REVEAL_MS; $t.textContent = '공개'; }
      else { due = state.turnDeadline; total = state.phase === 'bet' ? BET_MS : ACTION_MS; const left = Math.max(0, due - now); $t.textContent = Math.ceil(left / 1000); $t.classList.toggle('hurry', left <= 5000); }
      $bar.style.width = `${Math.max(0, Math.min(100, ((due - now) / total) * 100))}%`;
      if (due && now >= due && now - lastTick > 2000 && now - due > 300 + myIndex * 300) {
        lastTick = now;
        sendMove({ type: 'tick' }, { silent: true });
      }
    };
    const timer = setInterval(update, 250);
    update();
  },
};
