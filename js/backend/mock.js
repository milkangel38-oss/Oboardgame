// 테스트 모드 백엔드
// - 로그인: 실제 인증 없이 닉네임만 받습니다. 탭마다 다른 사용자(sessionStorage).
// - 방 데이터: localStorage에 저장 → 같은 브라우저의 다른 탭과 실시간 공유.
//   초대 링크를 새 탭에 붙여넣으면 "친구"로 입장해 볼 수 있어요.
import { randomCode } from './code.js';
import { serverApply, SERVER_GAMES } from '../games/server-games.js';
import { shopApply } from '../shop-items.js';

const ROOMS_KEY = 'mbg:rooms';
const PROFILE_PREFIX = 'mbg:profile:'; // 사람마다 따로 저장 (여러 탭이 동시에 저장해도 덮어쓰지 않게)
const USER_KEY = 'mbg:user';
const ACCOUNTS_KEY = 'mbg:accounts'; // 테스트 모드 아이디 계정
const PRIVATE_PREFIX = 'mbg:private:';
const NICKS_KEY = 'mbg:nicks';
const loadNicks = () => { try { return JSON.parse(localStorage.getItem(NICKS_KEY)) || {}; } catch { return {}; } };
const loadAccounts = () => { try { return JSON.parse(localStorage.getItem(ACCOUNTS_KEY)) || {}; } catch { return {}; } };
const PROVIDER_LABEL = { google: 'Google', naver: '네이버', guest: '게스트' };

function loadRooms() {
  try { return JSON.parse(localStorage.getItem(ROOMS_KEY)) || {}; } catch { return {}; }
}

const roomListeners = new Set();
function notifyRooms() { roomListeners.forEach((fn) => fn()); }
window.addEventListener('storage', (e) => {
  if (e.key === ROOMS_KEY) notifyRooms();
  if (e.key?.startsWith('og-secret:')) notifyRooms();
  if (e.key?.startsWith(PROFILE_PREFIX) || e.key?.startsWith('og-dm:')) notifyProfiles();
});

function loadProfile(uid) {
  try { return JSON.parse(localStorage.getItem(PROFILE_PREFIX + uid)); } catch { return null; }
}
const profileListeners = new Set();
function notifyProfiles() { profileListeners.forEach((fn) => fn()); }
function saveProfile(uid, p) {
  localStorage.setItem(PROFILE_PREFIX + uid, JSON.stringify(p));
  notifyProfiles();
}

function saveRooms(rooms) {
  localStorage.setItem(ROOMS_KEY, JSON.stringify(rooms));
  notifyRooms(); // 같은 탭에도 알림 (storage 이벤트는 다른 탭에만 옴)
}

export function createBackend() {
  let authCb = null;
  const readUser = () => { try { return JSON.parse(sessionStorage.getItem(USER_KEY)); } catch { return null; } };

  return {
    mode: 'mock',

    onAuth(cb) {
      authCb = cb;
      setTimeout(() => cb(readUser()), 0); // 앱 코드가 다 준비된 뒤 알림 (실제 Firebase처럼 비동기)
      return () => { authCb = null; };
    },

    async signIn(provider, { name } = {}) {
      const label = PROVIDER_LABEL[provider] || provider;
      const user = {
        uid: 'u_' + Math.random().toString(36).slice(2, 10),
        name: (name || '').trim() || `${label}유저${Math.floor(Math.random() * 900 + 100)}`,
        photo: '',
        provider,
      };
      sessionStorage.setItem(USER_KEY, JSON.stringify(user));
      authCb?.(user);
    },

    // 테스트 모드: 계정은 이 브라우저(localStorage)에만 저장
    async signInId(id, pw) {
      const acc = loadAccounts()[String(id).trim().toLowerCase()];
      if (!acc || acc.pw !== pw) throw new Error('아이디 또는 비밀번호가 맞지 않아요');
      const user = { uid: acc.uid, name: loadProfile(acc.uid)?.name || acc.id, photo: '', provider: 'id' };
      sessionStorage.setItem(USER_KEY, JSON.stringify(user));
      authCb?.(user);
    },
    async checkId(id) { return !loadAccounts()[String(id).trim().toLowerCase()]; },
    async checkNick(nick) { return !loadNicks()[String(nick).trim().toLowerCase()]; },
    async claimNick(uid, nick, old) {
      const all = loadNicks(), k = String(nick).trim().toLowerCase();
      if (all[k] && all[k] !== uid) throw new Error('이미 쓰고 있는 닉네임이에요');
      if (old && all[String(old).trim().toLowerCase()] === uid) delete all[String(old).trim().toLowerCase()];
      all[k] = uid; localStorage.setItem(NICKS_KEY, JSON.stringify(all));
      saveProfile(uid, { ...(loadProfile(uid) || {}), name: nick, updatedAt: Date.now() });
    },
    async signUp({ id, pw, nick, birth, email, gender }) {
      const all = loadAccounts(), key = String(id).trim().toLowerCase();
      if (all[key]) throw new Error('이미 쓰고 있는 아이디예요');
      if (loadNicks()[String(nick).trim().toLowerCase()]) throw new Error('이미 쓰고 있는 닉네임이에요');
      const uid = 'u_' + Math.random().toString(36).slice(2, 10);
      all[key] = { id, pw, uid };
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(all));
      localStorage.setItem(PRIVATE_PREFIX + uid, JSON.stringify({ loginId: id, birth, email, gender, agreedAt: Date.now() }));
      const nicks = loadNicks(); nicks[String(nick).trim().toLowerCase()] = uid; localStorage.setItem(NICKS_KEY, JSON.stringify(nicks));
      saveProfile(uid, { ...(loadProfile(uid) || {}), name: nick, updatedAt: Date.now() });
      const user = { uid, name: nick, photo: '', provider: 'id' };
      sessionStorage.setItem(USER_KEY, JSON.stringify(user));
      authCb?.(user);
    },
    async getPrivate(uid) { try { return JSON.parse(localStorage.getItem(PRIVATE_PREFIX + uid)); } catch { return null; } },
    async savePrivate(uid, patch) { localStorage.setItem(PRIVATE_PREFIX + uid, JSON.stringify({ ...(await this.getPrivate(uid) || {}), ...patch })); },

    async signInWithNaverToken() {
      throw new Error('테스트 모드에서는 네이버 로그인을 쓸 수 없어요');
    },

    async signOut() {
      sessionStorage.removeItem(USER_KEY);
      authCb?.(null);
    },

    async createRoom(makeRoom) {
      const rooms = loadRooms();
      let code;
      do { code = randomCode(); } while (rooms[code]);
      rooms[code] = makeRoom(code);
      saveRooms(rooms);
      return code;
    },

    async mutateRoom(code, fn) {
      const rooms = loadRooms();
      if (!rooms[code]) throw new Error('방을 찾을 수 없어요');
      const next = fn(structuredClone(rooms[code]));
      if (next === null) delete rooms[code];
      else rooms[code] = next;
      saveRooms(rooms);
    },

    // 서버가 진행하는 게임 (테스트 모드: 서버 대신 같은 함수를 브라우저에서 실행, 비밀은 localStorage)
    async serverMove(code, move) {
      const me = readUser()?.uid;
      let rooms = loadRooms();
      if (!rooms[code]) throw new Error('방을 찾을 수 없어요');
      const sk = (id) => `og-secret:${code}:${id}`;
      let srv = null; try { srv = JSON.parse(localStorage.getItem(sk('SERVER'))); } catch {}
      let out;
      // 히든 워드: 테스트 모드에서도 서버에 AI 점수만 물어봐요 (안 되면 흉내 점수)
      let env = {};
      const core = SERVER_GAMES[rooms[code].gameId];
      const req = core?.aiNeeds && srv?.full ? core.aiNeeds(srv.full, move, me) : null;
      if (req) {
        try {
          const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 12000);
          const r = await fetch('/api/game', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ aiTest: req }), signal: ctrl.signal });
          clearTimeout(t);
          const j = await r.json();
          if (j.ok && j.ai) env = { ai: j.ai }; else if (j.error) console.warn('테스트 AI 점수:', j.error);
        } catch (e) { console.warn('테스트 AI 점수 실패 → 흉내 점수', e.message); }
        rooms = loadRooms(); if (!rooms[code]) throw new Error('방을 찾을 수 없어요');
        try { srv = JSON.parse(localStorage.getItem(sk('SERVER'))); } catch {}
      }
      try { out = serverApply({ ...rooms[code], code }, srv, me, move, env); }
      catch (e) { if (e.server) localStorage.setItem(sk('SERVER'), JSON.stringify(e.server)); if (e.message === '__noop') return; throw e; }
      localStorage.setItem(sk('SERVER'), JSON.stringify(out.server));
      out.changedMine.forEach((u) => localStorage.setItem(sk(u), JSON.stringify({ ...out.mine[u], match: rooms[code].matchId })));
      if (out.roomChanged) { rooms[code] = out.room; saveRooms(rooms); } else notifyRooms();
    },
    watchSecret(code, uid, cb) {
      const emit = () => { try { cb(JSON.parse(localStorage.getItem(`og-secret:${code}:${uid}`))); } catch { cb(null); } };
      roomListeners.add(emit);
      emit();
      return () => roomListeners.delete(emit);
    },

    watchProfile(uid, cb) {
      const emit = () => cb(loadProfile(uid));
      profileListeners.add(emit);
      emit();
      return () => profileListeners.delete(emit);
    },

    async saveProfile(uid, patch) {
      saveProfile(uid, { ...(loadProfile(uid) || {}), ...patch, updatedAt: Date.now() });
    },

    async updateProfile(uid, fn) {
      saveProfile(uid, { ...fn(structuredClone(loadProfile(uid) || {})), updatedAt: Date.now() });
    },

    watchIncoming(uid, cb) {
      const emit = () => {
        const list = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (!k.startsWith(PROFILE_PREFIX)) continue;
          const p = loadProfile(k.slice(PROFILE_PREFIX.length));
          if (p?.reqOut?.includes(uid)) list.push({ ...p, uid: k.slice(PROFILE_PREFIX.length) });
        }
        cb(list);
      };
      profileListeners.add(emit);
      emit();
      return () => profileListeners.delete(emit);
    },

    async recordResult(uid, matchKey, gameId, { place, garnets = 0 }) {
      // 테스트 모드: 서버 대신 브라우저에서 같은 규칙으로 기록
      const p = loadProfile(uid) || {};
      if (p.lastMatch === matchKey) return; // 같은 판을 두 번 기록하지 않음
      const stats = p.stats || {};
      const g = { plays: 0, wins: 0, garnets: 0, ...(stats[gameId] || {}) };
      g.plays += 1;
      if (garnets > 0) g.wins += 1; // 인장을 받으면 승, 못 받으면 패
      g.garnets += garnets;
      const total = Math.max(0, (p.garnets || 0) + garnets);
      const ghist = [{ at: Date.now(), game: gameId, place, g: garnets, total }, ...(p.ghist || [])].slice(0, 30); // 최근 인장 내역
      const streak = garnets > 0 ? (p.streak || 0) + 1 : 0;
      saveProfile(uid, { ...p, stats: { ...stats, [gameId]: g }, garnets: total, ghist, lastMatch: matchKey, streak, bestStreak: Math.max(p.bestStreak || 0, streak) });
    },

    // 친구 DM (테스트 모드: localStorage 'og-dm:<a>__<b>')
    watchDms(uid, cb) {
      const emit = () => {
        const out = {};
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (!k.startsWith('og-dm:')) continue;
          let x; try { x = JSON.parse(localStorage.getItem(k)); } catch { continue; }
          const [a, b] = x.users || [];
          if (a !== uid && b !== uid) continue;
          const me = a === uid ? 'a' : 'b', fid = a === uid ? b : a;
          out[fid] = { mine: x[me] || [], theirs: x[me === 'a' ? 'b' : 'a'] || [] };
        }
        cb(out);
      };
      profileListeners.add(emit);
      emit();
      return () => profileListeners.delete(emit);
    },
    async writeDm(uid, fid, msgs) {
      const users = [uid, fid].sort();
      const k = `og-dm:${users.join('__')}`;
      let x = {}; try { x = JSON.parse(localStorage.getItem(k)) || {}; } catch {}
      localStorage.setItem(k, JSON.stringify({ ...x, users, [users[0] === uid ? 'a' : 'b']: msgs }));
      notifyProfiles();
    },
    async clearOldDm(uid) {
      const p = loadProfile(uid) || {};
      delete p.dm;
      saveProfile(uid, p);
    },

    // 실시간 위치 채널 (테스트 모드: 같은 브라우저 탭끼리 BroadcastChannel)
    liveAvailable: true,
    async live(code) {
      const ch = new BroadcastChannel(`mbg-live-${code}`);
      const data = {};
      const cbs = new Set();
      ch.onmessage = (e) => { if (e.data.d == null) delete data[e.data.uid]; else data[e.data.uid] = e.data.d; cbs.forEach((f) => f({ ...data })); };
      return {
        send(uid, d) { data[uid] = d; ch.postMessage({ uid, d }); cbs.forEach((f) => f({ ...data })); },
        watch(cb) { cbs.add(cb); cb({ ...data }); return () => cbs.delete(cb); },
        onLeave() {},
        close(uid) { ch.postMessage({ uid, d: null }); ch.close(); },
      };
    },

    // 음성 채팅 (테스트 모드: 같은 브라우저 탭끼리 BroadcastChannel)
    async voice(code, uid) {
      const ch = new BroadcastChannel(`mbg-voice-${code}`);
      const peers = {}; let mine = { m: false }; let peerCb = null, sigCb = null;
      const push = () => peerCb?.({ ...peers, [uid]: mine });
      ch.onmessage = (e) => {
        const d = e.data;
        if (d.t === 'hi') { peers[d.uid] = d.info; push(); if (!d.reply) ch.postMessage({ t: 'hi', uid, info: mine, reply: true }); }
        else if (d.t === 'bye') { delete peers[d.uid]; push(); }
        else if (d.t === 'sig' && d.to === uid) sigCb?.(d.from, d.msg);
      };
      ch.postMessage({ t: 'hi', uid, info: mine });
      return {
        publish(info) { mine = { ...mine, ...info }; ch.postMessage({ t: 'hi', uid, info: mine, reply: true }); push(); },
        send(to, msg) { ch.postMessage({ t: 'sig', to, from: uid, msg }); },
        watchPeers(cb) { peerCb = cb; push(); },
        onSignal(cb) { sigCb = cb; },
        close() { ch.postMessage({ t: 'bye', uid }); ch.close(); },
      };
    },

    async saveBest(uid, key, score) {
      let best = 0;
      await this.updateProfile(uid, (p) => { best = Math.max(p.best?.[key] || 0, score); return { ...p, best: { ...(p.best || {}), [key]: best } }; });
      return best;
    },
    // 상점: 서버와 같은 규칙(shop-items.js)으로 브라우저에서 처리
    async shop(uid, act, id, cat, game) {
      const p = loadProfile(uid) || {};
      const fame = id === 'ttl_fame' && game ? (await this.topWins(game, 1))[0]?.uid === uid : false;
      const r = shopApply(p, act, id, cat, Date.now(), { fame });
      saveProfile(uid, { ...p, ...r.data, updatedAt: Date.now() });
      return r;
    },
    // 게임별 명예의 전당: 그 게임에서 가장 많이 이긴 사람
    async topWins(gameId, n = 3) {
      const out = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k.startsWith(PROFILE_PREFIX)) continue;
        const p = loadProfile(k.slice(PROFILE_PREFIX.length));
        const w = Number(p?.stats?.[gameId]?.wins) || 0;
        if (w > 0) out.push({ uid: k.slice(PROFILE_PREFIX.length), name: p.name || p.authName || '이름 없음', photo: p.photo || p.authPhoto || '', wins: w, plays: Number(p.stats[gameId].plays) || 0, equip: p.equip, owned: p.owned, av: p.av });
      }
      return out.sort((a, b) => b.wins - a.wins).slice(0, n);
    },
    async getBest(uid, key) { return Number(loadProfile(uid)?.best?.[key]) || 0; },
    async topScores(key, n = 10) {
      const out = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k.startsWith(PROFILE_PREFIX)) continue;
        const p = loadProfile(k.slice(PROFILE_PREFIX.length));
        if (p?.best?.[key]) out.push({ uid: k.slice(PROFILE_PREFIX.length), name: p.name || p.authName || '이름 없음', photo: p.photo || p.authPhoto || '', score: p.best[key], equip: p.equip, owned: p.owned, av: p.av });
      }
      return out.sort((a, b) => b.score - a.score).slice(0, n);
    },

    watchRoom(code, cb) {
      const emit = () => cb(loadRooms()[code] || null);
      roomListeners.add(emit);
      emit();
      return () => roomListeners.delete(emit);
    },
  };
}
