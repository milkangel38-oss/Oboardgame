import { backend } from './backend/index.js';
import { themeHtml } from './games/themes.js';
import { GAMES, CATEGORIES, getGame, getCategory } from './games/index.js';
import * as R from './room-logic.js';
import { APP_NAME, APP_VERSION } from './config.js';
import { summarize, gameRecord, tierOf, AVATAR_PRESETS, GARNET } from './profile.js';
import { SHOP_CATS, SHOP_ITEMS, itemById, equipOf, avItemOk } from './shop-items.js';
import { avatarImg, topOnlyImg, hcHex, skHex, itemImg, loadWearImages, cleanAv, AV_OPTS, AV_DEFAULT, WEAR_SLOTS, HAIRS, PX_EYES as EYES, PX_NOSES, PX_MOUTHS, PX_FACES, PX_TOPS } from './avatar-maker.js';
import { TITLES, titleById, titleProgress, RARITY, TOUR_GAMES } from './titles.js';
import { charSvg, charName } from './avatars.js';
import { censor } from './badwords.js';
import { startBgm, stopBgm, bgmWanted, bgmPlaying } from './bgm.js';
import { showAlert, askConfirm } from './alert.js';
import { sfxTap, sfxCoins, sfxForMove, primeSounds, startThemeBgm, stopGameBgm, getVolume, isMuted, setVolume, setMuted, onSoundChange, setDuck } from './sound.js';
import { createVoice } from './voice.js';
import { bindPreview, hidePreview, justPreviewed } from './preview.js';
import { emblem, titleHtml, smoke, loadingOverlay } from './start.js';
import { AI, hasAI, thinkDelay } from './ai/index.js';

const $app = document.getElementById('app');
let user = null;      // 로그인 정보 (구글/네이버)
let profile = null;   // users/{uid} 문서 (닉네임·사진·전적)
let profileUnsub = null;
const profileListeners = new Set();
let authReady = false;
let cleanup = null;
let loadedOnce = false; // 처음 한 번만 로딩 화면
const recordedMatches = new Set();
let roomSecret = null; // 서버 진행 게임에서 내 비밀 (역할 등)
const recordRetries = new Map();

// 화면에 쓰는 "나" = 로그인 정보 + 프로필에서 바꾼 닉네임/사진
function me() {
  if (!user) return null;
  const eq = equipOf(profile);
  return { uid: user.uid, name: profile?.name || user.name, photo: profile?.photo || user.photo, garnets: profile?.garnets || 0, frame: eq.frame || '', bubble: eq.bubble || '', title: eq.title || '', av: cleanAv(profile?.av), wear: wearOf(profile) };
}
// 상점 꾸미기: 장착한 테두리를 두른 프로필 / 말풍선 꾸밈 이름 (목록에 있는 아이템만 인정)
const okItem = (id, cat) => (id && itemById(id)?.cat === cat ? id : '');
function avatarF(p, size = '') {
  const fr = okItem(p?.frame, 'frame');
  return fr ? `<span class="afr fr-${fr} ${size}">${avatar(p, size)}</span>` : avatar(p, size);
}
const bubCls = (p) => { const b = okItem(p?.bubble, 'bubble'); return b ? ` bb-${b}` : ''; };
// 칭호 배지 (이름 위에 붙어요)
function ttlBadge(id) { const t = titleById(id); return t ? `<span class="ttl r-${t.rarity}" title="${esc(RARITY[t.rarity])} 칭호 · ${esc(t.how)}">${esc(t.name)}</span>` : ''; }
// 내가 명예의 전당 1위인 게임 (칭호 '명예의 전당'용) — 한 번만 찾아요
const myFame = { uid: '', game: '', loading: false, done: false };
function fameMine() {
  if (!user) return '';
  if (myFame.uid !== user.uid) Object.assign(myFame, { uid: user.uid, game: '', loading: false, done: false });
  if (!myFame.done && !myFame.loading && backend.topWins) {
    myFame.loading = true;
    (async () => {
      for (const g of TOUR_GAMES.filter((x) => x !== 'merge')) {
        try { const top = await backend.topWins(g, 1); if (top[0]?.uid === user.uid) { myFame.game = g; break; } } catch {}
      }
      myFame.loading = false; myFame.done = true;
      if (myFame.game) profileListeners.forEach((fn) => fn());
    })();
  }
  return myFame.game;
}

// ───────── 유틸 ─────────
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let toastTimer;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

const AVATAR_COLORS = ['#ff4f9a', '#ffb02e', '#3ddc84', '#3d7bff', '#9b5cff', '#ff6b4a', '#14c7c7'];
// 사람마다 입은 아바타 옷 (방 참가자는 wear, 프로필은 equip에서)
const wearOf = (p) => { if (p?.wear) return p.wear; const eq = equipOf(p); return Object.fromEntries(WEAR_SLOTS.filter((k) => eq[k]).map((k) => [k, eq[k]])); };
function avatar(p, size = '') {
  // 사람은 모두 아바타 얼굴 (AI는 로봇 그대로)
  if (p?.uid && !R.isBot(p.uid)) return `<span class="avatar avt ${size}">${avatarImg(p.av, wearOf(p), 'card')}</span>`;
  const photo = p?.photo || '';
  const cls = `avatar ${size}`;
  if (photo.startsWith('char:')) {
    const svg = charSvg(photo.slice(5));
    if (svg) return `<span class="${cls} char">${svg}</span>`;
  }
  if (photo.startsWith('emoji:')) {
    const [, emo, color] = photo.split(':');
    const bg = /^#[0-9a-f]{6}$/i.test(color) ? color : '#555';
    return `<span class="${cls} emoji" style="background:${bg}">${esc(emo)}</span>`;
  }
  if (/^(https:|data:image\/)/.test(photo)) {
    return `<img class="${cls}" src="${esc(photo)}" alt="" referrerpolicy="no-referrer">`;
  }
  const hash = [...(p?.uid || p?.name || '')].reduce((a, c) => a + c.charCodeAt(0), 0);
  return `<span class="${cls}" style="background:${AVATAR_COLORS[hash % AVATAR_COLORS.length]}">${esc((p?.name || '?')[0])}</span>`;
}

function playerCount(g) {
  return g.solo ? '혼자' : g.minPlayers === g.maxPlayers ? `${g.minPlayers}명` : `${g.minPlayers}~${g.maxPlayers}명`;
}

const logo = (size = '') => `<span class="logo ${size}"><img class="logo-em" src="/img/seal-64.webp" alt="" aria-hidden="true"><span class="logo-text">O게임</span></span>`;

// ───────── 로그인 상태 / 라우팅 ─────────
// 네이버 로그인에서 돌아온 경우 (#/auth/naver?token=... 또는 ?error=...)
let naverPending = null;
const naverReturn = location.hash.match(/^#\/auth\/naver\?(.*)$/);
if (naverReturn) {
  const params = new URLSearchParams(naverReturn[1]);
  history.replaceState(null, '', location.pathname + location.search + '#/'); // 주소창에서 토큰 지우기
  if (params.get('error')) {
    setTimeout(() => toast(params.get('error')), 300);
  } else if (params.get('token')) {
    naverPending = backend
      .signInWithNaverToken(params.get('token'), { name: params.get('name'), photo: params.get('photo') })
      .catch((e) => toast('네이버 로그인 실패: ' + e.message))
      .finally(() => { naverPending = null; route(); });
  }
}

// ───────── 접속 상태 (친구에게 보여 주기) ─────────
// users/{uid}.presence = { at: 마지막 신호(0이면 오프라인), last: 마지막 접속, state: lobby|waiting|playing, room, game }
const ONLINE_MS = 75000;
let presenceState = { state: 'lobby', room: null, game: null };
function pushPresence(offline = false) {
  if (!user) return;
  const now = Date.now();
  backend.saveProfile(user.uid, {
    presence: { ...presenceState, at: offline ? 0 : now, last: now },
    authName: user.name, authPhoto: user.photo || '',
  }).catch(() => {});
}
function setPresence(next) {
  const changed = ['state', 'room', 'game'].some((k) => (next[k] ?? null) !== (presenceState[k] ?? null));
  presenceState = { state: next.state, room: next.room ?? null, game: next.game ?? null };
  if (changed) pushPresence();
}
setInterval(() => pushPresence(), 30000);
window.addEventListener('pagehide', () => pushPresence(true));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pushPresence(); });

// 그림 의상 미리 불러오기 → 다 되면 화면을 다시 그려요
loadWearImages().then(() => { profileListeners.forEach((fn) => fn()); document.querySelectorAll('[data-fame]').forEach(() => {}); }).catch(() => {});
// 내 프로필(아바타·닉네임)이 처음 도착할 때까지 기다리기 (최대 3초) — 방에 들어갈 때 기본 모습으로 들어가지 않게
let profileFirst = false;
const profileWaiters = [];
const profileReady = () => (profileFirst ? Promise.resolve() : new Promise((res) => { profileWaiters.push(res); setTimeout(res, 3000); }));
backend.onAuth((u) => {
  const changed = u?.uid !== user?.uid;
  user = u;
  authReady = true;
  if (changed) {
    profileUnsub?.();
    profile = null;
    let lastSig = '';
    profileFirst = false;
    profileUnsub = u ? backend.watchProfile(u.uid, (p) => {
      profile = p;
      if (!profileFirst) { profileFirst = true; profileWaiters.splice(0).forEach((f) => f()); }
      const sig = JSON.stringify(p, (k, v) => (k === 'presence' || k === 'updatedAt' ? undefined : v));
      if (sig === lastSig) return; // 접속 신호만 바뀐 경우
      lastSig = sig;
      syncFriendSubs();
      migrateOldDm();
      profileListeners.forEach((fn) => fn());
    }) : null;
    stopFriends();
    dmUnsub?.(); dmUnsub = null; dmDocs = {}; dmMigrated = false; dmLoaded = false;
    if (u) {
      pushPresence(); startFriends();
      dmUnsub = backend.watchDms?.(u.uid, (d) => { dmDocs = d; dmLoaded = true; migrateOldDm(); Object.keys(d).forEach(checkDm); notifyFriends(); });
    }
  }
  route();
});

window.addEventListener('hashchange', hidePreview);
// 뒤로가기 처리 중에 기록 칸의 옛 주소로 잠깐 바뀌는 건 무시해요
let hereHash = location.hash;
window.addEventListener('hashchange', () => { if (location.hash === hereHash && routedOnce) return; hereHash = location.hash; route(); });
let routedOnce = false;

// #/            로그인 또는 로비
// #/room/CODE   게임 방 (초대 링크)
function route() {
  if (!authReady) return;
  routedOnce = true; hereHash = location.hash;
  setGameFull(false);
  setPhonePlay(false);
  document.documentElement.classList.remove('wroom-on', 'gbg-on');
  if (!isPhone()) exitOurFull(); // 휴대폰은 앱 전체를 가로 전체 화면으로 유지
  cleanup?.();
  cleanup = null;
  profileListeners.clear();
  document.querySelector('.closet-pop')?.remove(); // 화면을 옮기면 옷장 창은 닫아요
  if (naverPending) {
    $app.innerHTML = `<div class="center fill">${logo('lg')}<p class="muted">네이버로 로그인하는 중…</p></div>`;
    return;
  }

  const hash = location.hash.slice(1) || '/';
  const m = hash.match(/^\/room\/([A-Za-z0-9]{4,8})$/);

  // 시작 화면·로그인 화면 없이 바로 포털. 로그인은 오른쪽 위 '로그인' 버튼(새 창)으로 해요
  if (!user) {
    if (m || hash === '/shop') sessionStorage.setItem('mbg:after', hash); // 로그인 후 초대받은 방(상점)으로 이동
    cleanup = renderLobby();
    if (m) openLogin(true);
    else if (hash === '/shop') openLogin();
    return;
  }
  document.querySelector('.login-pop')?.remove();
  armGuard();
  // 로그인 뒤 로비에서는 배경음악을 끄고, 방(게임)에 들어가면 각 게임 음악이 나와요
  stopBgm();
  const after = sessionStorage.getItem('mbg:after');
  if (after) {
    sessionStorage.removeItem('mbg:after');
    if (after !== hash) { nav(after); return; }
  }
  const cat = hash.match(/^\/cat\/([a-z]+)$/);
  if (!m) setPresence({ state: 'lobby' });
  if (m) cleanup = renderRoom(m[1].toUpperCase());
  else if (hash === '/shop') cleanup = renderShop();
  else cleanup = renderLobby();
}
function bgmOffPref() { try { return localStorage.getItem('og:bgm') === 'off'; } catch { return false; } }
let quitting = false; // '종료'를 누른 뒤에는 배경음악을 다시 켜지 않아요
function hallBgm() {
  if (quitting || bgmPlaying() || bgmOffPref()) return;
  startBgm().then(paintBgmBtns).catch(() => {}); // 이미 소리가 허락된 상태면 바로 다시 나와요
  // 브라우저는 화면을 한 번 눌러야 소리를 허락해요
  const go = () => { if (!quitting && !bgmPlaying() && !bgmOffPref() && !/^#\/room\//.test(location.hash)) startBgm().then(paintBgmBtns).catch(() => {}); };
  document.addEventListener('pointerdown', go, { once: true, capture: true });
}
const BGM_ON = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
const BGM_OFF = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 5M22 9l-5 5"/></svg>';
function paintBgmBtns() {
  const on = bgmPlaying();
  document.querySelectorAll('[data-hbgm]').forEach((b) => { b.innerHTML = on ? BGM_ON : BGM_OFF; b.classList.toggle('off', !on); b.setAttribute('aria-label', on ? '배경음악 끄기' : '배경음악 켜기'); });
}
function bindBgmBtns($root) {
  $root.querySelectorAll('[data-hbgm]').forEach((b) => {
    b.onclick = async (e) => { e.stopPropagation(); if (bgmPlaying()) stopBgm(true); else await startBgm().catch(() => {}); paintBgmBtns(); };
  });
  paintBgmBtns();
}
function startedThisVisit() { try { return sessionStorage.getItem('og:started') === '1'; } catch { return true; } }
function markStarted() { try { sessionStorage.setItem('og:started', '1'); } catch { /* 저장 안 됨 */ } }

// ───────── 로그인 ─────────
// ───────── 앱 안 브라우저(카카오톡·네이버앱·인스타 등) ─────────
// 구글은 앱 안 브라우저에서 로그인을 막아요(disallowed_useragent) → 바깥 브라우저로 열도록 안내해요.
const UA = navigator.userAgent || '';
const IN_APP = /KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|FB_IAB|Line\/|DaumApps|everytimeApp|; wv\)/i.test(UA);
const IS_KAKAO = /KAKAOTALK/i.test(UA);
const IS_ANDROID = /Android/i.test(UA);
// 카카오톡은 바깥 브라우저로 바로 열 수 있어요 (한 번만 시도)
if (IS_KAKAO && !sessionStorage.getItem('og:extTried')) {
  sessionStorage.setItem('og:extTried', '1');
  location.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(location.href)}`;
}
function openExternal() {
  const url = location.href;
  if (IS_KAKAO) { location.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`; return; }
  if (IS_ANDROID) { location.href = `intent://${url.replace(/^https?:\/\//, '')}#Intent;scheme=https;package=com.android.chrome;end`; return; }
  navigator.clipboard?.writeText(url).then(() => toast('주소를 복사했어요. Safari에 붙여 넣어 열어 주세요!'), () => toast(url));
}

// ───────── 앱 설치 (홈 화면 아이콘) ─────────
const IS_IOS = /iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
const isInstalled = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; updateInstallBtn(); });
window.addEventListener('appinstalled', () => { installEvt = null; updateInstallBtn(); document.querySelectorAll('[data-install-cta]').forEach((b) => b.remove()); toast('📲 홈 화면에 O게임 아이콘이 생겼어요!'); });
if ('serviceWorker' in navigator) { const reg = () => navigator.serviceWorker.register('/sw.js').catch(() => {}); if (document.readyState === 'complete') reg(); else window.addEventListener('load', reg); }
function updateInstallBtn() {
  const show = !isInstalled() && !IN_APP && (installEvt || IS_IOS);
  document.querySelectorAll('[data-install]').forEach((b) => { b.hidden = !show; });
}
async function doInstall() {
  if (installEvt) {
    const e = installEvt; installEvt = null;
    e.prompt();
    const r = await e.userChoice.catch(() => null);
    if (r?.outcome !== 'accepted') installEvt = e; // 취소하면 다음에 다시
    updateInstallBtn(); return;
  }
  if (!IS_IOS) { // 안드로이드·PC인데 설치 창을 아직 못 받았을 때: 브라우저 메뉴로 설치
    const $g = document.createElement('div'); $g.className = 'gmenu';
    $g.innerHTML = `<div class="gm-box inst"><img src="/img/app/icon-192.png" alt="" width="72" height="72"><div class="gm-t">O게임 앱 설치</div>
      <ol><li>${IN_APP ? '먼저 <b>크롬 같은 기본 브라우저</b>로 열어 주세요' : '브라우저 오른쪽 위 <b>메뉴(⋮)</b>를 눌러요'}</li><li><b>‘앱 설치’</b> 또는 <b>‘홈 화면에 추가’</b>를 눌러요</li><li>설치하면 아이콘으로 주소창 없이 바로 열려요!</li></ol>
      <div class="gm-btns"><button class="btn primary block" data-x>알겠어요</button></div></div>`;
    $g.onclick = (e) => { if (e.target === $g || e.target.closest('[data-x]')) $g.remove(); };
    document.body.appendChild($g); return;
  }
  // 아이폰 · 아이패드: 사파리 공유 메뉴에서 직접 추가해야 해요
  const $m = document.createElement('div'); $m.className = 'gmenu';
  $m.innerHTML = `<div class="gm-box inst"><img src="/img/app/icon-192.png" alt="" width="72" height="72"><div class="gm-t">홈 화면에 O게임 추가</div>
    <ol><li>사파리 아래(또는 위)의 <b>공유 버튼 <span class="ios-share">⎋</span></b>을 눌러요</li><li>목록을 내려 <b>‘홈 화면에 추가’</b>를 눌러요</li><li>오른쪽 위 <b>‘추가’</b>를 누르면 끝!</li></ol>
    <small>사파리에서만 추가할 수 있어요. 아이콘으로 열면 주소창 없이 꽉 찬 화면으로 즐길 수 있어요.</small>
    <div class="gm-btns"><button class="btn primary block" data-x>알겠어요</button></div></div>`;
  $m.onclick = (e) => { if (e.target === $m || e.target.closest('[data-x]')) $m.remove(); };
  document.body.appendChild($m);
}

// 로그인 새 창: 포털 오른쪽 위 '로그인' 버튼 · 로그인이 필요한 버튼 · 초대 링크로 들어왔을 때
// 아이디: 영문 4~12자 · 닉네임: 한글 1자 = 영문 2자로 쳐서 12칸까지 (한글 6자 · 영문 12자), 띄어쓰기·기호 없이
function idErr(id) {
  if (!id) return '아이디를 입력해 주세요';
  if (!/^[A-Za-z0-9]+$/.test(id)) return '영문과 숫자만 쓸 수 있어요 (한글·기호·띄어쓰기 안 됨)';
  if (!/^[A-Za-z]/.test(id)) return '영문으로 시작해 주세요';
  if (id.length < 4) return '4자 이상으로 정해 주세요';
  if (id.length > 12) return '12자까지예요';
  return '';
}
function nickErr(n) {
  if (!n) return '닉네임을 입력해 주세요';
  if (!/^[A-Za-z0-9가-힣]+$/.test(n)) return '한글·영문·숫자만 쓸 수 있어요 (띄어쓰기·기호 안 됨)';
  if ([...n].length < 2) return '2자 이상으로 정해 주세요';
  if ([...n].reduce((w, ch) => w + (/[가-힣]/.test(ch) ? 2 : 1), 0) > 12) return '너무 길어요 (한글 6자 · 영문 12자까지)';
  return '';
}
function openLogin(invited = false) {
  if (user || document.querySelector('.login-pop')) return;
  const $m = document.createElement('div');
  $m.className = 'login-pop';
  const foot = `<p class="lp-foot">${APP_VERSION} · <a href="/about.html">서비스 소개</a> · <a href="/privacy.html" target="_blank">개인정보 처리방침</a></p>`;
  const busy = (on) => $m.querySelectorAll('button, input').forEach((el) => { if (!el.matches('[data-x]')) el.disabled = on; });
  // ── 로그인 화면 ──
  const showLogin = () => {
    $m.innerHTML = `<div class="lp-box" role="dialog" aria-label="로그인">
      <button class="lp-x" data-x aria-label="닫기">✕</button>
      <div class="lp-logo"><img src="/img/seal-64.webp" alt=""><span>O게임</span></div>
      <p class="lp-t">${invited ? '친구가 당신을 <b>게임</b>에 초대했어요!' : '로그인하고 친구들과 함께 플레이하세요'}</p>
      ${backend.mode === 'mock' ? '<div class="notice">🧪 <b>테스트 모드</b> · 가입한 계정은 이 브라우저에만 저장돼요. 간편 로그인은 임시 플레이어로 들어가요.</div>' : ''}
      <form class="lp-form" data-loginform autocomplete="on">
        <label class="lp-in"><span>아이디</span><input name="id" autocomplete="username" maxlength="12" placeholder="아이디" required></label>
        <label class="lp-in"><span>비밀번호</span><input name="pw" type="password" autocomplete="current-password" maxlength="32" placeholder="비밀번호" required></label>
        <p class="lp-err" data-err></p>
        <button class="lp-go" type="submit">로그인</button>
      </form>
      <button class="lp-join" data-join>회원가입</button>
      <div class="lp-or"><span>간편 로그인</span></div>
      ${IN_APP && (backend.mode !== 'mock' || location.search.includes('inapp')) ? `<div class="inapp-note"><p>⚠️ 지금은 <b>앱 안의 브라우저</b>라서 <b>구글 로그인이 막혀 있어요.</b><br>네이버로 로그인하거나, 바깥 브라우저로 열어 주세요.</p>
        <button class="btn primary sm" data-ext>${IS_ANDROID || IS_KAKAO ? '🌐 바깥 브라우저로 열기' : '🔗 주소 복사 (Safari에 붙여 넣기)'}</button></div>` : ''}
      <div class="lp-sns">
        <button class="lp-round google" data-p="google" aria-label="Google로 로그인"><span class="ico">G</span><small>Google</small></button>
        <button class="lp-round naver" data-p="naver" aria-label="네이버로 로그인"><span class="ico">N</span><small>네이버</small></button>
      </div>
      ${foot}
    </div>`;
    $m.querySelector('[data-ext]')?.addEventListener('click', openExternal);
    $m.querySelector('[data-join]').onclick = showJoin;
    const $f = $m.querySelector('[data-loginform]');
    $f.onsubmit = async (e) => {
      e.preventDefault();
      const id = $f.id.value.trim(), pw = $f.pw.value;
      const $e = $m.querySelector('[data-err]');
      if (!id || !pw) { $e.textContent = '아이디와 비밀번호를 입력해 주세요'; return; }
      busy(true); $e.textContent = '';
      markStarted();
      try { await backend.signInId(id, pw); } catch (err) { $e.textContent = err.message; busy(false); }
    };
    $m.querySelectorAll('[data-p]').forEach((b) => {
      b.onclick = async () => {
        if (IN_APP && b.dataset.p === 'google' && backend.mode !== 'mock') { toast('앱 안 브라우저에서는 구글 로그인이 안 돼요. 네이버로 로그인하거나 바깥 브라우저로 열어 주세요'); return; }
        markStarted();
        try { await backend.signIn(b.dataset.p, {}); } catch (e) { toast(e.message); }
      };
    });
    setTimeout(() => $m.querySelector('[name=id]')?.focus({ preventScroll: true }), 50);
  };
  // ── 회원가입 화면 ──
  const showJoin = () => {
    const today = new Date().toISOString().slice(0, 10);
    $m.innerHTML = `<div class="lp-box join" role="dialog" aria-label="회원가입">
      <button class="lp-x" data-x aria-label="닫기">✕</button>
      <button class="lp-back" data-back aria-label="로그인으로">‹ 로그인</button>
      <h3 class="lp-h">회원가입</h3>
      <form class="lp-form" data-joinform autocomplete="on" novalidate>
        <div class="lp-in"><span>아이디</span><div class="lp-dup"><input name="id" autocomplete="username" maxlength="12" placeholder="영문+숫자 4~12자"><button type="button" class="lp-chk" data-chk="id">중복확인</button></div><i data-m="id"></i></div>
        <label class="lp-in"><span>비밀번호</span><input name="pw" type="password" autocomplete="new-password" maxlength="32" placeholder="영문+숫자+특수기호 8자 이상"><i data-m="pw"></i></label>
        <label class="lp-in"><span>비밀번호 확인</span><input name="pw2" type="password" autocomplete="new-password" maxlength="32" placeholder="한 번 더 입력"><i data-m="pw2"></i></label>
        <div class="lp-in"><span>닉네임 <small>게임에서 보이는 이름</small></span><div class="lp-dup"><input name="nick" maxlength="12" placeholder="한글 6자 · 영문 12자까지"><button type="button" class="lp-chk" data-chk="nick">중복확인</button></div><i data-m="nick"></i></div>
        <label class="lp-in"><span>생년월일</span><input name="birth" type="date" min="1920-01-01" max="${today}"><i data-m="birth"></i></label>
        <label class="lp-in"><span>이메일</span><input name="email" type="email" autocomplete="email" maxlength="60" placeholder="name@example.com"><i data-m="email"></i></label>
        <div class="lp-in"><span>성별</span><div class="lp-seg" role="radiogroup">
          <label><input type="radio" name="gender" value="m"><b>남자</b></label>
          <label><input type="radio" name="gender" value="f"><b>여자</b></label></div><i data-m="gender"></i></div>
        <label class="lp-agree"><input type="checkbox" name="agree"><span><b>[필수]</b> 개인정보 수집·이용에 동의해요<small>아이디·생년월일·이메일·성별을 회원 관리에만 쓰고, 탈퇴하면 지워요. <a href="/privacy.html" target="_blank">자세히</a></small></span></label>
        <p class="lp-err" data-err></p>
        <button class="lp-go" type="submit">가입하고 시작하기</button>
      </form>
      ${foot}
    </div>`;
    $m.querySelector('[data-back]').onclick = showLogin;
    const $f = $m.querySelector('[data-joinform]');
    const checked = { id: '', nick: '' }; // 중복확인을 통과한 값
    const msg = (k, t, good) => { const $i = $f.querySelector(`[data-m="${k}"]`); if ($i) { $i.textContent = t || (good ? '✓ 사용할 수 있어요' : ''); $i.classList.toggle('ok', !t && !!good); } return !t; };
    $f.querySelectorAll('[data-chk]').forEach(($b) => {
      $b.onclick = async () => {
        const k = $b.dataset.chk, v = $f[k].value.trim();
        const bad = k === 'id' ? idErr(v) : nickErr(v);
        if (bad) return msg(k, bad);
        $b.disabled = true;
        try {
          const free = k === 'id' ? await backend.checkId(v) : await backend.checkNick(v);
          if (free) { checked[k] = v.toLowerCase(); msg(k, '', true); }
          else { checked[k] = ''; msg(k, k === 'id' ? '이미 쓰고 있는 아이디예요' : '이미 쓰고 있는 닉네임이에요'); }
        } catch (err) { msg(k, '확인하지 못했어요. 잠시 후 다시 눌러 주세요'); }
        $b.disabled = false;
      };
    });
    ['id', 'nick'].forEach((k) => $f[k].addEventListener('input', () => { if (checked[k] && checked[k] !== $f[k].value.trim().toLowerCase()) { checked[k] = ''; msg(k, ''); } }));
    const check = () => {
      const id = $f.id.value.trim(), pw = $f.pw.value, pw2 = $f.pw2.value, birth = $f.birth.value, email = $f.email.value.trim();
      const g = $f.querySelector('[name=gender]:checked')?.value || '';
      let ok = true;
      ok = msg('id', idErr(id) || (checked.id !== id.toLowerCase() ? '아이디 중복확인을 해 주세요' : ''), checked.id === id.toLowerCase()) && ok;
      const nick = $f.nick.value.trim();
      ok = msg('nick', nickErr(nick) || (checked.nick !== nick.toLowerCase() ? '닉네임 중복확인을 해 주세요' : ''), checked.nick === nick.toLowerCase()) && ok;
      ok = msg('pw', pw.length < 8 ? '8자 이상으로 정해 주세요' : !/[a-zA-Z]/.test(pw) || !/\d/.test(pw) || !/[^A-Za-z0-9]/.test(pw) ? '영문 + 숫자 + 특수기호(!@#$ 등)를 모두 넣어 주세요' : /\s/.test(pw) ? '띄어쓰기는 쓸 수 없어요' : '') && ok;
      ok = msg('pw2', pw2 !== pw || !pw2 ? '비밀번호가 서로 달라요' : '') && ok;
      let age = -1;
      if (/^\d{4}-\d{2}-\d{2}$/.test(birth)) { const b = new Date(birth), n = new Date(); age = n.getFullYear() - b.getFullYear() - ((n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) ? 1 : 0); }
      ok = msg('birth', age < 0 || age > 110 ? '생년월일을 골라 주세요' : age < 14 ? '만 14세 미만은 보호자 동의가 필요해서 아직 가입할 수 없어요' : '') && ok;
      ok = msg('email', !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? '이메일 주소를 확인해 주세요' : '') && ok;
      ok = msg('gender', !g ? '성별을 골라 주세요' : '') && ok;
      if (!$f.agree.checked) { ok = false; $m.querySelector('[data-err]').textContent = '개인정보 수집·이용에 동의해야 가입할 수 있어요'; }
      else $m.querySelector('[data-err]').textContent = '';
      return ok ? { id, pw, nick: $f.nick.value.trim(), birth, email, gender: g } : null;
    };
    $f.oninput = () => { if ($f.dataset.tried) check(); };
    $f.onsubmit = async (e) => {
      e.preventDefault();
      $f.dataset.tried = '1';
      const data = check();
      if (!data) return;
      busy(true);
      markStarted();
      try { await backend.signUp(data); toast(`${data.nick}님, 환영해요! 🎉`); }
      catch (err) { $m.querySelector('[data-err]').textContent = err.message; busy(false); }
    };
    setTimeout(() => $f.id.focus({ preventScroll: true }), 50);
  };
  $m.onclick = (e) => { if (e.target.closest('[data-x]')) $m.remove(); }; // 바깥을 눌러도 닫히지 않아요 (X 버튼으로만)
  showLogin();
  document.body.appendChild($m);
}

// ───────── 공통 헤더 ─────────
function header() {
  return `
    <header class="top">
      <a href="#/" class="brand">${logo('sm')}${backend.mode === 'mock' ? '<span class="test-chip">TEST</span>' : ''}</a>
      <span class="row"><a class="fr-badge" data-frbadge href="#/" hidden></a><button class="btn ghost sm install-btn" data-install hidden>📲 앱 설치</button><button class="btn ghost sm" data-logout>로그아웃</button></span>
    </header>`;
}
function bindHeader() {
  updateFriendBadge();
  updateInstallBtn();
  const $in = $app.querySelector('[data-install]'); if ($in) $in.onclick = doInstall;
  const $lo = $app.querySelector('[data-logout]'); if ($lo) $lo.onclick = async () => {
    nav('#/');
    pushPresence(true);
    await backend.signOut();
  };
}

// ───────── 로비 (게임 선택) ─────────
const COLLAPSE_KEY = 'og:profileCollapsed';

// 포털 로비: 머리줄(로고·내 정보·친구·메뉴) → 큰 배너(추천 게임) → All Games(분류 탭 + 게임 카드) → 게임 방법 영상 → 바닥글
// 배경 그림·인물·문 없이 깔끔한 웹 포털 모양. 로그인 뒤에는 배경음악이 나오지 않아요.
const NEW_GAMES = ['hiddenword', 'stock'];
// 새 썸네일 그림(16:10)이 있는 게임 · 큰 배너 그림(3:1)이 있는 게임 — 없으면 코드로 그린 그림을 써요
const THUMBS = new Set(['assassin', 'avalon', 'chosung', 'combo', 'dongsang', 'drawrelay', 'hiddenword', 'janggi', 'lexio', 'memorypoker', 'merge', 'mystery', 'numbers', 'omok', 'parade', 'rummikub', 'seedpoker', 'skullking', 'splendor', 'stock', 'tichu', 'typing', 'underdog']);
const GAME_BG = new Set(['assassin', 'avalon', 'chosung', 'combo', 'dongsang', 'drawrelay', 'hiddenword', 'janggi', 'lexio', 'memorypoker', 'merge', 'mystery', 'numbers', 'omok', 'parade', 'rummikub', 'seedpoker', 'skullking', 'splendor', 'stock', 'tichu', 'typing', 'underdog']);
const BANNER_IMG = new Set(['hiddenword', 'stock', 'splendor']);
const thumbHtml = (g) => (THUMBS.has(g.id) ? `<img class="pt-img" src="/img/thumb/${g.id}.webp" alt="" loading="lazy" decoding="async">` : g.art);
// 카드 왼쪽 위 리본: 혼자서만 하는 게임 = 솔로, AI와 할 수 있는 게임 = AI, 나머지는 리본 없음
const RIBBON_OF = { combo: ['1VS1', 'duel'], omok: ['1VS1', 'duel'], janggi: ['1VS1', 'duel'], dongsang: ['협동', 'coop'], drawrelay: ['협동', 'coop'], typing: ['팀전', 'team'], tichu: ['팀전', 'team'], merge: ['솔로', 'solo'] };
const RIBBON = (g) => RIBBON_OF[g.id] || null;
// All Games 옆 드롭박스: 게임 성격 (여러 개)
const GENRES = ['전략', '카드', '두뇌', '암기', '눈치', '순발력', '심리', '추리', '단어', '타일', '파티', '퍼즐'];
const GENRE_OF = {
  numbers: ['눈치', '심리'], mystery: ['추리', '두뇌'], combo: ['순발력', '두뇌'], seedpoker: ['심리', '카드'], memorypoker: ['암기', '카드'],
  stock: ['추리', '전략'], hiddenword: ['추리', '단어'], typing: ['순발력', '단어', '파티'], assassin: ['심리', '추리', '파티'], dongsang: ['눈치', '단어', '파티'],
  drawrelay: ['파티', '순발력'], underdog: ['전략', '눈치'], tichu: ['카드', '전략'], chosung: ['단어', '순발력'], rummikub: ['타일', '전략'],
  merge: ['퍼즐'], omok: ['전략', '두뇌'], janggi: ['전략', '두뇌'], lexio: ['타일', '전략'], skullking: ['카드', '심리'],
  parade: ['카드', '전략'], kkumtle: ['순발력', '파티'], splendor: ['전략', '카드'], avalon: ['심리', '추리', '파티'],
};
const BANNERS = [
  { id: 'hiddenword', tone: '#2a3474', line1: 'AI가 매기는 단어 유사도!', line2: '내 단어는 숨기고, 상대의 단어는 찾아내라' },
  { id: 'stock', tone: '#4a3412', line1: '숨은 규칙을 추리하라', line2: '일곱 회사의 주가, 그 비밀을 먼저 아는 자가 부자가 된다' },
  { id: 'splendor', tone: '#123a4a', line1: '보석으로 쌓는 상인의 길', line2: '귀족의 방문을 받아 최고의 상인이 되어라' },
  { id: 'skullking', tone: '#3a1220', line1: '몇 판을 이길까? 정확히 맞혀라', line2: '해적들의 예측 트릭 테이킹 대결' },
  { id: 'seedpoker', tone: '#14402a', line1: '낮은 카드에 높은 시드!', line2: '심리 베팅으로 판을 뒤집어라' },
];
const VIDEO_GAMES = ['hiddenword', 'stock', 'splendor', 'skullking', 'lexio', 'seedpoker', 'parade', 'rummikub', 'tichu', 'avalon', 'assassin', 'memorypoker', 'mystery', 'numbers', 'combo', 'underdog', 'omok', 'janggi', 'chosung', 'dongsang', 'drawrelay', 'kkumtle', 'merge', 'typing'];
const portal = { slide: 0, timer: 0, vid: 'hiddenword', genre: '' };

function portalCard(g) {
  const rb = g.comingSoon ? ['준비중', 'soon'] : RIBBON(g);
  const badge = rb ? `<i class="pt-ribbon ${rb[1]}"><b>${rb[0]}</b></i>` : '';
  return `<button class="pt-card ${g.comingSoon ? 'soon' : ''}" data-game="${g.id}" aria-label="${esc(g.name)} 방 만들기">
    <span class="pt-thumb">${thumbHtml(g)}${badge}</span>
    <span class="pt-info"><span class="pt-title"><b>${esc(g.name)}</b>${hasAI(g.id) && !g.comingSoon ? '<i class="pt-aimark" title="AI와 함께 할 수 있어요">AI</i>' : ''}</span><small>👥 ${playerCount(g)} · ⏱ ${esc(g.duration || '')}</small><span class="pt-tags">${(GENRE_OF[g.id] || []).map((t) => `<i>#${t}</i>`).join('')}</span><span class="pt-desc">${esc(g.description)}</span>
      ${user ? `<span class="pt-rec" data-rec="${g.id}">${recordLine(g.id)}</span>` : ''}</span>
  </button>`;
}

// 메뉴 옆 '앱설치로 간편하게 이용하세요' (설치했으면 안 보여요)
const installCta = () => (isInstalled() ? '' : '<button class="pt-install-cta" data-install-cta><span class="pt-ic-ico">📲</span><span class="pt-ic-t">앱설치로 간편하게 이용하세요</span></button>');
async function makeRoom(game, $btn) {
  if (!user) return openLogin();
  if (game.comingSoon) return toast('곧 열릴 게임이에요! 조금만 기다려 주세요');
  if ($btn) $btn.disabled = true;
  try { const code = await backend.createRoom((c) => R.newRoom(c, game, me())); nav(`#/room/${code}`); }
  catch (e) { toast(e.message); if ($btn) $btn.disabled = false; }
}

function renderLobby() {
  const authed = !!user;
  const my = authed ? me() : null;
  const s = summarize(profile);
  const banners = BANNERS.filter((b) => getGame(b.id));
  const vids = VIDEO_GAMES.filter((id) => getGame(id) && !getGame(id).comingSoon && !getGame(id).hidden);
  if (!vids.includes(portal.vid)) portal.vid = vids[0];
  document.documentElement.classList.add('portal-on');
  $app.innerHTML = `
    <main class="portal">
      <header class="pt-head"><div class="pt-wrap pt-head-in">
        <span class="pt-head-l"><span class="pt-tag"><b>친구와 함께</b> 즐기는 무료 보드게임 포털</span>
          <a class="pt-shop" href="#/shop" data-shop title="인장으로 꾸미기 아이템을 사요">${SHOP_SVG}<b>상점</b></a></span>
        <a class="pt-logo" href="#/" data-home aria-label="O게임 메인 화면"><img src="/img/seal-64.webp" alt=""><span>O게임</span></a>
        ${!authed ? `<span class="pt-me">${installCta()}<button class="pt-btn pt-loginbtn" data-login>로그인</button></span>` : `<span class="pt-me">
          <button class="pt-btn pt-myinfo" data-sheet="profile" title="내 정보 · 아바타 · 전적">내 정보</button>
          <button class="pt-btn gold" data-code>초대 코드</button>
          ${installCta()}<button class="pt-btn icon" data-hmenu aria-label="메뉴"><span class="fr-badge" data-frbadge hidden></span><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
        </span>`}
      </div>
      ${authed ? `<div class="hmenu pt-menu" hidden>
        <button data-sheet="profile">📜 내 정보 · 전적</button>
        <button data-closet>👗 옷장 (아바타 꾸미기)</button>
        <button data-sheet="friends">👥 친구</button>
        <button data-install hidden>📲 앱 설치</button>
        <button data-logout>🔓 로그아웃</button>
        <button data-quit>⏻ 게임 종료</button>
      </div>` : ''}</header>

      <section class="pt-hero" aria-label="추천 게임">
        ${banners.map((b, i) => { const g = getGame(b.id); const big = BANNER_IMG.has(g.id); return `<div class="pt-slide ${i === portal.slide ? 'on' : ''} ${big ? 'big' : ''}" style="--tone:${b.tone}${big ? `;--bimg:url(/img/banner/${g.id}.webp)` : ''}" data-slide="${i}">
          ${big ? '' : `<div class="pt-slide-art ${THUMBS.has(g.id) ? 'wide' : ''}">${thumbHtml(g)}</div>`}
          <div class="pt-wrap pt-slide-in">${NEW_GAMES.includes(g.id) ? '<span class="pt-slide-k">新 NEW</span>' : '<span class="pt-slide-k">HOT</span>'}
            <h2>${esc(g.name)}</h2><p>${esc(b.line1)}<br>${esc(b.line2)}</p>
            <button class="pt-play" data-go="${g.id}">▶ 지금 플레이</button></div>
        </div>`; }).join('')}
        <button class="pt-arrow l" data-arrow="-1" aria-label="이전"><svg viewBox="0 0 24 48" width="22" height="44" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M20 2L4 24l16 22"/></svg></button>
        <button class="pt-arrow r" data-arrow="1" aria-label="다음"><svg viewBox="0 0 24 48" width="22" height="44" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 2l16 22L4 46"/></svg></button>
        <div class="pt-dots">${banners.map((_, i) => `<button class="${i === portal.slide ? 'on' : ''}" data-dot="${i}" aria-label="${i + 1}번 배너"></button>`).join('')}</div>
      </section>

      <section class="pt-wrap pt-games">
        <div class="pt-sec-h"><span class="pt-sec-l"><h3>All Games</h3>
          <select class="pt-genre" data-genre aria-label="게임 종류 고르기"><option value="">전체 게임</option>${GENRES.map((t) => `<option value="${t}" ${portal.genre === t ? 'selected' : ''}>${t} 게임</option>`).join('')}</select></span>
          <span class="pt-cnt" data-cnt></span></div>
        <div class="pt-grid" data-grid></div>
      </section>

      <section class="pt-wrap pt-video">
        <div class="pt-vsel"><select data-vid aria-label="게임 방법 영상 고르기">${vids.map((id) => `<option value="${id}" ${id === portal.vid ? 'selected' : ''}>${esc(getGame(id).name)} 게임 방법</option>`).join('')}</select><span>◁ 동영상 선택하기</span></div>
        <div class="pt-vbox"><video data-vplayer controls preload="metadata" playsinline src="/video/rules/${portal.vid}.mp4"></video></div>
        <button class="pt-go" data-vgo>${esc(getGame(portal.vid).name)} 바로가기</button>
      </section>

      <footer class="pt-foot"><div class="pt-wrap">
        <div class="pt-foot-l"><b>O게임</b> · 친구와 함께하는 온라인 보드게임</div>
        <div>문의 : milkangel8@naver.com</div>
        <div>게임 이름은 원작·방송과 관계없이 팬이 만든 놀이용 이름이 포함되어 있어요. Copyright © O게임. All Rights Reserved.</div>
      </div></footer>

      ${authed ? `<div class="hsheet" data-s="profile" hidden><div class="hsheet-box"><button class="hsheet-x" data-close aria-label="닫기">✕</button><section class="profile" id="profile"></section></div></div>
      <div class="hsheet" data-s="friends" hidden><div class="hsheet-box"><button class="hsheet-x" data-close aria-label="닫기">✕</button><section class="panel friends" id="friends"></section></div></div>` : ''}
    </main>`;
  const $p = $app.querySelector('.portal');
  // 가운데 로고: 메인 화면(맨 위)으로
  $p.querySelector('[data-home]').onclick = (e) => { e.preventDefault(); $p.scrollTo({ top: 0, behavior: 'smooth' }); if (location.hash && location.hash !== '#/') nav('#/'); };
  $p.querySelector('[data-login]')?.addEventListener('click', () => openLogin());
  $p.querySelector('[data-shop]').onclick = (e) => { e.preventDefault(); sfxTap(); if (!user) { sessionStorage.setItem('mbg:after', '/shop'); openLogin(); } else nav('#/shop'); };
  $p.querySelector('[data-install-cta]')?.addEventListener('click', doInstall);
  let tick = 0, onProf = null;
  if (authed) {
    bindHeader();
    armGuard();
    drawProfile();
    drawFriends();
    friendListeners.add(drawFriends);
    tick = setInterval(drawFriends, 20000);
    // 프로필(사진·이름·인장)은 로그인 직후 조금 늦게 와요 → 오면 머리줄을 다시 그려요
    onProf = () => {
      const t = summarize(profile), m2 = me();
      const $s = $p.querySelector('[data-seal]'); if ($s) $s.textContent = t.garnets;
      if (nickEdit === null) drawProfile();
      refreshGameRecords();
    };
    profileListeners.add(onProf);
    if (profile) onProf();
  }

  // 게임 카드
  const drawGrid = () => {
    const list = GAMES.filter((g) => !g.hidden && (!portal.genre || (GENRE_OF[g.id] || []).includes(portal.genre)))
      .sort((a, b) => (a.comingSoon ? 1 : 0) - (b.comingSoon ? 1 : 0) || (NEW_GAMES.includes(b.id) ? 1 : 0) - (NEW_GAMES.includes(a.id) ? 1 : 0));
    const $g = $p.querySelector('[data-grid]');
    $g.innerHTML = list.map(portalCard).join('') || '<p class="pt-empty">아직 게임이 없어요</p>';
    $p.querySelector('[data-cnt]').textContent = `${list.filter((g) => !g.comingSoon).length}개의 게임`;
    hidePreview();
    $g.querySelectorAll('[data-game]').forEach((el) => {
      bindPreview(el, getGame(el.dataset.game));
      el.onclick = () => { if (justPreviewed(el)) return; hidePreview(); makeRoom(getGame(el.dataset.game), el); };
    });
  };
  drawGrid();
  $p.querySelector('[data-genre]').onchange = (e) => { portal.genre = e.target.value; drawGrid(); };

  // 배너: 5초마다 넘어가요
  const show = (i) => {
    portal.slide = (i + banners.length) % banners.length;
    $p.querySelectorAll('.pt-slide').forEach((el, k) => el.classList.toggle('on', k === portal.slide));
    $p.querySelectorAll('[data-dot]').forEach((el, k) => el.classList.toggle('on', k === portal.slide));
  };
  const restart = () => { clearInterval(portal.timer); portal.timer = setInterval(() => show(portal.slide + 1), 5000); };
  restart();
  $p.querySelectorAll('[data-arrow]').forEach((b) => { b.onclick = () => { show(portal.slide + Number(b.dataset.arrow)); restart(); }; });
  $p.querySelectorAll('[data-dot]').forEach((b) => { b.onclick = () => { show(Number(b.dataset.dot)); restart(); }; });
  $p.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => makeRoom(getGame(b.dataset.go), b); });

  // 게임 방법 영상
  const $sel = $p.querySelector('[data-vid]'), $v = $p.querySelector('[data-vplayer]'), $vgo = $p.querySelector('[data-vgo]');
  $sel.onchange = () => { portal.vid = $sel.value; $v.src = `/video/rules/${portal.vid}.mp4`; $vgo.textContent = `${getGame(portal.vid).name} 바로가기`; };
  $vgo.onclick = () => makeRoom(getGame(portal.vid), $vgo);

  // 메뉴 · 시트 (로그인했을 때만)
  const $menu = $p.querySelector('.pt-menu');
  if ($menu) {
  $p.querySelector('[data-hmenu]').onclick = (e) => { e.stopPropagation(); $menu.hidden = !$menu.hidden; };
  $p.addEventListener('click', (e) => { if (!e.target.closest('.hmenu, [data-hmenu]')) $menu.hidden = true; });
  $p.querySelectorAll('[data-sheet]').forEach((b) => { b.onclick = () => { $menu.hidden = true; $p.querySelector(`.hsheet[data-s="${b.dataset.sheet}"]`).hidden = false; }; });
  $p.querySelectorAll('.hsheet').forEach(($s) => { $s.onclick = (e) => { if (e.target === $s || e.target.closest('[data-close]')) $s.hidden = true; }; });
  $p.querySelector('[data-quit]').onclick = () => { $menu.hidden = true; exitAsk(); };
  $p.querySelector('[data-closet]').onclick = () => { $menu.hidden = true; openCloset(); };
  $p.querySelector('[data-code]').onclick = () => joinByCode();
  }
  return () => {
    clearInterval(portal.timer); clearInterval(tick); hidePreview();
    friendListeners.delete(drawFriends); if (onProf) profileListeners.delete(onProf);
    document.documentElement.classList.remove('portal-on');
  };
}

// ───────── 상점: 인장으로 꾸미기 아이템 사기 ─────────
// 상점 간판 그림 (줄무늬 차양 + 진열장 + 인장)
const SHOP_SVG = `<svg class="shop-ic" viewBox="0 0 64 64" aria-hidden="true">
  <defs><linearGradient id="shg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe39a"/><stop offset="1" stop-color="#c8902e"/></linearGradient></defs>
  <rect x="9" y="27" width="46" height="31" rx="3" fill="#3a2414" stroke="url(#shg)" stroke-width="2.5"/>
  <rect x="15" y="34" width="16" height="15" rx="2" fill="#1d120a" stroke="#c8902e" stroke-width="1.6"/>
  <circle cx="23" cy="41.5" r="4.2" fill="url(#shg)"/><circle cx="23" cy="41.5" r="2" fill="#8a2e1e"/>
  <rect x="36" y="34" width="13" height="24" rx="2" fill="#5a3a1e" stroke="#c8902e" stroke-width="1.6"/><circle cx="46" cy="47" r="1.3" fill="#ffe39a"/>
  <path d="M5 14 L59 14 L56 27 Q52.6 31.5 49.3 27 Q46 31.5 42.6 27 Q39.3 31.5 36 27 Q32.6 31.5 29.3 27 Q26 31.5 22.6 27 Q19.3 31.5 16 27 Q12.6 31.5 8 27 Z" fill="#b8282f" stroke="url(#shg)" stroke-width="2" stroke-linejoin="round"/>
  <path d="M16 14 L15 27 M29.3 14 L28.6 27 M42.6 14 L43 27 M52 14 L54 27" stroke="#f4ead2" stroke-width="5.5" opacity=".92"/>
  <path d="M8 14 L32 4 L56 14" fill="none" stroke="url(#shg)" stroke-width="2.6" stroke-linejoin="round"/>
</svg>`;
const shopUi = { cat: 'all', try: null, busy: false };
function renderShop() {
  hidePreview();
  document.documentElement.classList.add('portal-on');
  $app.innerHTML = `<main class="portal shop">
    <header class="pt-head"><div class="pt-wrap pt-head-in">
      <a class="sh-back" href="#/" data-home>‹ <span>포털로</span></a>
      <span class="sh-title">${SHOP_SVG}<b>O게임 상점</b></span>
      <span class="pt-me"><span class="sh-wallet" title="보유한 O의 인장">${GARNET}<b data-wallet>0</b><small>보유 인장</small></span></span>
    </div></header>
    <div class="pt-wrap sh-body">
      <aside class="sh-me" data-me></aside>
      <section class="sh-main">
        <nav class="sh-tabs" data-tabs></nav>
        <p class="sh-cathint" data-cathint></p>
        <div class="sh-shelf" data-grid></div>
        <p class="sh-note">${GARNET}<span><b>O의 인장</b>은 게임에서만 얻는 무료 포인트예요. 돈으로 살 수 없고, 상점에서 써도 <b>티어는 내려가지 않아요</b>.</span></p>
      </section>
    </div>
  </main>`;
  const $p = $app.querySelector('.shop');
  $p.querySelector('[data-home]').onclick = (e) => { e.preventDefault(); nav('#/'); };
  const draw = () => {
    if (!$p.isConnected) return;
    const owned = profile?.owned || {};
    const eq = equipOf(profile);
    const my = me();
    const have = profile?.garnets || 0;
    $p.querySelector('[data-wallet]').textContent = have;
    // 왼쪽: 내 모습 미리보기 (고른 아이템을 입혀 봐요)
    const tryIt = shopUi.try && itemById(shopUi.try);
    const look = { ...my, frame: eq.frame || '', bubble: eq.bubble || '', wear: { ...my.wear } };
    if (tryIt?.cat === 'frame') look.frame = tryIt.id;
    if (tryIt?.cat === 'bubble') look.bubble = tryIt.id;
    if (tryIt && WEAR_SLOTS.includes(tryIt.cat) && !tryIt.av) look.wear[tryIt.cat] = tryIt.id;
    if (tryIt?.av) { const b = tryIt.sex === 'm' || tryIt.sex === 'f' ? tryIt.sex : cleanAv(my.av).base; look.av = { ...cleanAv(my.av), base: b, ...(cleanAv(my.av).base !== b ? { hair: DEF_HAIR[b] } : {}), [tryIt.cat]: tryIt.id }; }
    $p.querySelector('[data-me]').innerHTML = `
      <div class="sh-stage">
        <span class="sh-try-bub"><span class="bub${bubCls(look)}">안녕하세요! 한 판 해요 🎲</span></span>
        <span class="sh-doll">${avatarImg(look.av, look.wear, 'full')}</span>
        <span class="sh-mini">${avatarF(look, 'lg')}<span>${ttlBadge(my.title)}<b class="sh-myname">${esc(my.name)}</b></span></span>
        ${tryIt ? `<span class="sh-trying">👀 <b>${esc(tryIt.name)}</b> 미리보기</span>` : '<span class="sh-trying muted">아이템을 누르면 미리 볼 수 있어요</span>'}
      </div>
      <button class="mi-closet sh-closet" data-closet>👗 옷장 (가진 아이템 입기)</button>`;
    // 오른쪽: 종류 탭 + 진열장 (이미 가진 건 안 보여요)
    const tabs = [{ id: 'all', name: '전체', icon: '✦' }, ...SHOP_CATS];
    $p.querySelector('[data-tabs]').innerHTML = tabs.map((t) => `<button class="${shopUi.cat === t.id ? 'on' : ''}" data-cat="${t.id}"><i>${t.icon}</i>${t.name}</button>`).join('');
    $p.querySelector('[data-cathint]').textContent = shopUi.cat === 'all' ? '아이템을 누르면 왼쪽에서 미리 보고 살 수 있어요' : SHOP_CATS.find((c) => c.id === shopUi.cat)?.hint || '';
    const card = (it) => {
      const poor = have < it.price;
      const myAv = cleanAv(me().av);
      const prev = it.cat === 'hair' ? `<span class="sh-pv-item hair">${avatarImg({ ...myAv, base: it.sex, hair: it.id, top: '' }, {}, 'bust')}</span>`
        : it.av ? `<span class="sh-pv-item topx">${topOnlyImg(it.id)}</span>`
        : it.cat === 'top' || it.cat === 'bg' ? `<span class="sh-pv-item ${it.cat}">${itemImg(it.id)}</span>`
        : it.cat === 'frame' ? `<span class="afr fr-${it.id} lg"><span class="avatar lg sh-blank"></span></span>`
        : it.cat === 'bubble' ? `<span class="bub${bubCls({ bubble: it.id })}">반가워요!</span>` : '';
      return `<article class="sh-item ${shopUi.try === it.id ? 'trying' : ''}" data-pick="${it.id}" role="button" tabindex="0">
        ${it.tag ? `<span class="sh-tag">${esc(it.tag)}</span>` : ''}
        <div class="sh-pv">${prev}</div>
        <div class="sh-info"><b>${it.sex ? `<i class="sxi ${it.sex === 'u' ? '' : it.sex}">${it.sex === 'u' ? '♀♂' : SEX[it.sex]}</i> ` : ''}${esc(it.name)}</b><span class="sh-price ${poor ? 'poor' : ''}">${GARNET}<b>${it.price}</b></span></div>
      </article>`;
    };
    const sale = (cat, sex) => SHOP_ITEMS.filter((it) => it.cat === cat && it.price > 0 && !owned[it.id] && (!sex || it.sex === sex || it.sex === 'u'));
    const block = (title, list, empty = '모두 가지고 있어요! 옷장에서 꾸며 보세요') => `<h4 class="sh-sec">${title}</h4><div class="sh-grid">${list.length ? list.map(card).join('') : `<p class="sh-empty">${empty}</p>`}</div>`;
    const cats = shopUi.cat === 'all' ? SHOP_CATS : SHOP_CATS.filter((c) => c.id === shopUi.cat);
    let html = '';
    for (const c of cats) {
      if (c.id === 'hair' || c.id === 'top') {
        const sx = shopUi.sex || cleanAv(me().av).base;
        const list = sale(c.id).filter((it) => it.av && (it.sex === sx || it.sex === 'u')).sort((a, b) => (a.sex === 'u') - (b.sex === 'u'));
        html += `<h4 class="sh-sec">${c.icon} ${c.name} <span class="cl-sexf sh-sexf">${[['m', '♂ 남자'], ['f', '♀ 여자']].map(([k, t]) => `<button class="${sx === k ? 'on' : ''}" data-shsex="${k}">${t}</button>`).join('')}</span></h4><div class="sh-grid">${list.length ? list.map(card).join('') : '<p class="sh-empty">모두 가지고 있어요! 옷장에서 꾸며 보세요</p>'}</div>`;
      }
      else if (c.id === 'title') {
        const ctx = { fame: !!fameMine() };
        const todo = TITLES.filter((t) => !titleProgress(profile, t, ctx).done);
        html += `<h4 class="sh-sec">🏷 칭호 <small>인장으로 살 수 없고, 게임 기록으로 얻어요</small></h4><div class="sh-titles">${todo.length ? todo.map((t) => { const g = titleProgress(profile, t, ctx); return `<div class="sh-ttl">${ttlBadge(t.id)}<span>${esc(t.how)}</span><span class="mi-bar"><i style="width:${Math.round((g.now / g.goal) * 100)}%"></i></span><small>${g.now.toLocaleString()} / ${g.goal.toLocaleString()}</small></div>`; }).join('') : '<p class="sh-empty">모든 칭호를 얻었어요! 👑</p>'}</div>`;
      } else html += block(`${c.icon} ${c.name}`, sale(c.id));
    }
    $p.querySelector('[data-grid]').innerHTML = html;
  };
  const act = async (fn) => {
    if (shopUi.busy) return;
    shopUi.busy = true;
    try { const r = await fn(); if (r?.msg) toast(r.msg); } catch (e) { toast(e.message); } finally { shopUi.busy = false; draw(); }
  };
  const pick = async (id) => {
    const it = itemById(id);
    if (!it) return;
    sfxTap();
    shopUi.try = it.id;
    draw();
    const have = profile?.garnets || 0;
    if (have < it.price) return toast(`인장이 ${it.price - have}개 모자라요. 게임에서 인장을 모아 보세요!`);
    const ok = await askConfirm(`${it.name}\n인장 ${it.price}개로 살까요?\n(남는 인장: ${have - it.price}개)`, { ok: '구매하기', title: '🛒 구매 확인' });
    if (!ok) return;
    return act(async () => {
      const r = await backend.shop(user.uid, 'buy', it.id); sfxCoins(5); shopUi.try = null; const c = it.name.charCodeAt(it.name.length - 1) - 0xac00; const nm = `${it.name}${c >= 0 && c <= 11171 && c % 28 ? '을' : '를'}`;
      if (it.av) {
        const av = cleanAv(profile?.av);
        if (!it.sex || it.sex === 'u' || it.sex === av.base) { try { await backend.saveProfile(user.uid, { av: { ...av, [it.cat]: it.id } }); } catch {} return { msg: `${nm} 샀어요! 바로 입혀 드렸어요 👗` }; }
        return { msg: `${nm} 샀어요! 옷장에서 ${it.sex === 'f' ? '여자' : '남자'} 기본형으로 바꾸면 입을 수 있어요` };
      }
      return { msg: `${nm} 샀어요! 옷장에 넣고 바로 착용했어요 👗` };
    });
  };
  $p.addEventListener('click', async (e) => {
    if (e.target.closest('[data-closet]')) { sfxTap(); return openCloset(); }
    const sx = e.target.closest('[data-shsex]'); if (sx) { sfxTap(); shopUi.sex = sx.dataset.shsex; return draw(); }
    const t = e.target.closest('[data-cat],[data-pick]');
    if (!t) return;
    if (t.dataset.cat) { sfxTap(); shopUi.cat = t.dataset.cat; return draw(); }
    if (t.dataset.pick) return pick(t.dataset.pick);
  });
  $p.addEventListener('keydown', (e) => { const t = e.target.closest?.('[data-pick]'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(t.dataset.pick); } });
  draw();
  profileListeners.add(draw);
  setPresence({ state: 'lobby' });
  return () => { profileListeners.delete(draw); shopUi.try = null; document.documentElement.classList.remove('portal-on'); };
}

// ───────── 휴대폰 뒤로가기 ─────────
// 앱 안에서 화면을 옮겨도 기록을 쌓지 않아요(nav = 주소 바꿔치기). 기록은 [앱] + [지킴이] 두 칸뿐이에요.
// 뒤로가기를 누르면 지킴이 칸이 빠지면서 → 지금 화면에 맞는 '뒤로'를 해요: 창 닫기 · 방→게임장 · 게임장→홀 · 홀→종료 묻기.
// 홀에서 묻는 창이 뜬 상태에서 한 번 더 누르면 남은 기록이 없어 앱이 그대로 꺼져요(휴대폰 기본 동작).
function nav(h) { location.replace(String(h).startsWith('#') ? h : '#' + h); }
const isHallHash = () => !location.hash || location.hash === '#' || location.hash === '#/';
// 크롬(안드로이드)은 사용자가 화면을 누르지 않은 채 쌓은 기록을 뒤로가기 때 건너뛰어요.
// 그래서 ① 휴대폰 뒤로가기를 직접 받는 CloseWatcher가 있으면 그걸 쓰고(기록을 전혀 쌓지 않아 '종료'로 창도 닫혀요),
// ② 없으면 지킴이 기록을 화면을 누를 때마다(사용자 동작 안에서) 다시 쌓아요.
// 휴대폰 뒤로가기 지키기 — 두 겹
//  ① CloseWatcher(크롬 휴대폰): 뒤로가기를 가로채요
//  ② 기록 지킴이(base 위에 guard 한 칸): ①이 빠졌을 때 guard→base로 가면 알아채요
// 어느 화면이든 뒤로가기 = '게임을 종료하시겠습니까?' (열린 창이 있으면 그 창만 닫아요)
// 크롬은 '사용자가 직접 누른 뒤(click/touchend)'에 만든 것만 믿어요. pointerdown은 터치에서 사용자 동작으로 안 쳐줘서
// 예전엔 지킴이가 무시되고 앱이 바로 꺼졌어요 → 누를 때마다(click·touchend·keydown) 사용자 동작으로 다시 만들어요.
const useCW = () => typeof window.CloseWatcher === 'function' && isPhone(); // PC에서는 Esc가 CloseWatcher를 닫아버려서 휴대폰만
let cw = null, cwAct = false, guardInit = false, guardAct = false;
const inApp = () => !!user && !document.querySelector('.start') && !document.querySelector('.exit-ask');
const activeNow = () => (navigator.userActivation ? navigator.userActivation.isActive : true);
function armGuard() {
  if (!inApp()) return;
  const act = activeNow();
  if (useCW() && (!cw || (!cwAct && act))) {
    try { cw?.destroy(); } catch { /* 무시 */ }
    try { cw = new CloseWatcher(); cwAct = act; cw.onclose = () => { cw = null; onBack(); }; } catch { cw = null; }
  }
  // 기록 지킴이도 항상 함께 (CloseWatcher가 안 먹는 순간이 있어서 — 게임 중 뒤로가기로 앱이 꺼지던 문제)
  const st = history.state?.og;
  if (!guardInit) { guardInit = true; guardAct = act; if (st !== 'guard') { history.replaceState({ og: 'base' }, ''); history.pushState({ og: 'guard' }, ''); } return; }
  if (st === 'base') { history.pushState({ og: 'guard' }, '', hereHash || '#/'); guardAct = act; return; } // 뒤로가기로 빠진 지킴이 다시
  if (st !== 'guard') { history.replaceState({ og: 'guard' }, ''); return; } // 주소 바꿔치기로 지워진 표시만 다시
  if (!guardAct && act) { history.replaceState({ og: 'base' }, ''); history.pushState({ og: 'guard' }, '', hereHash || '#/'); guardAct = true; } // 사용자 동작으로 다시 쌓기
}
['click', 'touchend', 'keydown'].forEach((ev) => document.addEventListener(ev, () => armGuard(), true));
document.addEventListener('click', (e) => { // 앱 안 링크(#/...)도 기록을 쌓지 않게
  const a = e.target.closest?.('a[href^="#"]');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
  e.preventDefault(); nav(a.getAttribute('href'));
});
// 게임 완전 종료: 앱 창 닫기 → 막혀 있으면 뒤로가기 한 번으로 꺼지도록 안내
function quitApp($hint) {
  try { stopBgm(); pushPresence(true); } catch { /* 무시 */ }
  const inRoom = hereHash.match(/^#\/room\/([A-Z0-9]+)/);
  quitting = true;
  if (inRoom && user) { const uid = user.uid; cleanup?.(); cleanup = null; backend.mutateRoom(inRoom[1], (r) => R.leave(r, uid)).catch(() => {}); nav('#/'); } // 게임방에 있었으면 나가기 처리 후 로비로
  if (cw) { try { cw.destroy(); } catch { /* 무시 */ } cw = null; }
  try { window.close(); } catch { /* 막힘 */ }
  setTimeout(() => {
    if (document.hidden || !$hint) return;
    $hint.classList.add('quit-now');
    $hint.innerHTML = '<b>뒤로가기를 한 번 더 누르면 종료돼요</b><small>휴대폰 아래쪽 ◁ 버튼 (또는 화면 가장자리에서 밀기)</small>';
    $hint.closest('.gm-box')?.querySelector('[data-yes]')?.setAttribute('hidden', '');
    $hint.closest('.exit-ask')?.classList.add('quitting');
  }, 350);
}
function exitAsk() {
  if (document.querySelector('.exit-ask')) return;
  if (cw) { try { cw.destroy(); } catch { /* 무시 */ } cw = null; } // 묻는 동안 뒤로가기 = 종료
  const $m = document.createElement('div'); $m.className = 'gmenu exit-ask';
  $m.innerHTML = `<div class="gm-box"><img src="/img/seal-64.webp" alt="" width="48" height="48"><div class="gm-t">게임을 종료하시겠습니까?</div>
    <p class="hint">뒤로가기를 한 번 더 눌러도 종료돼요</p>
    <div class="gm-btns row"><button class="btn block" data-x>계속하기</button><button class="btn block gm-out" data-yes>종료</button></div></div>`;
  const stay = () => { quitting = false; $m.remove(); armGuard(); };
  $m.onclick = (ev) => { if (ev.target === $m || ev.target.closest('[data-x]')) stay(); };
  $m.querySelector('[data-yes]').onclick = () => quitApp($m.querySelector('.hint'));
  document.body.appendChild($m);
}
// 뒤로가기 한 번에 할 일: 열린 창 닫기 → 방→게임장 → 게임장→홀 → 홀→종료 묻기
function onBack() {
  const $pop = document.querySelector('.exit-ask, .og-confirm, .ax-pop, .gmenu, .hsheet:not([hidden]), .rot-hint, .hmenu:not([hidden])');
  if ($pop && !$pop.classList.contains('exit-ask')) {
    if ($pop.matches('.hsheet, .hmenu')) $pop.hidden = true;
    else if ($pop.matches('.og-confirm')) $pop.querySelector('[data-no]')?.click();
    else if ($pop.matches('.ax-pop')) $pop.querySelector('.ax-x')?.click();
    else $pop.remove();
    armGuard(); return;
  }
  if ($pop) return;
  exitAsk();
}
window.addEventListener('popstate', (e) => {
  if (e.state?.og !== 'base') return; // 주소 바꿔치기(#...)에도 popstate가 오는데, 그건 뒤로가기가 아니에요
  if (location.hash !== hereHash) history.replaceState({ og: 'base' }, '', hereHash || '#/'); // 옛 주소로 돌아가지 않게
  const $ask = document.querySelector('.exit-ask');
  if ($ask) { quitApp($ask.querySelector('.hint')); return; } // 종료를 묻는 중에 또 뒤로가기 = 종료 (지킴이를 다시 안 쌓아서 한 번 더 누르면 꺼져요)
  onBack();
});

function joinByCode() {
  const $m = document.createElement('div'); $m.className = 'gmenu';
  $m.innerHTML = `<form class="gm-box"><div class="gm-t">초대 코드 입장</div>
    <p class="hint">친구에게 받은 6자리 방 코드를 입력해 주세요</p>
    <input name="code" maxlength="6" placeholder="예: K7PQ2D" autocomplete="off" autocapitalize="characters" class="code-in">
    <div class="gm-btns row"><button type="button" class="btn block" data-x>취소</button><button class="btn primary block">입장</button></div></form>`;
  $m.onclick = (e) => { if (e.target === $m || e.target.closest('[data-x]')) $m.remove(); };
  $m.querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    const code = e.target.code.value.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) return toast('6자리 코드를 입력해 주세요');
    $m.remove(); nav(`#/room/${code}`);
  };
  document.body.appendChild($m);
  setTimeout(() => $m.querySelector('input').focus(), 50);
}

// ───────── 친구 (요청 → 수락) ─────────
// 내 문서(users/{나})에만 기록해요:
//   friends{uid: {at,name,photo}} 친구 · reqOut[uid] 보낸 요청 · reqMeta{uid:{at,...}} 요청 보낸 시각
//   declined{uid: at} 거절한 요청 · unfriended{uid: at} 내가 삭제한 친구
// 상대는 내 문서를 보고 수락/거절/삭제를 자기 쪽에 반영해요.
const fdocs = {};          // 친구·요청 상대 프로필
let incoming = [];         // 나에게 온 요청 (보낸 사람 프로필)
let incomingInit = false;
let friendSubs = {};
let incomingUnsub = null;
const friendListeners = new Set();
const notifyFriends = () => { friendListeners.forEach((fn) => fn()); updateFriendBadge(); };
const nameOf = (p, fb = '친구') => p?.name || p?.authName || fb;
const photoOf = (p) => p?.photo || p?.authPhoto || '';

function visibleIncoming() {
  return incoming.filter((p) => {
    if (profile?.friends?.[p.uid]) return false;
    const dec = profile?.declined?.[p.uid];
    return !(dec && dec >= (p.reqMeta?.[user.uid]?.at || 0));
  });
}
function startFriends() {
  incomingUnsub = backend.watchIncoming(user.uid, (list) => {
    const before = new Set(visibleIncoming().map((p) => p.uid));
    incoming = list;
    if (incomingInit) visibleIncoming().forEach((p) => { if (!before.has(p.uid)) toast(`🔔 ${nameOf(p)}님이 친구 요청을 보냈어요`); });
    incomingInit = true;
    notifyFriends();
  });
  syncFriendSubs();
}
function stopFriends() {
  incomingUnsub?.(); incomingUnsub = null;
  Object.values(friendSubs).forEach((u) => u()); friendSubs = {};
  incoming = []; incomingInit = false;
}
function syncFriendSubs() {
  if (!user) return;
  const ids = new Set([...Object.keys(profile?.friends || {}), ...(profile?.reqOut || [])]);
  ids.forEach((id) => { if (!friendSubs[id]) friendSubs[id] = backend.watchProfile(id, (p) => { fdocs[id] = p; reconcile(); notifyFriends(); checkInvites(id); checkDm(id); }); });
  Object.keys(friendSubs).forEach((id) => { if (!ids.has(id)) { friendSubs[id](); delete friendSubs[id]; } });
  reconcile();
  notifyFriends();
}

// 상대가 수락/거절/삭제한 것을 내 쪽에 반영
let reconciling = false;
function reconcile() {
  if (!user || !profile || reconciling) return;
  const me = user.uid, accepted = [], dropped = [], gone = [];
  (profile.reqOut || []).forEach((id) => {
    const p = fdocs[id];
    if (!p) return;
    const dec = p.declined?.[me];
    if (p.friends?.[me]) accepted.push(id);
    else if (dec && dec >= (profile.reqMeta?.[id]?.at || 0)) dropped.push(id);
  });
  Object.entries(profile.friends || {}).forEach(([id, f]) => {
    const p = fdocs[id];
    const u = p?.unfriended?.[me];
    if (u && u > (f.at || 0) && !p.friends?.[me]) gone.push(id);
  });
  if (!accepted.length && !dropped.length && !gone.length) return;
  reconciling = true;
  editFriends((d) => {
    accepted.forEach((id) => (d.friends[id] = { at: Date.now(), name: nameOf(fdocs[id]), photo: photoOf(fdocs[id]) }));
    [...accepted, ...dropped].forEach((id) => { d.reqOut = d.reqOut.filter((x) => x !== id); delete d.reqMeta[id]; });
    gone.forEach((id) => delete d.friends[id]);
  })
    .then(() => accepted.forEach((id) => toast(`🎉 ${nameOf(fdocs[id])}님이 친구 요청을 수락했어요`)))
    .catch(() => {})
    .finally(() => { reconciling = false; });
}
function editFriends(fn) {
  return backend.updateProfile(user.uid, (d) => {
    d.friends = { ...(d.friends || {}) }; d.reqOut = [...(d.reqOut || [])]; d.reqMeta = { ...(d.reqMeta || {}) };
    d.declined = { ...(d.declined || {}) }; d.unfriended = { ...(d.unfriended || {}) };
    fn(d);
    return d;
  });
}
async function friendAction(act, person) {
  const id = person.uid, now = Date.now();
  if (act === 'request' && visibleIncoming().some((p) => p.uid === id)) act = 'accept'; // 서로 요청하면 바로 친구
  if (act === 'request') {
    await editFriends((d) => { if (!d.reqOut.includes(id)) d.reqOut.push(id); d.reqMeta[id] = { at: now, name: person.name, photo: person.photo }; delete d.unfriended[id]; });
    toast(`${person.name}님에게 친구 요청을 보냈어요`);
  } else if (act === 'accept') {
    await editFriends((d) => { d.friends[id] = { at: now, name: person.name, photo: person.photo }; delete d.declined[id]; delete d.unfriended[id]; d.reqOut = d.reqOut.filter((x) => x !== id); });
    toast(`${person.name}님과 친구가 됐어요!`);
  } else if (act === 'decline') {
    await editFriends((d) => { d.declined[id] = now; });
    toast('친구 요청을 거절했어요');
  } else if (act === 'cancel') {
    await editFriends((d) => { d.reqOut = d.reqOut.filter((x) => x !== id); delete d.reqMeta[id]; });
    toast('친구 요청을 취소했어요');
  } else if (act === 'remove') {
    await editFriends((d) => { delete d.friends[id]; d.unfriended[id] = now; d.reqOut = d.reqOut.filter((x) => x !== id); });
    toast(`${person.name}님을 친구에서 삭제했어요`);
  }
}
function relationOf(uid) {
  if (profile?.friends?.[uid]) return 'friend';
  if (visibleIncoming().some((p) => p.uid === uid)) return 'incoming';
  if ((profile?.reqOut || []).includes(uid)) return 'outgoing';
  return 'none';
}
function updateFriendBadge() {
  const $b = document.querySelector('[data-frbadge]');
  if (!$b) return;
  const n = user ? visibleIncoming().length : 0;
  $b.hidden = !n;
  $b.textContent = `🔔 친구 요청 ${n}`;
}

function friendView(uid) {
  const p = fdocs[uid];
  const saved = profile?.friends?.[uid] || profile?.reqMeta?.[uid] || {};
  return { uid, name: nameOf(p, saved.name || '친구'), photo: photoOf(p) || saved.photo || '' };
}
const ago = (t) => {
  const m = Math.floor((Date.now() - t) / 60000);
  return m < 1 ? '방금 전' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`;
};
function friendStatus(p) {
  const pr = p?.presence;
  const online = pr && pr.at && Date.now() - pr.at < ONLINE_MS;
  const gname = getGame(pr?.game)?.name || '';
  if (!online) return { key: 'off', label: pr?.last ? `오프라인 · ${ago(pr.last)} 접속` : '오프라인', order: 3 };
  if (pr.state === 'playing') return { key: 'play', label: `게임 중${gname ? ` · ${gname}` : ''}`, order: 1 };
  if (pr.state === 'waiting') return { key: 'wait', label: `대기 중${gname ? ` · ${gname}` : ''}`, room: pr.room, order: 0 };
  return { key: 'on', label: '온라인 · 로비', order: 0 };
}
const personAttrs = (p) => `data-person="${esc(p.uid)}" data-pname="${esc(p.name)}" data-pphoto="${esc(p.photo)}"`;

const FR_FOLD_KEY = 'og:friendsFolded';
// 친구 전적: 티어 · 보유 인장 · N전 N승 N패 · 승률
function friendRecord(uid) {
  const p = fdocs[uid];
  if (!p) return '';
  const s = summarize(p);
  return `<span class="fr-rec"><i class="fr-tier" style="--tier:${s.tier.color}">${s.tier.icon} ${s.tier.name}</i><i class="fr-gar">${GARNET}${Number(s.garnets) || 0}</i><i>${s.plays ? `${Number(s.plays)}전 ${Number(s.wins)}승 ${Number(s.losses)}패 · ${Number(s.rate)}%` : '전적 없음'}</i></span>`;
}

function drawFriends() {
  const $f = document.getElementById('friends');
  if (!$f) return;
  const list = Object.keys(profile?.friends || {})
    .map((uid) => ({ ...friendView(uid), st: friendStatus(fdocs[uid]) }))
    .sort((a, b) => a.st.order - b.st.order || a.name.localeCompare(b.name));
  const inc = visibleIncoming().map((p) => ({ uid: p.uid, name: nameOf(p), photo: photoOf(p) }));
  const out = (profile?.reqOut || []).map(friendView);
  const on = list.filter((f) => f.st.key !== 'off').length;
  const folded = localStorage.getItem(FR_FOLD_KEY) === '1';
  $f.classList.toggle('folded', folded);
  $f.innerHTML = `
    <h2 class="section-title sm fr-head" data-frfold role="button" tabindex="0" aria-expanded="${!folded}">👥 친구 <span class="muted">${on}/${list.length} 접속 중</span>${inc.length ? `<span class="fr-newreq">요청 ${inc.length}</span>` : ''}<span class="chevron" aria-hidden="true">▾</span></h2>
    <div class="fr-body">
    ${inc.length ? `<div class="fr-sec"><div class="fr-sec-t">🔔 받은 친구 요청</div><ul class="fr-list">${inc.map((p) => `
      <li class="fr-item req" ${personAttrs(p)}>
        <span class="fr-av">${avatar(p)}</span>
        <span class="fr-main"><b>${esc(p.name)}</b><small>친구가 되고 싶어 해요</small></span>
        <button class="btn sm primary" data-fr="accept" data-id="${esc(p.uid)}">수락</button>
        <button class="btn sm ghost" data-fr="decline" data-id="${esc(p.uid)}">거절</button>
      </li>`).join('')}</ul></div>` : ''}
    ${list.length ? `<ul class="fr-list">${list.map((f) => `
      <li class="fr-item st-${f.st.key}" ${personAttrs(f)}>
        <span class="fr-av">${avatar(f)}<i class="fr-dot"></i></span>
        <span class="fr-main"><b>${esc(f.name)}${unreadCount(f.uid) ? `<i class="dm-unread">${unreadCount(f.uid)}</i>` : ''}</b><small>${esc(f.st.label)}</small>${friendRecord(f.uid)}</span>
        <button class="btn sm ghost fr-chatbtn" data-dm="${esc(f.uid)}" title="대화하기">💬</button>
        ${f.st.key === 'wait' && f.st.room ? `<a class="btn sm primary" href="#/room/${esc(f.st.room)}">참가</a>` : ''}
      </li>`).join('')}</ul>`
      : '<p class="muted fr-empty">아직 친구가 없어요.</p>'}
    ${out.length ? `<div class="fr-sec"><div class="fr-sec-t">📨 보낸 요청 <small>상대가 수락하면 친구가 돼요</small></div><ul class="fr-list">${out.map((p) => `
      <li class="fr-item out" ${personAttrs(p)}>
        <span class="fr-av">${avatar(p)}</span>
        <span class="fr-main"><b>${esc(p.name)}</b><small>수락 기다리는 중</small></span>
        <button class="btn sm ghost" data-fr="cancel" data-id="${esc(p.uid)}">취소</button>
      </li>`).join('')}</ul></div>` : ''}
    <p class="hint">게임 방에서 참가자 프로필을 <b>우클릭</b>(휴대폰은 <b>길게 누르기</b>)하면 친구 요청을 보낼 수 있어요</p>
    </div>`;
  const $fold = $f.querySelector('[data-frfold]');
  const fold = () => { localStorage.setItem(FR_FOLD_KEY, folded ? '0' : '1'); drawFriends(); };
  $fold.onclick = fold;
  $fold.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fold(); } };
  $f.querySelectorAll('[data-dm]').forEach((b) => (b.onclick = () => openDm(b.dataset.dm)));
  $f.querySelectorAll('[data-fr]').forEach((b) => (b.onclick = () => {
    const li = b.closest('[data-person]');
    b.disabled = true;
    friendAction(b.dataset.fr, { uid: b.dataset.id, name: li.dataset.pname, photo: li.dataset.pphoto }).catch((e) => { toast('처리하지 못했어요: ' + e.message); b.disabled = false; });
  }));
}

// ───────── 친구와 대화 (DM) ─────────
// 두 사람만 읽을 수 있는 dms/{a__b} 문서에 각자 보낸 메시지를 최근 40개씩 저장해요.
// (예전에는 내 프로필 dm{}에 저장했어요 → 처음 접속할 때 새 저장소로 옮기고, 아직 안 옮긴 친구 것도 같이 보여 줘요)
const DM_MAX = 40;
let dmDocs = {}, dmUnsub = null, dmMigrated = false, dmLoaded = false;
const dmReadKey = (fid) => `og:dmread:${user?.uid}:${fid}`;
const lastRead = (fid) => Number(localStorage.getItem(dmReadKey(fid))) || 0;
const dmUniq = (list) => { const seen = new Set(); return list.filter((m) => m && typeof m.text === 'string' && !seen.has(`${m.t}:${m.text}`) && seen.add(`${m.t}:${m.text}`)).sort((a, b) => a.t - b.t); };
const myMsgs = (fid) => dmUniq([...(dmDocs[fid]?.mine || []), ...(profile?.dm?.[fid] || [])]);
const theirMsgs = (fid) => dmUniq([...(dmDocs[fid]?.theirs || []), ...(fdocs[fid]?.dm?.[user.uid] || [])]);
function migrateOldDm() {
  if (dmMigrated || !dmLoaded || !profile || !user) return; // 새 DM 저장소를 한 번 받아 온 뒤에만 (기존 새 메시지를 덮어쓰지 않게)
  dmMigrated = true;
  const old = profile.dm || {};
  const fids = Object.keys(old).filter((f) => Array.isArray(old[f]) && old[f].length);
  if (!fids.length && !('dm' in profile)) return;
  Promise.all(fids.map((f) => backend.writeDm(user.uid, f, myMsgs(f).slice(-DM_MAX))))
    .then(() => backend.clearOldDm(user.uid))
    .catch((e) => { console.warn('DM 옮기기 실패', e); dmMigrated = false; });
}
function dmThread(fid) {
  return [...myMsgs(fid).map((m) => ({ ...m, me: true })), ...theirMsgs(fid).map((m) => ({ ...m, me: false }))].sort((a, b) => a.t - b.t);
}
function unreadCount(fid) {
  if (!profile?.friends?.[fid] || dmOpen === fid) return 0;
  const r = lastRead(fid);
  return theirMsgs(fid).filter((m) => m.t > r).length;
}
const dmToasted = new Set();
function checkDm(fid) {
  if (!user || !profile?.friends?.[fid]) return;
  const msgs = theirMsgs(fid);
  const last = msgs[msgs.length - 1];
  if (!last) return;
  if (dmOpen === fid) { localStorage.setItem(dmReadKey(fid), String(last.t)); drawDm(); return; }
  const k = `${fid}:${last.t}`;
  if (last.t > lastRead(fid) && !dmToasted.has(k) && Date.now() - last.t < 60000) {
    dmToasted.add(k);
    showDmToast(fid, last.text);
  }
}
function showDmToast(fid, text) {
  let $box = document.querySelector('.invite-stack');
  if (!$box) { $box = document.createElement('div'); $box.className = 'invite-stack'; document.body.appendChild($box); }
  const f = friendView(fid);
  const $c = document.createElement('button');
  $c.className = 'dm-toast';
  $c.innerHTML = `${avatar(f, 'sm')}<span class="dm-tt"><b>💬 ${esc(f.name)}</b>${esc(text)}</span>`;
  $box.appendChild($c);
  const close = () => { $c.remove(); if (!$box.children.length) $box.remove(); };
  $c.onclick = () => { close(); openDm(fid); };
  setTimeout(close, 10000);
}

let dmOpen = null;
let dmDraft = '';
function openDm(fid) {
  dmOpen = fid;
  dmDraft = '';
  document.querySelector('.dm')?.remove();
  const $d = document.createElement('div');
  $d.className = 'dm';
  document.body.appendChild($d);
  drawDm(true);
  notifyFriends();
}
function closeDm() { dmOpen = null; document.querySelector('.dm')?.remove(); notifyFriends(); }
function drawDm(focus = false) {
  const $d = document.querySelector('.dm');
  if (!$d || !dmOpen) return;
  const fid = dmOpen;
  if (!profile?.friends?.[fid]) { closeDm(); return; }
  const f = friendView(fid), st = friendStatus(fdocs[fid]);
  const msgs = dmThread(fid);
  if (msgs.length) localStorage.setItem(dmReadKey(fid), String(Math.max(lastRead(fid), ...msgs.filter((m) => !m.me).map((m) => m.t), 0)));
  const hadFocus = document.activeElement?.closest?.('.dm');
  $d.innerHTML = `
    <div class="dm-head">${avatar(f, 'sm')}<span class="dm-who"><b>${esc(f.name)}</b><small class="st-${st.key}">${esc(st.label)}</small></span><button class="dm-x" data-dmx aria-label="닫기">✕</button></div>
    <div class="dm-msgs">${msgs.length ? msgs.map((m, i) => {
      const day = new Date(m.t);
      const time = `${day.getHours()}:${String(day.getMinutes()).padStart(2, '0')}`;
      return `<div class="dm-msg ${m.me ? 'me' : ''}"><span>${esc(m.text)}</span><small>${time}</small></div>`;
    }).join('') : '<p class="muted dm-empty">첫 메시지를 보내 보세요!</p>'}</div>
    <form class="dm-form"><input maxlength="200" placeholder="메시지 입력" autocomplete="off" value="${esc(dmDraft)}"><button class="btn primary sm">보내기</button></form>`;
  const $list = $d.querySelector('.dm-msgs');
  $list.scrollTop = $list.scrollHeight;
  const $in = $d.querySelector('input');
  $in.oninput = () => (dmDraft = $in.value);
  if (focus || hadFocus) { $in.focus(); $in.setSelectionRange($in.value.length, $in.value.length); }
  $d.querySelector('[data-dmx]').onclick = closeDm;
  $d.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    const text = $in.value.trim();
    if (!text) return;
    dmDraft = '';
    $in.value = '';
    try {
      await backend.writeDm(user.uid, fid, [...myMsgs(fid), { t: Date.now(), text }].slice(-DM_MAX));
    } catch (err) { toast('보내지 못했어요: ' + err.message); dmDraft = text; drawDm(true); }
  };
}
friendListeners.add(() => drawDm());

// ───────── 친구 게임 초대 ─────────
// 초대한 사람 문서에 invites{친구uid: {room, game, at}} 를 남기면, 친구 쪽 화면에 초대 알림이 떠요.
const INVITE_TTL = 5 * 60 * 1000;
const SEEN_KEY = 'og:seenInvites';
const seenInvites = new Set((() => { try { return JSON.parse(sessionStorage.getItem(SEEN_KEY)) || []; } catch { return []; } })());
function markSeen(k) { seenInvites.add(k); try { sessionStorage.setItem(SEEN_KEY, JSON.stringify([...seenInvites].slice(-50))); } catch {} }

function checkInvites(fromUid) {
  if (!user || !profile?.friends?.[fromUid]) return;
  const inv = fdocs[fromUid]?.invites?.[user.uid];
  if (!inv?.room || Date.now() - inv.at > INVITE_TTL) return;
  const key = `${fromUid}:${inv.at}`;
  if (seenInvites.has(key)) return;
  markSeen(key);
  if (location.hash === `#/room/${inv.room}`) return; // 이미 그 방에 있음
  showInvitePopup(friendView(fromUid), inv);
}

function showInvitePopup(from, inv) {
  let $box = document.querySelector('.invite-stack');
  if (!$box) { $box = document.createElement('div'); $box.className = 'invite-stack'; document.body.appendChild($box); }
  const g = getGame(inv.game);
  const $c = document.createElement('div');
  $c.className = 'invite-pop';
  $c.innerHTML = `
    <div class="ip-head">${avatar(from)}<div><b>${esc(from.name)}</b>님이 게임에 초대했어요!<small>${g ? `${g.emoji} ${esc(g.name)}` : ''} · 방 코드 ${esc(inv.room)}</small></div></div>
    <div class="ip-acts"><button class="btn primary" data-go>참가하기</button><button class="btn ghost" data-no>다음에</button></div>`;
  $box.appendChild($c);
  const close = () => { $c.remove(); if (!$box.children.length) $box.remove(); };
  $c.querySelector('[data-go]').onclick = () => { close(); nav(`#/room/${inv.room}`); };
  $c.querySelector('[data-no]').onclick = close;
  setTimeout(close, INVITE_TTL);
}

async function sendInvite(friendUid, room) {
  await backend.updateProfile(user.uid, (d) => {
    const invites = { ...(d.invites || {}) };
    Object.keys(invites).forEach((k) => { if (Date.now() - invites[k].at > INVITE_TTL) delete invites[k]; }); // 오래된 초대 정리
    invites[friendUid] = { room: room.code, game: room.gameId, at: Date.now() };
    return { ...d, invites };
  });
}

// 게임 방에서도 내 정보 · 친구 목록을 띄워요 (메인 화면과 같은 내용)
function openSheet(kind) {
  if (!user) return;
  document.querySelector('.hsheet.float')?.remove();
  const $s = document.createElement('div');
  $s.className = 'hsheet float';
  $s.innerHTML = `<div class="hsheet-box"><button class="hsheet-x" data-close aria-label="닫기">✕</button>${kind === 'friends' ? '<section class="panel friends" id="friends"></section>' : '<section class="profile" id="profile"></section>'}</div>`;
  document.body.appendChild($s);
  const draw = kind === 'friends' ? drawFriends : drawProfile;
  const onP = () => draw();
  profileListeners.add(onP); if (kind === 'friends') friendListeners.add(onP);
  const close = () => { $s.remove(); profileListeners.delete(onP); friendListeners.delete(onP); };
  $s.onclick = (e) => { if (e.target === $s || e.target.closest('[data-close]')) close(); };
  draw();
}
// 방에서 '친구 초대' → 친구 목록 창
function openInviteModal(room, game) {
  document.querySelector('.invite-modal')?.remove();
  const sent = {};
  const $m = document.createElement('div');
  $m.className = 'modal-backdrop invite-modal';
  document.body.appendChild($m);
  const draw = () => {
    const list = Object.keys(profile?.friends || {})
      .map((uid) => ({ ...friendView(uid), st: friendStatus(fdocs[uid]), inRoom: !!room.players?.[uid] }))
      .sort((a, b) => a.st.order - b.st.order || a.name.localeCompare(b.name));
    $m.innerHTML = `
      <div class="modal panel" role="dialog" aria-modal="true" aria-label="친구 초대">
        <h3 class="section-title sm">친구 초대 <span class="muted">${esc(game.emoji)} ${esc(game.name)}</span></h3>
        <div class="inv-code">방 코드 <b>${esc(room.code)}</b></div>
        ${list.length ? `<ul class="fr-list inv-list">${list.map((f) => `
          <li class="fr-item st-${f.st.key}">
            <span class="fr-av">${avatar(f)}<i class="fr-dot"></i></span>
            <span class="fr-main"><b>${esc(f.name)}</b><small>${f.inRoom ? '이 방에 있어요' : esc(f.st.label)}</small></span>
            ${f.inRoom ? '<span class="inv-done">참가 중</span>'
              : sent[f.uid] ? '<span class="inv-done">✓ 초대함</span>'
              : `<button class="btn sm ${f.st.key === 'off' ? 'ghost' : 'primary'}" data-inv="${esc(f.uid)}" ${f.st.key === 'off' ? 'disabled' : ''}>${f.st.key === 'off' ? '오프라인' : '초대'}</button>`}
          </li>`).join('')}</ul>
          ${list.some((f) => f.st.key !== 'off' && !f.inRoom && !sent[f.uid]) ? '<button class="btn block" data-invall>접속 중인 친구 모두 초대</button>' : ''}`
          : '<p class="muted">아직 친구가 없어요. 참가자 프로필을 우클릭(길게 누르기)해서 친구 요청을 보내 보세요.</p>'}
        <div class="row end">
          <button class="btn ghost" data-link>🔗 초대 링크 보내기</button>
          <button class="btn" data-close>닫기</button>
        </div>
      </div>`;
    const inviteOne = async (uid, btn) => {
      if (btn) btn.disabled = true;
      try { await sendInvite(uid, room); sent[uid] = true; draw(); }
      catch (e) { toast('초대하지 못했어요: ' + e.message); if (btn) btn.disabled = false; }
    };
    $m.querySelectorAll('[data-inv]').forEach((b) => (b.onclick = async () => { await inviteOne(b.dataset.inv, b); toast(`${friendView(b.dataset.inv).name}님에게 초대를 보냈어요`); }));
    const $all = $m.querySelector('[data-invall]');
    if ($all) $all.onclick = async () => {
      const targets = list.filter((f) => f.st.key !== 'off' && !f.inRoom && !sent[f.uid]);
      $all.disabled = true;
      for (const f of targets) await inviteOne(f.uid);
      toast(`친구 ${targets.length}명에게 초대를 보냈어요`);
    };
    $m.querySelector('[data-link]').onclick = () => shareInviteLink(room, game);
    $m.querySelector('[data-close]').onclick = close;
  };
  const close = () => { friendListeners.delete(draw); $m.remove(); };
  $m.onclick = (e) => { if (e.target === $m) close(); };
  friendListeners.add(draw);
  draw();
}

// 프로필 우클릭 / 길게 누르기 → 친구 메뉴
function openPersonMenu(el, x, y) {
  document.querySelector('.ctx-menu')?.remove();
  const uid = el.dataset.person;
  if (!uid || uid === user?.uid) return;
  const person = { uid, name: el.dataset.pname || '?', photo: el.dataset.pphoto || '' };
  const rel = relationOf(uid);
  const st = friendStatus(fdocs[uid]);
  const items = {
    friend: `<div class="ctx-note">✓ 친구 · ${esc(st.label)}</div><button data-act="chat">💬 대화하기</button>${st.key === 'wait' && st.room ? '<button data-act="join">🎮 친구 방에 참가</button>' : ''}<button data-act="remove" class="danger">친구 삭제</button>`,
    incoming: '<div class="ctx-note">나에게 친구 요청을 보냈어요</div><button data-act="accept">✓ 요청 수락</button><button data-act="decline" class="danger">거절</button>',
    outgoing: '<div class="ctx-note">친구 요청을 보냈어요 (수락 대기 중)</div><button data-act="cancel" class="danger">요청 취소</button>',
    none: '<button data-act="request">➕ 친구 요청 보내기</button>',
  }[rel];
  const $m = document.createElement('div');
  $m.className = 'ctx-menu';
  $m.innerHTML = `<div class="ctx-head">${avatar(person, 'sm')}<b>${esc(person.name)}</b></div>${items}`;
  document.body.appendChild($m);
  const r = $m.getBoundingClientRect();
  $m.style.left = `${Math.max(8, Math.min(x, innerWidth - r.width - 8))}px`;
  $m.style.top = `${Math.max(8, Math.min(y, innerHeight - r.height - 8))}px`;
  const close = () => { $m.remove(); document.removeEventListener('pointerdown', outside, true); };
  const outside = (e) => { if (!$m.contains(e.target)) close(); };
  setTimeout(() => document.addEventListener('pointerdown', outside, true), 0);
  $m.querySelectorAll('[data-act]').forEach((b) => (b.onclick = async () => {
    close();
    if (b.dataset.act === 'join') { nav(`#/room/${st.room}`); return; }
    if (b.dataset.act === 'chat') { openDm(uid); return; }
    try { await friendAction(b.dataset.act, person); } catch (e) { toast('처리하지 못했어요: ' + e.message); }
  }));
}
$app.addEventListener('contextmenu', (e) => {
  const el = e.target.closest('[data-person]');
  if (!el) return;
  e.preventDefault();
  openPersonMenu(el, e.clientX, e.clientY);
});
let pressTimer = null;
$app.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') return;
  const el = e.target.closest('[data-person]');
  if (!el) return;
  const { clientX: x, clientY: y } = e;
  pressTimer = setTimeout(() => { pressTimer = null; openPersonMenu(el, x, y); }, 550);
});
['pointerup', 'pointercancel', 'pointermove'].forEach((t) => $app.addEventListener(t, (e) => {
  if (t === 'pointermove' && pressTimer && Math.abs(e.movementX) + Math.abs(e.movementY) < 4) return;
  clearTimeout(pressTimer); pressTimer = null;
}));

// ───────── 분류별 게임 목록 ─────────
let myPrivate = null, myPrivateUid = ''; // 내 개인 정보(아이디·성별 등) — 본인만 읽을 수 있어요
function loadPrivate() {
  if (!user || myPrivateUid === user.uid || !backend.getPrivate) return;
  myPrivateUid = user.uid;
  backend.getPrivate(user.uid).then((d) => { myPrivate = d || {}; drawProfile(); }).catch(() => { myPrivate = {}; });
}
const MI_FOLD = 'og:miFold';
function drawProfile() {
  const $p = document.getElementById('profile');
  if (!$p) return;
  loadPrivate();
  const my = me();
  const s = summarize(profile);
  const playable = GAMES.filter((g) => !g.hidden && (!g.comingSoon || profile?.stats?.[g.id]));
  let fold = {}; try { fold = JSON.parse(localStorage.getItem(MI_FOLD)) || {}; } catch {}
  const open = (k, def) => (k in fold ? fold[k] : def);
  const prov = { google: 'Google 간편 로그인', 'google.com': 'Google 간편 로그인', naver: '네이버 간편 로그인', custom: '네이버 간편 로그인', guest: '게스트', id: '' }[user.provider] ?? '간편 로그인';
  const loginId = myPrivate?.loginId || (user.provider === 'id' ? user.name : '');
  const gender = { m: '남자', f: '여자' }[myPrivate?.gender] || '';
  $p.className = 'profile mi';
  $p.style.setProperty('--tier', s.tier.color);
  $p.innerHTML = `
    <div class="mi-top">
      <div class="mi-av">
        <span class="mi-full">${avatarImg(my.av, my.wear, 'full')}</span>
        <button class="mi-closet" data-closet>👗 옷장</button>
      </div>
      <div class="mi-info">
        <div class="mi-name">${nickEdit !== null
          ? `<span class="nick-form" data-nickform><input maxlength="12" value="${esc(nickEdit)}" aria-label="새 닉네임"><button class="btn sm primary" data-nicksave>저장</button><button class="btn sm ghost" data-nickcancel>취소</button></span>`
          : `${ttlBadge(my.title)}<b>${esc(my.name)}</b><button class="nick-btn" data-nick title="게임에서 보이는 이름 바꾸기">✎ 닉네임</button>`}</div>
        <dl class="mi-dl">
          <dt>아이디</dt><dd>${loginId ? esc(loginId) : `<span class="muted">${esc(prov)}</span>`}</dd>
          <dt>성별</dt><dd>${gender || (myPrivate ? `<span class="mi-gset"><button data-gender="m">남자</button><button data-gender="f">여자</button></span>` : '…')}</dd>
          <dt>티어</dt><dd><span class="tier-badge">${s.tier.icon} ${s.tier.name}</span>
            <span class="mi-bar"><i style="width:${s.progress}%"></i></span><small class="muted">${s.next ? `${s.next.name}까지 ${s.next.min - s.earned}개` : '최고 티어!'}</small></dd>
          <dt>인장</dt><dd class="mi-seal">${GARNET}<b>${s.garnets}</b><small class="muted">모은 인장 ${s.earned}개</small></dd>
          <dt>전적</dt><dd>${s.plays ? `${s.plays}전 ${s.wins}승 ${s.losses}패 · 승률 <b>${s.rate}%</b>` : '<span class="muted">아직 기록이 없어요</span>'}</dd>
        </dl>
      </div>
    </div>
    <section class="mi-fold ${open('rec', true) ? 'open' : ''}">
      <h4 data-fold="rec" role="button" tabindex="0">⚔️ 대전 정보 <small>게임별 전적</small><span class="chevron">▾</span></h4>
      <div class="mi-fold-b">
        <ul class="records">
          ${playable.map((g) => {
            const r = gameRecord(profile?.stats, g.id);
            return `<li><span class="rec-game">${g.emoji} ${esc(g.name)}</span>
              <span class="rec-wl">${r.plays ? `${r.plays}전 ${r.wins}승 ${r.losses}패` : '기록 없음'}</span>
              <span class="rec-rate">${r.plays ? `${r.rate}%` : '-'}</span></li>`;
          }).join('')}
        </ul>
        <p class="hint">등수와 관계없이 인장을 받으면 <b>승</b>, 못 받으면 <b>패</b>예요 · 티어는 지금까지 모은 인장 수로 정해져요 (상점에서 써도 그대로)</p>
      </div>
    </section>
    <section class="mi-fold ${open('ghist', false) ? 'open' : ''}">
      <h4 data-fold="ghist" role="button" tabindex="0">${GARNET} 최근 인장 내역<span class="chevron">▾</span></h4>
      <div class="mi-fold-b ghist">
        ${(profile?.ghist || []).length ? `<ul>${profile.ghist.slice(0, 10).map((h) => {
          const gm = getGame(h.game);
          const d = new Date(h.at);
          return `<li><span class="gh-date">${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}</span>
            <span class="gh-game">${h.game === 'shop' ? `🛒 상점 · ${esc(itemById(h.item)?.name || '아이템')}` : `${gm ? `${gm.emoji} ${esc(gm.name)}` : esc(h.game)}${h.place && !gm?.coopGame ? ` · ${h.place}등` : gm?.coopGame ? ' · 협동' : ''}`}</span>
            <span class="gh-g ${h.g > 0 ? 'plus' : h.g < 0 ? 'minus' : ''}">${h.g > 0 ? `지급 +${h.g}` : h.g < 0 ? `${h.game === 'shop' ? '구매' : '차감'} −${Math.abs(h.g)}` : '변동 없음'}</span>
            <span class="gh-total">${GARNET}${h.total}</span></li>`;
        }).join('')}</ul>` : '<p class="hint">게임을 마치면 인장 지급·차감 내역이 여기에 쌓여요</p>'}
        <p class="hint"><b>O의 인장</b>은 게임 결과로만 얻는 무료 포인트예요. 돈으로 사거나 바꿀 수 없고, 다른 사람에게 줄 수도 없어요.</p>
      </div>
    </section>`;

  $p.querySelectorAll('[data-fold]').forEach(($h) => {
    const t = () => { const k = $h.dataset.fold; fold[k] = !$h.parentElement.classList.contains('open'); localStorage.setItem(MI_FOLD, JSON.stringify(fold)); $h.parentElement.classList.toggle('open', fold[k]); };
    $h.onclick = t; $h.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); t(); } };
  });
  $p.querySelector('[data-closet]').onclick = () => openCloset();
  $p.querySelectorAll('[data-gender]').forEach((b) => { b.onclick = async () => { try { await backend.savePrivate(user.uid, { gender: b.dataset.gender }); myPrivate = { ...(myPrivate || {}), gender: b.dataset.gender }; drawProfile(); } catch (e) { toast('저장하지 못했어요: ' + e.message); } }; });
  // 닉네임 바로 변경
  $p.querySelector('[data-nick]')?.addEventListener('click', (e) => { e.stopPropagation(); nickEdit = my.name; drawProfile(); const $i = $p.querySelector('[data-nickform] input'); $i.focus(); $i.select(); });
  const $form = $p.querySelector('[data-nickform]');
  if ($form) {
    const $i = $form.querySelector('input');
    $i.oninput = () => (nickEdit = $i.value);
    const save = async () => {
      const name = $i.value.trim();
      if (name === my.name) { nickEdit = null; return drawProfile(); }
      const bad = nickErr(name);
      if (bad) return toast(bad);
      $form.querySelectorAll('button').forEach((b) => (b.disabled = true));
      try {
        if (backend.claimNick) await backend.claimNick(user.uid, name, my.name); else await backend.saveProfile(user.uid, { name });
        nickEdit = null; drawProfile(); toast(`닉네임을 '${name}'(으)로 바꿨어요`);
      }
      catch (e) { toast('저장하지 못했어요: ' + e.message); $form.querySelectorAll('button').forEach((b) => (b.disabled = false)); }
    };
    $form.querySelector('[data-nicksave]').onclick = save;
    $form.querySelector('[data-nickcancel]').onclick = () => { nickEdit = null; drawProfile(); };
    $i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') save(); if (e.key === 'Escape') { nickEdit = null; drawProfile(); } };
  }
}

// ───────── 옷장: 아바타 꾸미기 (얼굴·헤어는 무료, 옷·소품은 상점에서 산 것) ─────────
const AV_TABS = [
  { id: 'base', name: '기본형', icon: '🙂' }, { id: 'face', name: '얼굴형', icon: '😊' }, { id: 'eye', name: '눈', icon: '👀' }, { id: 'nose', name: '코', icon: '👃' }, { id: 'mouth', name: '입', icon: '👄' }, { id: 'hair', name: '헤어', icon: '💇' },
  ...SHOP_CATS.filter((c) => c.id !== 'hair').map((c) => ({ id: c.id, name: c.name, icon: c.icon, item: true })),
];
const closet = { tab: 'base', draft: null, sex: '', hairOf: {} };
const DEF_HAIR = { f: 'h_longblack', m: 'h_m_dandy' };
const SEX = { f: '♀', m: '♂' };
// 헤어·도트 의상: 무료이거나, 샀거나, 지금 저장된 아바타가 이미 입고 있는 것만 옷장에 보여요
const avOwn = (id) => !id || avItemOk(profile, id);
const avMine = (id) => !id || avItemOk(profile, id) || [profile?.av?.hair, profile?.av?.top].includes(id);
// 코디 저장: 이 기기에 내 꾸미기를 8개까지 보관해요
const lookKey = () => `ob_looks_${user?.uid || 'guest'}`;
const looks = () => { try { return (JSON.parse(localStorage.getItem(lookKey()) || '[]') || []).map(cleanAv); } catch { return []; } };
const setLooks = (l) => { try { localStorage.setItem(lookKey(), JSON.stringify(l.slice(0, 8))); } catch {} };
const TC_PRESET = [
  '#1d1d22', '#4a4d55', '#8a8f98', '#c9ccd2', '#f2f2f2', '#f4ecdc', '#d8c3a5', '#b08a5e', '#7a4b2a', '#4a2e1f',
  '#7d1f2b', '#d93b3b', '#f26d6d', '#f7a6b6', '#e86aa8', '#b8327a', '#f08a3c', '#f7b267', '#f3d250', '#fff1a8',
  '#c6d96a', '#9ccc65', '#4caf50', '#2f8f5b', '#1f5a3f', '#8fd9c8', '#2bb5a7', '#5ec3e8', '#3d6fd9', '#2b3a67',
  '#a9c4f5', '#6b6fd6', '#8e5bd6', '#c9a7f2', '#5b2d7a'];
const pick = (L, sex, none) => { const l = L.filter((e) => e.sex === sex); return !l.length || Math.random() < none ? '' : l[Math.floor(Math.random() * l.length)].id; };
function openCloset() {
  if (!user) return;
  document.querySelector('.closet-pop')?.remove();
  closet.draft = cleanAv(profile?.av);
  closet.hairOf = { ...DEF_HAIR, [closet.draft.base]: closet.draft.hair };
  closet.sex = closet.draft.base;   // 목록은 지금 성별부터 (헤어도 여자·남자 따로 기억)
  const $m = document.createElement('div');
  $m.className = 'closet-pop';
  document.body.appendChild($m);
  const dirty = () => JSON.stringify(closet.draft) !== JSON.stringify(cleanAv(profile?.av));
  const close = async () => {
    if (dirty() && !(await askConfirm('바꾼 기본형·헤어를 저장하지 않고 닫을까요?', { ok: '그냥 닫기', cancel: '계속 꾸미기' }))) return;
    profileListeners.delete(draw); $m.remove();
  };
  const draw = () => {
    if (!$m.isConnected) return;
    const owned = profile?.owned || {};
    const wear = wearOf(profile);
    const av = closet.draft;
    const thumb = (over, w = wear, mode = 'face') => `<span class="cl-th">${avatarImg({ ...av, ...over }, w, mode)}</span>`;
    const opt = (key, i, label, body) => `<button class="cl-opt ${av[key] === i ? 'on' : ''}" data-av="${key}" data-v="${i}" title="${esc(label)}">${body}<small>${esc(label)}</small></button>`;
    let body = '';
    const rgbBox = (key, hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      return `<div class="cl-rgb"><label class="cl-pick"><input type="color" data-ck="${key}" data-tcpick value="${hex}"><span>🎨 직접 고르기</span></label>
        ${[['r', 'R', r], ['g', 'G', g], ['b', 'B', b]].map(([k, t, v]) => `<label class="cl-sl ${k}"><b>${t}</b><input type="range" min="0" max="255" value="${v}" data-ck="${key}" data-tcsl="${k}"><output>${v}</output></label>`).join('')}</div>`; };
    const sexf = () => `<span class="cl-sexf">${[['', '전체'], ['f', '♀ 여자'], ['m', '♂ 남자']].map(([k, t]) => `<button class="${closet.sex === k ? 'on' : ''}" data-sexf="${k}">${t}</button>`).join('')}</span>`;
    const featTab = (key, title, LIST) => {
      const list = LIST.filter((e) => !closet.sex || e.sex === closet.sex);
      return `<h5 class="cl-h5row">${title} ${sexf()}</h5><div class="cl-grid">
          <button class="cl-opt ${!av[key] ? 'on' : ''}" data-avs="${key}" data-v=""><span class="cl-th">${avatarImg({ ...av, [key]: '' }, wear, 'face')}</span><small>기본 ${title}</small></button>
          ${list.map((e) => `<button class="cl-opt ${av[key] === e.id ? 'on' : ''}" data-avs="${key}" data-v="${e.id}"><span class="cl-th">${avatarImg({ ...av, [key]: e.id }, wear, 'face')}</span><small><i class="sxi ${e.sex}">${SEX[e.sex]}</i> ${esc(e.name)}</small></button>`).join('')}
          ${list.length ? '' : '<p class="cl-tip">아직 없어요. 곧 추가돼요!</p>'}</div>`;
    };
    const sw = (key, title) => `<h5>${title}</h5><div class="cl-sw ${key === 'hc' || key === 'skin' ? 'two' : ''}">${AV_OPTS[key].map((c, i) => `<button class="cl-dot ${av[key] === i ? 'on' : ''}" data-av="${key}" data-v="${i}" style="--c:${c}" aria-label="${title} ${i + 1}"></button>`).join('')}</div>`;
    const grid = (key, title, mode = 'face') => `<h5>${title}</h5><div class="cl-grid">${AV_OPTS[key].map((n, i) => opt(key, i, n, thumb({ [key]: i }, wear, mode))).join('')}</div>`;

    if (closet.tab === 'base') {
      body = `<h5>기본형</h5><div class="cl-grid">${['f', 'm'].map((b) => `<button class="cl-opt ${av.base === b ? 'on' : ''}" data-avs="base" data-v="${b}"><span class="cl-th">${avatarImg({ ...av, base: b, hair: closet.hairOf[b] ?? DEF_HAIR[b] }, wear, 'face')}</span><small><i class="sxi ${b}">${SEX[b]}</i> ${b === 'f' ? '여자' : '남자'}</small></button>`).join('')}</div>
        <p class="cl-tip">얼굴형·눈·코·입은 😊 👀 👃 👄 탭에서 바꿀 수 있어요</p>`;
    } else if (closet.tab === 'eye') {
      body = featTab('eye', '눈', EYES);
    } else if (closet.tab === 'nose') {
      body = featTab('nose', '코', PX_NOSES);
    } else if (closet.tab === 'mouth') {
      body = featTab('mouth', '입', PX_MOUTHS);
    } else if (closet.tab === 'face') {
      body = `<h5>피부색</h5><div class="cl-sw two sk">${[0, 1, 2, 3, 4, 5, 6, 7, 9, 11, 13, 15, 17, 19, 8, 10, 12, 14, 16, 18, 20].map((i) => `<button class="cl-dot ${av.sk === i ? 'on' : ''}" data-av="sk" data-v="${i}" style="--c:${AV_OPTS.sk[i]}" aria-label="피부색 ${i + 1}"></button>`).join('')}</div>${rgbBox('sk', skHex(av))}
        <h5>얼굴형</h5><div class="cl-grid">
          <button class="cl-opt ${!av.face ? 'on' : ''}" data-avs="face" data-v=""><span class="cl-th">${avatarImg({ ...av, face: '' }, wear, 'bust')}</span><small>기본 얼굴</small></button>
          ${PX_FACES.map((e) => `<button class="cl-opt ${av.face === e.id ? 'on' : ''}" data-avs="face" data-v="${e.id}"><span class="cl-th">${avatarImg({ ...av, face: e.id }, wear, 'bust')}</span><small>${esc(e.name)}</small></button>`).join('')}</div>`;
    } else if (closet.tab === 'hair') {
      const list = HAIRS.filter((h) => (!closet.sex || h.sex === closet.sex) && avOwn(h.id));
      body = `<h5>머리색</h5><div class="cl-sw two hc">${AV_OPTS.hc.map((c, i) => `<button class="cl-dot ${av.hc === i ? 'on' : ''}" data-av="hc" data-v="${i}" style="--c:${c}" aria-label="머리색 ${i + 1}"></button>`).join('')}</div>${rgbBox('hc', hcHex(av))}
        <h5 class="cl-h5row">헤어스타일 ${sexf()}</h5>
        <div class="cl-grid">
          <button class="cl-opt ${!av.hair ? 'on' : ''}" data-avs="hair" data-v=""><span class="cl-th">${avatarImg({ ...av, hair: '' }, wear, 'bust')}</span><small>민머리</small></button>
          ${list.map((h) => `<button class="cl-opt ${av.hair === h.id ? 'on' : ''}" data-avs="hair" data-v="${h.id}"><span class="cl-th">${avatarImg({ ...av, hair: h.id }, wear, 'bust')}</span><small><i class="sxi ${h.sex}">${SEX[h.sex]}</i> ${esc(h.name)}</small></button>`).join('')}
          ${list.length ? '' : '<p class="cl-tip">아직 이 헤어가 없어요. 곧 추가돼요!</p>'}
        </div><p class="cl-tip">더 많은 헤어는 <b>상점</b>에서 인장으로 살 수 있어요</p>`;
    }
    else if (closet.tab === 'title') {
      const ctx = { fame: !!fameMine() };
      const mine = TITLES.filter((t) => titleProgress(profile, t, ctx).done);
      const cur = equipOf(profile).title;
      body = `<div class="cl-ttls">
        <button class="cl-opt ttlopt ${!cur ? 'on' : ''}" data-unwear="title"><small>칭호 안 달기</small></button>
        ${mine.map((t) => `<button class="cl-opt ttlopt ${cur === t.id ? 'on' : ''}" data-wear="${t.id}">${ttlBadge(t.id)}<small>${esc(t.how)}</small></button>`).join('')}
      </div><p class="cl-tip">얻은 칭호 <b>${mine.length}</b> / ${TITLES.length} · 남은 칭호와 조건은 <b>상점 → 칭호</b>에서 볼 수 있어요</p>`;
    } else {
      const cat = closet.tab;
      const eq = equipOf(profile);
      if (cat === 'top') {
        body = `<h5>의상</h5><div class="cl-grid">
          <button class="cl-opt top ${!av.top ? 'on' : ''}" data-avs="top" data-v=""><span class="cl-th top"><img class="pxav toponly none" alt=""></span><small>벗기 (기본 민소매)</small></button>
          ${PX_TOPS.filter((e) => (!e.sex || e.sex === av.base) && avOwn(e.id)).map((e) => `<button class="cl-opt top ${av.top === e.id ? 'on' : ''}" data-avs="top" data-v="${e.id}"><span class="cl-th top">${topOnlyImg(e.id)}</span><small>${esc(e.name)}</small></button>`).join('')}</div><p class="cl-tip">더 많은 의상은 <b>상점</b>에서 인장으로 살 수 있어요</p>`;
        if (av.top && !PX_TOPS.find((t) => t.id === av.top)?.fixed) {
          const c = av.tc || '#808080', [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
          body = `<h5>옷 색</h5><div class="cl-tc">
            <div class="cl-sw tcs"><button class="cl-dot orig ${!av.tc ? 'on' : ''}" data-tc="" aria-label="원래 색">원래</button>${TC_PRESET.map((x) => `<button class="cl-dot ${av.tc === x ? 'on' : ''}" data-tc="${x}" style="--c:${x}" aria-label="옷 색"></button>`).join('')}</div>
            ${rgbBox('tc', c)}</div>` + body;
        }
      }
      const items = cat === 'top' ? [] : SHOP_ITEMS.filter((it) => it.cat === cat && (owned[it.id] || it.price === 0));
      const view = (id) => cat === 'frame' ? avatarF({ ...me(), frame: id || '' }, 'lg')
        : cat === 'bubble' ? `<span class="bub${bubCls({ bubble: id })}">안녕!</span>`
        : avatarImg(av, { ...wear, [cat]: id || '' }, 'full');
      const cur = cat === 'top' || cat === 'bg' ? wear[cat] : eq[cat];
      const none = cat === 'top' ? '' : `<button class="cl-opt ${!cur ? 'on' : ''}" data-unwear="${cat}"><span class="cl-th ${cat}">${view('')}</span><small>${cat === 'bg' ? '기본' : '없음'}</small></button>`;
      if (cat !== 'top') body = `<div class="cl-grid items">${none}
        ${items.map((it) => `<button class="cl-opt ${cur === it.id || (cat === 'top' && !cur && it.id === 'top_tee') ? 'on' : ''}" data-wear="${it.id}"><span class="cl-th ${cat}">${view(it.id)}</span><small>${esc(it.name)}</small></button>`).join('')}
      </div>${items.length || cat === 'top' ? '' : '<p class="cl-tip">아직 가진 아이템이 없어요.</p>'}<p class="cl-tip">더 많은 아이템은 <b>상점</b>에서 인장으로 살 수 있어요</p>`;
    }
    $m.innerHTML = `<div class="cl-box" role="dialog" aria-label="옷장">
      <button class="lp-x" data-x aria-label="닫기">✕</button>
      <h3 class="cl-h">👗 옷장 <small>내 아바타 꾸미기</small></h3>
      <div class="cl-body">
        <div class="cl-stage"><span class="cl-full">${avatarImg(av, wear, 'full')}</span>
          <div class="cl-btns"><button class="cl-save" data-save ${dirty() ? '' : 'disabled'}>💾 저장</button><button class="cl-shop" data-shopgo="">🛒 상점</button></div>
          <button class="cl-rand" data-rand>🎲 랜덤 꾸미기</button>
          <button class="cl-keep" data-keep>📌 코디 저장하기</button>
          ${looks().length ? `<div class="cl-looks">${looks().map((l, i) => `<span class="cl-look"><button data-look="${i}" title="이 코디 입기">${avatarImg(l, wear, 'card')}</button><i data-lookdel="${i}" title="지우기">×</i></span>`).join('')}</div>` : '<p class="cl-looks-tip">마음에 드는 꾸미기를 저장해 두고 언제든 다시 입어 보세요 (최대 8개)</p>'}</div>
        <div class="cl-side">
          <nav class="cl-tabs">${AV_TABS.map((t) => `<button class="${closet.tab === t.id ? 'on' : ''}" data-tab="${t.id}"><i>${t.icon}</i>${t.name}</button>`).join('')}</nav>
          <div class="cl-panel">${body}</div>
        </div>
      </div>
    </div>`;
  };
  const tcLive = (key, hex, full) => {
    closet.draft = { ...closet.draft, [key]: hex };
    if (full) return draw();
    const st = $m.querySelector('.cl-full'); if (st) st.innerHTML = avatarImg(closet.draft, wearOf(profile), 'full');
    const pk = $m.querySelector(`[data-tcpick][data-ck="${key}"]`); if (pk) pk.value = hex;
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    $m.querySelectorAll(`[data-tcsl][data-ck="${key}"]`).forEach((el) => { const v = { r, g, b }[el.dataset.tcsl]; el.value = v; el.nextElementSibling.textContent = v; });
  };
  const slHex = (key) => '#' + ['r', 'g', 'b'].map((k) => Number($m.querySelector(`[data-ck="${key}"][data-tcsl="${k}"]`)?.value || 0).toString(16).padStart(2, '0')).join('');
  $m.addEventListener('input', (e) => {
    const k = e.target.dataset.ck;
    if (e.target.matches('[data-tcsl]')) tcLive(k, slHex(k), false);
    else if (e.target.matches('[data-tcpick]')) tcLive(k, e.target.value.toLowerCase(), false);
  });
  $m.addEventListener('change', (e) => {
    const k = e.target.dataset.ck;
    if (e.target.matches('[data-tcsl]')) tcLive(k, slHex(k), true);
    else if (e.target.matches('[data-tcpick]')) tcLive(k, e.target.value.toLowerCase(), true);
  });
  $m.addEventListener('click', async (e) => {
    if (e.target === $m || e.target.closest('[data-x]')) return close();
    const t = e.target.closest('[data-tab],[data-av],[data-avs],[data-tc],[data-keep],[data-look],[data-lookdel],[data-sexf],[data-wear],[data-unwear],[data-shopgo],[data-save],[data-rand]');
    if (!t) return;
    sfxTap();
    if (t.dataset.tab) { closet.tab = t.dataset.tab; const sc = $m.querySelector('.cl-panel'); draw(); if (sc) $m.querySelector('.cl-panel').scrollTop = 0; return; }
    if (t.dataset.av || t.dataset.avs !== undefined) {
      const sc = $m.querySelector('.cl-panel')?.scrollTop || 0;
      closet.draft = t.dataset.av ? { ...closet.draft, [t.dataset.av]: Number(t.dataset.v) } : { ...closet.draft, [t.dataset.avs]: t.dataset.v };
      if (t.dataset.avs === 'base') { closet.draft.hair = closet.hairOf[t.dataset.v] ?? DEF_HAIR[t.dataset.v]; closet.sex = t.dataset.v; const tp = PX_TOPS.find((x) => x.id === closet.draft.top); if (tp?.sex && tp.sex !== t.dataset.v) closet.draft.top = ''; }
      if (t.dataset.avs === 'hair') closet.hairOf[closet.draft.base] = t.dataset.v;
      draw(); $m.querySelector('.cl-panel').scrollTop = sc; return;
    }
    if (t.dataset.sexf !== undefined) { closet.sex = t.dataset.sexf; return draw(); }
    if (t.dataset.tc !== undefined) { closet.draft = { ...closet.draft, tc: t.dataset.tc }; return draw(); }
    if (t.dataset.keep !== undefined) { const l = looks(); if (l.length >= 8) { toast('코디는 8개까지 저장돼요. 하나를 지운 뒤 저장해 주세요'); return; } setLooks([...l, closet.draft]); toast('📌 코디를 저장했어요'); return draw(); }
    if (t.dataset.lookdel !== undefined) { const l = looks(); l.splice(Number(t.dataset.lookdel), 1); setLooks(l); return draw(); }
    if (t.dataset.look !== undefined) { const l = looks()[Number(t.dataset.look)]; if (l) { closet.draft = l; closet.hairOf[l.base] = l.hair; closet.sex = l.base; toast('코디를 입혔어요. 💾 저장을 눌러야 게임에도 보여요'); } return draw(); }
    if (t.dataset.rand !== undefined) { const base = Math.random() < 0.5 ? 'f' : 'm'; const hs = HAIRS.filter((h) => h.sex === base && avMine(h.id)); closet.draft = { v: 2, base, hair: hs[Math.floor(Math.random() * hs.length)]?.id || '', hc: Math.floor(Math.random() * AV_OPTS.hc.length), eye: pick(EYES, base, 0.3), nose: pick(PX_NOSES, base, 0.4), mouth: pick(PX_MOUTHS, base, 0.3), sk: closet.draft.sk, top: PX_TOPS.find((x) => x.id === closet.draft.top && (!x.sex || x.sex === base)) ? closet.draft.top : '', face: Math.random() < 0.4 ? '' : PX_FACES[Math.floor(Math.random() * PX_FACES.length)].id }; closet.hairOf[base] = closet.draft.hair; closet.sex = base; return draw(); }
    if (t.dataset.save !== undefined) {
      if (!avMine(closet.draft.hair) || !avMine(closet.draft.top)) { toast('아직 사지 않은 아이템이 있어요. 상점에서 먼저 사 주세요'); return; }
      try { await backend.saveProfile(user.uid, { av: closet.draft }); toast('아바타를 저장했어요! ✨'); sfxCoins(3); } catch (err) { toast('저장하지 못했어요: ' + err.message); }
      return draw();
    }
    if (t.dataset.shopgo !== undefined) {
      if (dirty() && avMine(closet.draft.hair) && avMine(closet.draft.top)) { try { await backend.saveProfile(user.uid, { av: closet.draft }); } catch {} }
      profileListeners.delete(draw); $m.remove();
      document.querySelectorAll('.hsheet').forEach(($s) => (($s.hidden = true)));
      if (t.dataset.shopgo) shopUi.cat = t.dataset.shopgo;
      nav('#/shop'); return;
    }
    const sc = $m.querySelector('.cl-panel')?.scrollTop || 0;
    try {
      if (t.dataset.wear) await backend.shop(user.uid, 'equip', t.dataset.wear, '', t.dataset.wear === 'ttl_fame' ? fameMine() : undefined);
      if (t.dataset.unwear) await backend.shop(user.uid, 'equip', '', t.dataset.unwear);
    } catch (err) { toast(err.message); }
    draw(); const $pn = $m.querySelector('.cl-panel'); if ($pn) $pn.scrollTop = sc;
  });
  profileListeners.add(draw);
  draw();
}
let nickEdit = null; // 닉네임 수정 중인 값 (null이면 수정 안 함)

function gameCard(g) {
  return `
    <div class="gcard-wrap">
      <button class="gcard ${g.comingSoon ? 'soon' : ''} ${g.deathmatch ? 'deathmatch' : ''} ${g.teamGame ? 'teamgame' : ''} ${g.coopGame ? 'coopgame' : ''}" data-game="${g.id}" aria-label="${esc(g.name)} ${g.comingSoon ? '(준비중)' : '방 만들기'}">
        <div class="gcard-art">${g.art}</div>
        <div class="ribbon"><span><i>◆</i>${esc(g.name)}<i>◆</i></span></div>
        <div class="gcard-top" data-rec="${g.id}">${recordLine(g.id)}</div>
        ${g.deathmatch ? '<div class="dm-stamp">DEATH<br>MATCH</div>' : ''}
        ${g.teamGame ? '<div class="tg-stamp">팀게임</div>' : ''}
        ${g.coopGame ? '<div class="tg-stamp coop">협동게임</div>' : ''}
        ${g.comingSoon ? '<div class="stamp">준비중</div>' : ''}
        <div class="gcard-bottom">
          <p class="gdesc">${esc(g.description)}</p>
          <span class="pill">${g.comingSoon ? 'COMING SOON' : '▶ 방 만들기'}</span>
        </div>
        <div class="gcard-foot">👥 ${playerCount(g)} · ⏱ ${esc(g.duration)}</div>
      </button>
      ${hasAI(g.id) && !g.comingSoon ? '<span class="ai-chip" title="AI 플레이어와 함께 할 수 있어요">🤖 AI 플레이어</span>' : ''}
    </div>`;
}

function recordLine(id) {
  const r = gameRecord(profile?.stats, id);
  const g = getGame(id);
  const top = g?.rewards?.[0];
  return r.plays
    ? `<span>${r.plays}전 ${r.wins}승 ${r.losses}패</span><span class="gold">승률 ${r.rate}%</span>`
    : `<span>첫 도전!</span><span class="gold">${g?.deathmatch ? `승자 ${GARNET}+${top}` : g?.coopGame ? `협동 ${GARNET} 점수 비례` : g?.teamGame ? `승리팀 ${GARNET}+${top}` : top ? `1등 ${GARNET}${top}` : 'NEW'}</span>`;
}
function refreshGameRecords() {
  $app.querySelectorAll('[data-rec]').forEach((el) => { el.innerHTML = recordLine(el.dataset.rec); });
}

// ───────── 프로필 편집 ─────────
function openProfileEditor() {
  const my = me();
  let draft = { uid: my.uid, name: my.name, photo: profile?.photo || '' };
  const shown = () => ({ ...draft, photo: draft.photo || user.photo });

  const $m = document.createElement('div');
  $m.className = 'modal-backdrop';
  $m.innerHTML = `
    <div class="modal panel" role="dialog" aria-modal="true" aria-label="프로필 편집">
      <h3 class="section-title sm">프로필 편집</h3>
      <div class="pe-preview"></div>
      <div class="row jc">
        <label class="btn sm">📷 사진 올리기<input type="file" accept="image/*" hidden></label>
        <button class="btn sm ghost" data-default>기본 사진</button>
      </div>
      <p class="label">캐릭터 고르기</p>
      <div class="preset-grid">
        ${AVATAR_PRESETS.map((p) => `<button class="preset" data-preset="${esc(p)}">${avatar({ photo: p })}<span>${esc(charName(p.slice(5)))}</span></button>`).join('')}
      </div>
      <p class="label">닉네임</p>
      <input name="nick" maxlength="12" value="${esc(draft.name)}">
      <div class="row end">
        <button class="btn ghost" data-cancel>취소</button>
        <button class="btn primary" data-save>저장</button>
      </div>
    </div>`;
  document.body.appendChild($m);

  const $preview = $m.querySelector('.pe-preview');
  const paint = () => {
    $preview.innerHTML = avatar(shown(), 'xl');
    $m.querySelectorAll('.preset').forEach((b) => b.classList.toggle('on', b.dataset.preset === draft.photo));
  };
  paint();

  const close = () => $m.remove();
  $m.onclick = (e) => { if (e.target === $m) close(); };
  $m.querySelector('[data-cancel]').onclick = close;
  $m.querySelector('[data-default]').onclick = () => { draft.photo = ''; paint(); };
  $m.querySelectorAll('.preset').forEach((b) => (b.onclick = () => { draft.photo = b.dataset.preset; paint(); }));
  $m.querySelector('input[type=file]').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try { draft.photo = await fileToAvatar(file); paint(); } catch { toast('이미지를 읽지 못했어요. 다른 사진으로 해 보세요'); }
  };
  $m.querySelector('[data-save]').onclick = async (e) => {
    const name = $m.querySelector('[name=nick]').value.trim();
    if (!name) return toast('닉네임을 입력해 주세요');
    e.target.disabled = true;
    try {
      await backend.saveProfile(user.uid, { name, photo: draft.photo });
      toast('프로필을 저장했어요');
      close();
    } catch (err) {
      console.error(err);
      toast('저장하지 못했어요. 잠시 후 다시 시도해 주세요');
      e.target.disabled = false;
    }
  };
}

// 올린 사진을 가운데 기준 정사각형 128px로 줄여서 저장 (용량 약 10KB)
async function fileToAvatar(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const s = Math.min(img.naturalWidth, img.naturalHeight);
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    c.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 128, 128);
    return c.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ───────── 게임 방 ─────────
let toRoomSeen = '';
function renderRoom(code) {
  $app.innerHTML = `${header()}<main class="wrap"><div class="center muted">방에 들어가는 중…</div></main>`;
  bindHeader();
  const $main = $app.querySelector('main');
  let joining = false;
  let joinError = '';

  const message = (title, sub) => {
    $main.innerHTML = `<div class="center panel"><h2 class="section-title">${esc(title)}</h2>${sub ? `<p class="muted">${esc(sub)}</p>` : ''}
      <a class="btn primary" href="#/">로비로 돌아가기</a></div>`;
  };

  // 게임 중 접속 확인: 10초마다 내 접속 신호, 40초 넘게 신호가 없는 사람은 나간 것으로 처리
  // (혼자 테스트 모드에서는 뒤쪽 탭이 느려져서 꺼 둬요. 확인용으로 ?presence 를 붙이면 켜져요)
  const HEARTBEAT_MS = 10000;
  const GONE_MS = (backend.mode === 'mock' && Number(new URLSearchParams(location.search).get('gone'))) || 40000; // ?gone= 은 테스트 모드에서만
  const presenceOn = backend.mode !== 'mock' || new URLSearchParams(location.search).has('presence');
  let latest = null;
  let lastSig = '';
  let secretUnsub = null;
  // 1순위: Realtime Database 접속 표시 (연결이 끊기면 서버가 자동으로 지움 → 대기 중에도 나간 사람 정리)
  let online = null; // 온라인 uid Set (null = 아직 모름/사용 불가)
  const missing = {}; // uid → 처음 안 보인 시각 (내 시계 기준)
  const enteredAt = Date.now();
  let rp = null, closed = false;
  voiceRoom = code; voiceLatest = null;
  if (presenceOn && backend.roomPresence) {
    backend.roomPresence(code, user.uid).then((h) => {
      if (!h) return;
      if (closed) { h.close(); return; }
      rp = h;
      h.watch((set) => { online = set; });
    }).catch(() => {});
  }
  const WAIT_GONE_MS = 3 * 60 * 1000; // 대기 중에는 넉넉히 (카톡으로 초대 링크 보내러 잠깐 나가도 괜찮게)
  const rtdbCheck = presenceOn ? setInterval(() => {
    // 내 접속 표시가 보일 때만 믿어요 (규칙 문제 등으로 아무도 안 보이면 다 내보내는 사고 방지)
    if (!online || !online.has(user.uid) || !latest || !latest.players[user.uid] || getGame(latest.gameId)?.solo) return;
    const limit = latest.status === 'playing' ? GONE_MS : WAIT_GONE_MS;
    if (Date.now() - enteredAt < GONE_MS) return; // 방금 들어왔으면 잠시 지켜봐요
    const now = Date.now();
    Object.values(latest.players).forEach((p) => {
      if (p.uid === user.uid || R.isBot(p.uid)) return;
      if (online.has(p.uid) || now - (p.joinedAt || 0) < GONE_MS) { delete missing[p.uid]; return; }
      missing[p.uid] ||= now;
      if (now - missing[p.uid] > limit) { delete missing[p.uid]; backend.mutateRoom(code, (r) => R.dropAbsent(r, p.uid)).catch(() => {}); }
    });
  }, 5000) : null;
  // 2순위(Realtime Database를 못 쓸 때만): 게임 중 10초마다 seen 기록
  const presence = presenceOn ? setInterval(() => {
    if (online?.has(user.uid) || !latest || latest.status !== 'playing' || !latest.players[user.uid] || getGame(latest.gameId)?.solo) return;
    backend.mutateRoom(code, (r) => R.heartbeat(r, user.uid)).catch(() => {});
    const now = Date.now();
    Object.values(latest.players).forEach((p) => {
      if (p.uid !== user.uid && !R.isBot(p.uid) && p.seen && now - p.seen > GONE_MS) {
        backend.mutateRoom(code, (r) => R.dropIfGone(r, p.uid, GONE_MS)).catch(() => {});
      }
    });
  }, Math.min(HEARTBEAT_MS, GONE_MS / 3)) : null;

  const vol = mountVolume();
  const unsub = backend.watchRoom(code, (room, err) => {
    latest = room;
    if (room?.status === 'playing' && room.players?.[user.uid]) startThemeBgm(room.gameId); else stopGameBgm();
    if (err) return message('방을 불러오지 못했어요', err.message);
    if (!room) return message('방을 찾을 수 없어요', '코드가 맞는지, 방이 아직 있는지 확인해 주세요.');
    const game = getGame(room.gameId);
    if (!game) return message('알 수 없는 게임이에요');

    // 초대 링크로 들어온 경우 자동 참가
    if (!room.players[user.uid]) {
      if (joinError) return message(joinError);
      if (room.status !== 'waiting') return message('이미 게임이 진행 중이에요', '게임이 끝나고 방장이 새 게임을 열면 다시 들어올 수 있어요.');
      if (!joining) {
        joining = true;
        profileReady().then(() => backend.mutateRoom(code, (r) => R.join(r, me(), game)))
          .catch((e) => { joinError = e.message; message(e.message); })
          .finally(() => (joining = false));
      }
      return;
    }
    // 서버가 진행하는 게임: 내 비밀(역할 등)을 따로 받아요 (본인만 읽을 수 있음)
    if (game.serverMoves && !secretUnsub && backend.watchSecret) {
      secretUnsub = backend.watchSecret(code, user.uid, (d) => {
        roomSecret = d;
        if (latest && latest.players?.[user.uid] && $main.isConnected) { lastSig = ''; drawRoom($main, latest, getGame(latest.gameId)); }
      });
    }
    // 게임 도중 누가 나가서 '대기실로' 중단된 판: 알려 주고, 대기실로 넘기기가 안 됐으면 누구든 넘겨요
    if (room.status === 'finished' && room.result?.toRoom) {
      const k = `${room.code}:${room.matchId}:${room.result.message}`;
      if (toRoomSeen !== k) { toRoomSeen = k; toast(room.result.message); const uid = user.uid; setTimeout(() => backend.mutateRoom(code, (r) => R.backToRoom(r, uid)).catch(() => {}), 1500); }
    }
    recordIfFinished(room);
    driveBots(room);
    setPresence({ state: room.status === 'playing' ? 'playing' : 'waiting', room: room.code, game: room.gameId });
    // 접속 신호(seen)만 바뀐 경우에는 화면을 다시 그리지 않아요 (입력 중 깜빡임 방지)
    // (방 채팅 room.chat만 빼요 — 게임 안 채팅 room.game.chat은 바뀌면 다시 그려야 해요)
    const sig = JSON.stringify(room, function (k, v) { return k === 'seen' || (k === 'chat' && this === room) ? undefined : v; });
    if (sig === lastSig && $main.querySelector('.room-head')) { drawRoomChat(room); drawIntro(room, game); drawVoice(room, game); drawEndModal(room, game); drawRestartVote(room); return; }
    lastSig = sig;
    drawRoom($main, room, game);
    drawIntro(room, game);
    drawVoice(room, game);
    drawEndModal(room, game);
    drawRestartVote(room);
  });

  return () => { closed = true; stopBots(); clearBubbleFloats(); closeIntro(); closeVoice(); closeEndModal(); endModal.key = ''; closeRestartVote(); unsub(); secretUnsub?.(); roomSecret = null; if (presence) clearInterval(presence); if (rtdbCheck) clearInterval(rtdbCheck); rp?.close(); stopGameBgm(); vol(); };
}

// ───────── 방 채팅 (이 방에 들어온 사람끼리만) ─────────
const RCHAT_FOLD = 'og:roomChatFolded';
const rchat = { code: '', draft: '', seen: 0, focus: false };
function drawRoomChat(room, full = false) {
  drawBubbles(room);
  const $c = document.getElementById('rchat');
  if (!$c) return;
  if (rchat.code !== room.code) { rchat.code = room.code; rchat.draft = ''; rchat.seen = Date.now(); }
  const msgs = room.chat || [];
  const folded = localStorage.getItem(RCHAT_FOLD) === '1';
  if (!folded) rchat.seen = Math.max(rchat.seen, ...msgs.map((m) => m.t), 0);
  const unread = folded ? msgs.filter((m) => m.t > rchat.seen && m.uid !== user.uid).length : 0;
  const list = msgs.length ? msgs.map((m) => {
    const d = new Date(m.t);
    return `<li class="${m.uid === user.uid ? 'me' : ''}"><b>${esc(room.players[m.uid]?.name || m.name)}</b><span>${esc(m.text)}</span><small>${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}</small></li>`;
  }).join('') : '<li class="rc-empty">이 방에 있는 사람끼리만 보이는 채팅이에요. 인사를 건네 보세요 👋</li>';

  if (!full && $c.querySelector('.rc-list') && $c.classList.contains('folded') === folded) {
    // 채팅만 바뀐 경우: 목록만 바꾸고 입력칸은 그대로
    const $l = $c.querySelector('.rc-list');
    const atBottom = $l.scrollHeight - $l.scrollTop - $l.clientHeight < 30;
    $l.innerHTML = list;
    if (atBottom) $l.scrollTop = $l.scrollHeight;
    $c.querySelector('.rc-unread')?.replaceWith(...(unread ? [Object.assign(document.createElement('i'), { className: 'rc-unread', textContent: unread })] : []));
    if (unread && !$c.querySelector('.rc-unread')) $c.querySelector('.rc-head').insertAdjacentHTML('beforeend', `<i class="rc-unread">${unread}</i>`);
    return;
  }
  $c.classList.toggle('folded', folded);
  $c.innerHTML = `
    <h3 class="rc-head" data-rcfold role="button" tabindex="0">💬 방 채팅 <span class="muted">이 방 사람끼리만</span>${unread ? `<i class="rc-unread">${unread}</i>` : ''}<span class="chevron">▾</span></h3>
    <div class="rc-body">
      <ul class="rc-list">${list}</ul>
      <form class="rc-form"><input maxlength="120" placeholder="메시지 입력" autocomplete="off"><button class="btn sm primary">보내기</button></form>
    </div>`;
  const $l = $c.querySelector('.rc-list');
  $l.scrollTop = $l.scrollHeight;
  const $in = $c.querySelector('input');
  $in.value = rchat.draft;
  $in.oninput = () => (rchat.draft = $in.value);
  $in.onfocus = () => (rchat.focus = true);
  $in.onblur = () => setTimeout(() => { if ($in.isConnected) rchat.focus = false; }, 0);
  if (rchat.focus && !folded) $in.focus();
  const fold = () => { localStorage.setItem(RCHAT_FOLD, folded ? '0' : '1'); drawRoomChat(room, true); };
  $c.querySelector('[data-rcfold]').onclick = fold;
  $c.querySelector('[data-rcfold]').onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fold(); } };
  $c.querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    const text = $in.value.trim();
    if (!text) return;
    const block = room.status === 'playing' && room.game ? getGame(room.gameId)?.chatBlock?.(room.game, user.uid) : '';
    if (block) return toast(block);
    rchat.draft = ''; $in.value = '';
    backend.mutateRoom(room.code, (r) => R.chat(r, user.uid, text)).catch((err) => toast(err.message));
  };
}

// ───────── 음성 채팅 (방 안에서만, 혼자 하는 게임 제외) ─────────
let voice = null, voiceRoom = '', voiceLatest = null, $vdock = null, voiceBusy = false;
function closeVoice() {
  voice?.stop(); voice = null; setDuck(false);
  $vdock?.remove(); $vdock = null; voiceRoom = '';
}
function drawVoice(room, game) {
  voiceLatest = room;
  if (game?.solo || !room.players?.[user.uid] || room.code !== voiceRoom) { if (game?.solo) closeVoice(); return; }
  if (!$vdock) {
    $vdock = document.createElement('div');
    $vdock.className = 'vdock';
    document.body.appendChild($vdock);
    $vdock.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-v]'); if (!b || voiceBusy) return;
      if (b.dataset.v === 'join') {
        voiceBusy = true;
        try {
          voice = createVoice({ backend, code: room.code, uid: user.uid, members: () => Object.keys(voiceLatest?.players || {}), onChange: () => paintVoice() });
          const st = await voice.start();
          setDuck(true);
          if (st.listenOnly) toast('마이크를 쓸 수 없어서 듣기만 해요 (브라우저에서 마이크를 허용해 주세요)');
        } catch (err) { voice = null; toast(err.message); }
        voiceBusy = false;
      } else if (b.dataset.v === 'mute') voice?.toggleMute();
      else if (b.dataset.v === 'leave') { voice?.stop(); voice = null; setDuck(false); }
      paintVoice();
    });
  }
  // 게임 규칙상 말하면 안 되는 순간엔 자동 음소거
  const reason = room.status === 'playing' && room.game ? (game?.voiceMute?.(room.game, user.uid) || '') : '';
  voice?.setForced(reason);
  voice?.refresh();
  paintVoice();
}
function paintVoice() {
  if (!$vdock) return;
  const room = voiceLatest;
  if (!voice?.on) { $vdock.className = 'vdock off'; $vdock.innerHTML = `<button class="vbtn" data-v="join" title="방 음성 채팅 참여">🎙️<span>음성채팅</span></button>`; return; }
  const st = voice.state();
  const faces = st.members.filter((u) => room?.players?.[u]).map((u) => {
    const p = room.players[u], muted = st.info[u]?.m;
    return `<span class="vface ${st.speaking.has(u) ? 'talk' : ''} ${muted ? 'muted' : ''} ${u !== user.uid && !st.connected.includes(u) ? 'wait' : ''}" title="${esc(p.name)}">${avatar(p, 'xs')}${muted ? '<i>🔇</i>' : ''}</span>`;
  }).join('');
  $vdock.className = 'vdock';
  $vdock.innerHTML = `<div class="vfaces">${faces}</div>
    <button class="vbtn ${st.muted ? 'muted' : 'live'}" data-v="mute" ${st.listenOnly || st.forced ? 'disabled' : ''} title="${st.forced ? esc(st.forced) : '마이크 켜기/끄기'}">${st.muted ? '🔇' : '🎙️'}</button>
    <button class="vbtn ghost" data-v="leave" title="음성 채팅 나가기">✕</button>
    ${st.forced ? `<div class="vnote">${esc(st.forced)}</div>` : ''}`;
}

// ───────── 게임 방법 영상 (시작 전에 모두에게 한 번) ─────────
// video/rules/{게임id}.mp4 가 있으면 영상, 없으면 규칙 설명을 한 장씩 넘겨 보여줘요
const intro = { at: 0, $el: null, timer: 0, starting: 0, tick: 0, room: null, game: null };
// ── 다시하기 동의 창 (모든 게임 공통) ──
const rv = { $: null, at: 0, starting: 0, denied: 0, tick: 0 };
function doRestart(code) {
  closeEndModal();
  return backend.mutateRoom(code, (r) => R.abortForRestart(r, user.uid))
    .catch((e) => { if (e.message !== '__noop') throw e; })
    .then(() => backend.mutateRoom(code, (r) => R.restart(r, getGame(r.gameId), user.uid)))
    .catch((e) => showAlert(e.message));
}
// 게임이 끝난 뒤 '한 번 더 하기' (누구나 요청, 모두 동의하면 같은 사람들로 바로 새 판)
function requestAgain(room) {
  closeEndModal();
  if (R.humans(room).length <= 1) { if (room.hostId === user.uid) doRestart(room.code); return; }
  backend.mutateRoom(room.code, (r) => R.requestRestart(r, user.uid)).catch((e) => showAlert(e.message));
}
function closeRestartVote() { rv.$?.remove(); rv.$ = null; rv.at = 0; clearInterval(rv.tick); rv.tick = 0; }
function drawRestartVote(room) {
  const isHost = room.hostId === user.uid;
  const d = room.restartDenied;
  if (d && d.at !== rv.denied) {
    const first = rv.denied === 0 && Date.now() - d.at > 5000; // 방에 막 들어왔을 때 옛 알림은 건너뛰기
    rv.denied = d.at;
    if (!first) toast(d.why === 'timeout' ? '다시하기: 30초 안에 모두 동의하지 않아 취소됐어요' : d.why === 'host' ? '요청한 사람이 다시하기를 취소했어요' : `${d.name || '누군가'}님이 거절했어요`);
  }
  const v = room.restartVote;
  if (!v || !room.players?.[user.uid]) { closeRestartVote(); return; }
  const ids = Object.keys(room.players);
  const yes = ids.filter((u) => v.yes?.[u]).length;
  // 모두 동의 → 방장 화면이 다시 시작
  if (isHost && R.restartReady(room) && rv.starting !== v.at) { rv.starting = v.at; closeRestartVote(); doRestart(room.code); return; }
  if (rv.at !== v.at) {
    closeRestartVote();
    rv.at = v.at;
    rv.$ = document.createElement('div');
    rv.$.className = 'rv-ov';
    document.body.appendChild(rv.$);
    rv.tick = setInterval(() => {
      if (!rv.$) return;
      const left = Math.max(0, Math.ceil((v.at + R.RESTART_VOTE_MS - Date.now()) / 1000));
      const $s = rv.$.querySelector('[data-rvleft]'); if ($s) $s.textContent = left;
      if (left <= 0 && (isHost || byMe)) { clearInterval(rv.tick); backend.mutateRoom(room.code, (r) => (r.restartVote?.at === v.at ? R.cancelRestart(r, 'timeout') : r)).catch(() => {}); }
    }, 500);
  }
  const mine = !!v.yes?.[user.uid];
  const byMe = (v.by || room.hostId) === user.uid;
  const host = room.players[v.by || room.hostId]?.name || '방장';
  const word = v.again ? '한 번 더 하기' : '다시하기';
  rv.$.innerHTML = `<div class="rv-box" role="dialog" aria-modal="true">
    <div class="rv-ico">${v.again ? '🔁' : '🔄'}</div>
    <h3>${byMe ? `${word} 동의를 기다리는 중` : `${esc(host)}님이 ${word}를 요청했어요`}</h3>
    <p>${byMe ? '모두 동의하면 바로 새 판이 시작돼요' : v.again ? '동의하면 같은 사람들로 한 판 더 시작해요' : '동의하면 지금 판은 기록 없이 끝나고 같은 사람들로 처음부터 다시 시작해요'}</p>
    <ul class="rv-list">${ids.map((u) => `<li class="${v.yes?.[u] ? 'ok' : ''}">${avatar(room.players[u])}<b>${esc(room.players[u].name)}</b><span>${v.yes?.[u] ? '✔ 동의' : '…'}</span></li>`).join('')}</ul>
    <div class="rv-cnt">${yes}/${ids.length}명 동의 · 남은 시간 <b data-rvleft>${Math.max(0, Math.ceil((v.at + R.RESTART_VOTE_MS - Date.now()) / 1000))}</b>초</div>
    <div class="rv-btns">${byMe
      ? '<button class="btn ghost" data-rvcancel>요청 취소</button>'
      : mine ? '<span class="muted">동의했어요. 다른 사람을 기다리는 중…</span>'
      : '<button class="btn ghost" data-rvno>거절</button><button class="btn primary" data-rvyes>동의</button>'}</div>
  </div>`;
  rv.$.querySelector('[data-rvyes]')?.addEventListener('click', () => backend.mutateRoom(room.code, (r) => R.voteRestart(r, user.uid, true)).catch((e) => e.message !== '__noop' && toast(e.message)));
  rv.$.querySelector('[data-rvno]')?.addEventListener('click', () => backend.mutateRoom(room.code, (r) => R.voteRestart(r, user.uid, false)).catch((e) => e.message !== '__noop' && toast(e.message)));
  rv.$.querySelector('[data-rvcancel]')?.addEventListener('click', () => backend.mutateRoom(room.code, (r) => R.cancelRestart(r, 'host')).catch(() => {}));
}

// ── 게임 종료 결과창: 끝나면 한 번 띄워 순위·승자·인장을 정리해 보여 줘요 (모든 게임 공통) ──
const endModal = { key: '', $el: null, timer: 0 };
function closeEndModal() {
  clearTimeout(endModal.timer); endModal.timer = 0;
  endModal.$el?.remove(); endModal.$el = null;
}
function endRows(room) {
  const r = room.result || {};
  const nameOf = (uid) => room.players?.[uid]?.name || r.names?.[uid] || '나간 플레이어';
  let rows = (r.ranking || []).map((x) => ({ ...x }));
  if (!rows.length) {
    const win = new Set(r.winners || []);
    rows = Object.keys(room.players || {}).map((uid) => ({ uid, place: win.has(uid) ? 1 : 2 }));
  }
  rows.sort((a, b) => (Number(a.place) || 99) - (Number(b.place) || 99));
  return rows.map((x) => ({ ...x, name: nameOf(x.uid), p: room.players?.[x.uid] || { uid: x.uid, name: nameOf(x.uid) }, garnets: r.rewards?.[x.uid] ?? x.garnets ?? 0 }));
}
function drawEndModal(room, game) {
  const r = room.result;
  const key = `${room.code}:${room.matchId || ''}:${room.gameId}`;
  if (room.status !== 'finished' || !r || r.aborted || !room.players?.[user.uid]) { if (room.status !== 'finished') { closeEndModal(); endModal.key = ''; } return; }
  if (endModal.key === key) return; // 이번 판은 이미 띄웠거나 닫았어요
  endModal.key = key;
  closeEndModal();
  endModal.timer = setTimeout(() => { // 마지막 움직임을 잠깐 본 뒤에 떠요
    endModal.timer = 0;
    const rows = endRows(room);
    const winners = r.winners?.length ? r.winners : rows.filter((x) => Number(x.place) === 1).map((x) => x.uid);
    const team = game.teamGame || game.deathmatch;
    const coop = game.coopGame;
    const myReward = r.rewards?.[user.uid] || 0;
    const head = r.draw ? '무승부!'
      : coop ? (myReward >= 0 && winners.length ? '🎉 미션 성공!' : '😢 미션 실패')
      : game.solo ? '게임 종료'
      : winners.length ? `🏆 ${winners.map((u) => esc(rows.find((x) => x.uid === u)?.name || '?')).join(', ')} 승리!` : '게임 종료';
    const iWon = winners.includes(user.uid);
    const medal = (pl) => (pl === 1 ? '🥇' : pl === 2 ? '🥈' : pl === 3 ? '🥉' : `${pl}등`);
    const showPlace = !team && !coop && (r.ranking || []).length;
    const $o = document.createElement('div');
    $o.className = 'end-ov';
    $o.innerHTML = `<div class="end-box ${iWon ? 'won' : ''}" role="dialog" aria-modal="true" aria-label="경기 결과">
      <div class="end-eyebrow">${game.emoji} ${esc(game.name)} · 경기 결과</div>
      <h2 class="end-title">${head}</h2>
      ${winners.length && !r.draw && !coop && !game.solo ? `<div class="end-champs">${winners.map((u) => { const x = rows.find((y) => y.uid === u); return `<div class="end-champ"><span class="end-crown">👑</span>${avatar(x?.p || { uid: u }, 'lg')}<b>${esc(x?.name || '?')}</b></div>`; }).join('')}</div>` : ''}
      ${r.message ? `<p class="end-msg">${esc(r.message)}</p>` : ''}
      ${r.practice ? '<p class="end-practice">🤖 AI와 함께한 연습 판이라 인장·전적은 기록되지 않아요</p>' : ''}
      <ol class="end-list">${rows.map((x) => `
        <li class="${x.uid === user.uid ? 'me' : ''} ${winners.includes(x.uid) ? 'win' : ''}">
          <span class="end-pl">${showPlace ? medal(Number(x.place) || 0) : team || coop ? (winners.includes(x.uid) ? 'WIN' : 'LOSE') : ''}</span>
          ${avatar(x.p)}
          <span class="end-nm">${esc(x.name)}${x.uid === user.uid ? ' <small>(나)</small>' : ''}</span>
          <span class="end-sc">${x.score != null && x.score !== '' ? `${esc(x.score)}점` : ''}</span>
          <span class="end-gn ${x.garnets < 0 ? 'minus' : ''}">${x.garnets && !game.solo ? `${GARNET}${x.garnets > 0 ? '+' : '−'}${Math.abs(x.garnets)}` : ''}</span>
        </li>`).join('')}</ol>
      <div class="end-btns">
        <button class="btn ghost" data-eclose>결과 화면 보기</button>
        <button class="btn primary" data-eagain>🔁 한 번 더 하기</button>
      </div>
    </div>`;
    document.body.appendChild($o);
    endModal.$el = $o;
    $o.querySelector('[data-eclose]').onclick = closeEndModal;
    $o.onclick = (e) => { if (e.target === $o) closeEndModal(); };
    $o.querySelector('[data-eagain]').onclick = () => requestAgain(room);
  }, 1400);
}

function closeIntro() {
  clearInterval(intro.timer); clearInterval(intro.tick);
  intro.$el?.remove();
  intro.$el = null; intro.at = 0;
}
function drawIntro(room, game) {
  if (room.status !== 'waiting' || !room.intro || !room.players?.[user.uid]) { closeIntro(); return; }
  intro.room = room; intro.game = game;
  const ack = room.intro.ack || {};
  const ids = Object.keys(room.players);
  const done = ids.filter((u) => ack[u]).length;
  // 방장: 모두 확인했거나 2분이 지나면 진짜로 시작
  if (room.hostId === user.uid && R.introReady(room) && intro.starting !== room.intro.at) {
    intro.starting = room.intro.at;
    // 다음 틱에 시작해요: 저장이 바로 화면에 반영되는 경우(테스트 모드) 이 함수가 옛 방 정보로 창을 다시 만들지 않게
    setTimeout(() => backend.mutateRoom(room.code, (r) => (r.intro ? R.start(r, game, user.uid) : r)).catch((e) => {
      // 시작할 수 없으면(누가 빠지거나 준비가 풀림) 영상을 닫고 대기실로 돌아가요 — 계속 재시도하지 않아요
      toast(`${e.message} · 대기실로 돌아가요`);
      backend.mutateRoom(room.code, (r) => R.cancelIntro(r)).catch(() => {});
    }), 0);
  }
  if (intro.at !== room.intro.at) {
    closeIntro();
    intro.at = room.intro.at;
    const rules = (game.rules || []).map((t) => String(t));
    const $o = document.createElement('div');
    $o.className = 'intro-ov';
    $o.innerHTML = `<div class="intro-box">
      <div class="intro-title">🎬 <b>${esc(game.name)}</b> 게임 방법</div>
      <div class="intro-media">
        <video class="intro-video" src="video/rules/${esc(game.id)}.mp4?v=${APP_VERSION}" playsinline autoplay controls preload="metadata"></video>
        <div class="intro-slides" hidden>
          <div class="intro-emoji">${esc(game.emoji || '🎲')}</div>
          <p class="intro-text"></p>
          <div class="intro-dots">${rules.map(() => '<i></i>').join('')}</div>
        </div>
      </div>
      <button class="intro-x" data-ileave title="방 나가기">✕ 나가기</button><div class="intro-btns"><button class="btn ghost" data-ireplay>다시보기</button><button class="btn primary" data-iok>확인</button></div>
      <div class="intro-wait" hidden></div>
    </div>`;
    document.body.appendChild($o);
    intro.$el = $o;
    intro.tick = setInterval(() => intro.room && drawIntro(intro.room, intro.game), 3000); // 2분 제한 확인
    const $v = $o.querySelector('video');
    const slides = () => {
      clearInterval(intro.timer);
      $o.querySelector('.intro-unmute')?.remove();
      $v.remove();
      const $s = $o.querySelector('.intro-slides'); $s.hidden = false;
      if (!rules.length) { $o.querySelector('.intro-text').textContent = '준비되면 확인을 눌러 주세요!'; return; }
      let i = 0;
      const show = () => {
        $o.querySelector('.intro-text').textContent = rules[i];
        $o.querySelectorAll('.intro-dots i').forEach(($d, k) => $d.classList.toggle('on', k <= i));
        $s.classList.remove('flip'); void $s.offsetWidth; $s.classList.add('flip');
      };
      show();
      intro.timer = setInterval(() => { if (i < rules.length - 1) { i++; show(); } else clearInterval(intro.timer); }, 4200);
      $s.onclick = () => { if (i < rules.length - 1) { i++; show(); } };
    };
    $v.addEventListener('error', slides);
    $v.play?.()?.catch(() => {
      // 소리 있는 자동 재생이 막히면 음소거로 재생하고, 눌러서 소리를 켤 수 있게 해요
      if ($v.error) return;
      $v.muted = true; $v.play().catch(() => {});
      const $u = document.createElement('button'); $u.className = 'intro-unmute'; $u.textContent = '🔇 눌러서 소리 켜기';
      $u.onclick = () => { $v.muted = false; $v.play().catch(() => {}); $u.remove(); };
      $o.querySelector('.intro-media').appendChild($u);
    });
    const ok = () => backend.mutateRoom(room.code, (r) => R.ackIntro(r, user.uid)).catch((e) => { if (e.message !== '__noop') toast(e.message); });
    $o.querySelector('[data-ileave]').onclick = () => { closeIntro(); document.querySelector('[data-leave]')?.click(); };
    $o.querySelector('[data-ireplay]').onclick = () => {
      if ($v.isConnected) { $v.currentTime = 0; $v.play().catch(() => {}); } else slides();
    };
    $o.querySelector('[data-iok]').onclick = () => { ok(); if (!getGame(room.gameId)?.ownFull || isPhone()) enterBrowserFull(); };
  }
  const $w = intro.$el.querySelector('.intro-wait');
  if (ack[user.uid]) {
    intro.$el.querySelector('.intro-btns').hidden = true;
    intro.$el.querySelector('video')?.pause();
    $w.hidden = false;
    $w.innerHTML = `다른 사람을 기다리는 중… <b>${done}/${ids.length}</b><small>모두 확인하면 바로 시작해요</small>`;
  }
}

// ───────── 게임 중 채팅: 초상화 위 말풍선 ─────────
const BUBBLE_MS = 6000;
const gchat = { draft: '', focus: false };
// 말풍선은 게임 화면 속 내 캐릭터(얼굴) 위에 떠요. 게임 화면에 얼굴이 없으면 왼쪽 프로필 칸에.
const bubFloats = {}; // uid → { el, t }
let bubRaf = 0;
const bubVisible = (e) => { if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 6 && r.height > 6 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
// 게임 화면의 그 사람 얼굴: 화면 안에 보이는 것 먼저, 없으면 스크롤 밖에 있는 것이라도 (말풍선은 화면 끝에 붙여서 보여요)
const gameEl = (uid, attr) => {
  const a = document.querySelector('.game-area');
  // 대기실(원탁)에서는 자리의 프로필 사진 위에 띄워요
  const all = (a ? [...a.querySelectorAll(`[${attr}="${CSS.escape(uid)}"]`)] : [...document.querySelectorAll(`.wtable .wseat[data-uid="${CSS.escape(uid)}"] .seat-av`)])
    .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 6 && r.height > 6; });
  return all.find(bubVisible) || all[0] || null;
};
function drawBubbles(room) {
  const now = Date.now();
  const last = {};
  (room.chat || []).forEach((m) => { if (now - m.t < BUBBLE_MS && (!room.startedAt || m.t >= room.startedAt - 1000)) last[m.uid] = m; });
  document.querySelectorAll('[data-bub]').forEach(($b) => {
    const uid = $b.dataset.bub;
    let m = last[uid];
    // 게임 화면 안의 자리는 화면이 자주 다시 그려져서 말풍선이 금방 사라져요 → 게임 화면은 얼굴(data-pf)을 따라다니는 말풍선으로
    if ($b.closest('.game-area') || (m && gameEl(uid, 'data-pf'))) m = null; // 게임 화면에 띄우면 왼쪽 칸에는 안 띄워요
    const key = m ? String(m.t) : '';
    if ($b.dataset.key === key) return; // 같은 말풍선이면 그대로 (애니메이션 유지)
    $b.dataset.key = key;
    $b.innerHTML = m ? `<span class="bub${bubCls(room.players?.[uid])}" style="animation-delay:-${now - m.t}ms">${esc(m.text)}</span>` : '';
  });
  // 게임 화면의 얼굴 위 말풍선 (화면이 다시 그려져도 따라가요)
  Object.keys(bubFloats).forEach((uid) => { if (!last[uid] || last[uid].t !== bubFloats[uid].t) { bubFloats[uid].el.remove(); delete bubFloats[uid]; } });
  Object.values(last).forEach((m) => {
    if (bubFloats[m.uid] || !gameEl(m.uid, 'data-pf')) return;
    const el = document.createElement('div');
    el.className = 'bub-float';
    el.innerHTML = `<span class="bub${bubCls(room.players?.[m.uid])}" style="animation-delay:-${now - m.t}ms">${esc(m.text)}</span>`;
    document.body.appendChild(el);
    bubFloats[m.uid] = { el, t: m.t };
  });
  if (!bubRaf && Object.keys(bubFloats).length) bubRaf = requestAnimationFrame(moveBubbles);
  // 게임 화면이 조금 늦게 그려지는 경우를 위해, 말풍선이 떠 있는 동안 잠깐씩 다시 확인해요
  if (Object.keys(last).length && !bubRetry) bubRetry = setTimeout(() => { bubRetry = 0; if (document.querySelector('.game-area, [data-bub], .wtable')) drawBubbles(room); }, 400);
}
let bubRetry = 0;
function moveBubbles() {
  bubRaf = 0;
  const now = Date.now();
  for (const [uid, f] of Object.entries(bubFloats)) {
    const $t = now - f.t < BUBBLE_MS ? gameEl(uid, 'data-pf') : null;
    if (now - f.t >= BUBBLE_MS) { f.el.remove(); delete bubFloats[uid]; continue; }
    if (!$t) { f.el.style.visibility = 'hidden'; continue; }
    const r = $t.getBoundingClientRect(), w = f.el.offsetWidth;
    const x = Math.max(w / 2 + 4, Math.min(innerWidth - w / 2 - 4, r.left + r.width / 2));
    const h = f.el.offsetHeight;
    const below = r.top < h + 10; // 화면 위쪽 끝이면 얼굴 아래로
    let y = below ? r.bottom + 6 : r.top - 6 - h;
    y = Math.max(4, Math.min(innerHeight - h - 6, y)); // 얼굴이 화면 밖(스크롤 아래)이면 화면 끝에 붙여요
    f.el.classList.toggle('below', below);
    f.el.classList.toggle('edge', r.top > innerHeight || r.bottom < 0);
    f.el.style.visibility = '';
    f.el.style.transform = `translate(${x}px, ${y}px) translateX(-50%)`;
  }
  if (Object.keys(bubFloats).length) bubRaf = requestAnimationFrame(moveBubbles);
}
// 위쪽 💬 버튼: 왼쪽 칸의 채팅 입력이 보이면 거기로, 안 보이면(넓은 게임판) 화면 아래에 입력창을 띄워요
function openChatBar(room) {
  const $in = [...document.querySelectorAll('.gchat input')].find(bubVisible);
  if ($in) { $in.focus(); return; }
  document.querySelector('.gchat-bar')?.remove();
  const $f = document.createElement('form');
  $f.className = 'gchat-bar';
  $f.innerHTML = '<input maxlength="60" placeholder="💬 말풍선으로 띄울 말" autocomplete="off" enterkeyhint="send"><button class="btn sm primary">보내기</button><button type="button" class="btn sm" data-x aria-label="닫기">✕</button>';
  document.body.appendChild($f);
  const $i = $f.querySelector('input');
  const close = () => $f.remove();
  $f.querySelector('[data-x]').onclick = close;
  $i.onblur = () => setTimeout(() => { if (!$f.contains(document.activeElement)) close(); }, 150);
  $f.onsubmit = (e) => {
    e.preventDefault();
    const text = $i.value.trim();
    if (!text) return close();
    close();
    sendRoomChat(room, text);
  };
  $i.focus();
}
// 게임 화면 안의 채팅칸에서도 쓰는 방 채팅 보내기 (말풍선이 프로필에 떠요)
function sendRoomChat(room, text) {
  text = String(text || '').trim().slice(0, 60);
  if (!text) return;
  const block = room.status === 'playing' && room.game ? getGame(room.gameId)?.chatBlock?.(room.game, user.uid) : '';
  if (block) { toast(block); return; }
  backend.mutateRoom(room.code, (r) => R.chat(r, user.uid, text)).catch((err) => toast(err.message));
}
function clearBubbleFloats() { document.querySelector('.gchat-bar')?.remove(); Object.values(bubFloats).forEach((f) => f.el.remove()); for (const k in bubFloats) delete bubFloats[k]; }
function bindGameChat($main, room) {
  const $f = $main.querySelector('.gchat');
  if (!$f) return;
  const $in = $f.querySelector('input');
  $in.value = gchat.draft;
  $in.oninput = () => (gchat.draft = $in.value);
  $in.onfocus = () => (gchat.focus = true);
  $in.onblur = () => setTimeout(() => { if ($in.isConnected) gchat.focus = false; }, 0);
  if (gchat.focus) $in.focus();
  $f.onsubmit = (e) => {
    e.preventDefault();
    const text = $in.value.trim();
    if (!text) return;
    const block = room.status === 'playing' && room.game ? getGame(room.gameId)?.chatBlock?.(room.game, user.uid) : '';
    if (block) return toast(block);
    gchat.draft = ''; $in.value = '';
    backend.mutateRoom(room.code, (r) => R.chat(r, user.uid, text)).catch((err) => toast(err.message));
  };
}

// 화면 오른쪽 아래 음량 버튼 (BGM·효과음 음량 / 음소거)
function mountVolume() {
  const $v = document.createElement('div');
  $v.className = 'vol';
  $v.innerHTML = `
    <div class="vol-pop" hidden>
      <div class="vol-t">🎵 게임 소리</div>
      <input type="range" min="0" max="100" step="5" aria-label="음량">
      <div class="vol-row"><span class="vol-num"></span><button class="btn sm" data-mute></button></div>
    </div>
    <button class="vol-btn" aria-label="소리 설정"></button>`;
  document.body.appendChild($v);
  const $pop = $v.querySelector('.vol-pop'), $btn = $v.querySelector('.vol-btn'), $r = $v.querySelector('input'), $mute = $v.querySelector('[data-mute]');
  const paint = () => {
    const v = Math.round(getVolume() * 100), m = isMuted() || v === 0;
    $btn.textContent = m ? '🔇' : v < 40 ? '🔉' : '🔊';
    $btn.classList.toggle('muted', m);
    $r.value = v;
    $v.querySelector('.vol-num').textContent = m ? '음소거' : `${v}%`;
    $mute.textContent = m ? '🔊 소리 켜기' : '🔇 음소거';
  };
  $btn.onclick = (e) => { e.stopPropagation(); $pop.hidden = !$pop.hidden; };
  $r.oninput = () => setVolume(Number($r.value) / 100);
  $mute.onclick = () => { if (isMuted() || getVolume() === 0) { if (getVolume() === 0) setVolume(0.5); setMuted(false); } else setMuted(true); };
  const outside = (e) => { if (!$v.contains(e.target)) $pop.hidden = true; };
  document.addEventListener('pointerdown', outside);
  const off = onSoundChange(paint);
  paint();
  return () => { off(); document.removeEventListener('pointerdown', outside); $v.remove(); };
}

// 게임이 끝나면 내 전적에 한 번만 기록
// ───────── AI 플레이어 ─────────
// 방장의 화면이 AI 대신 생각하고 동작을 보내요. 한 번에 한 수씩, 생각하는 척 잠깐 기다렸다가.
const bots = { timer: 0, busy: false, room: null, fails: 0, failKey: '' };
function stopBots() { clearTimeout(bots.timer); bots.timer = 0; bots.room = null; }
function driveBots(room) {
  bots.room = room;
  if (!room || room.status !== 'playing' || room.hostId !== user?.uid || !AI[room.gameId] || !R.hasBots(room)) return;
  if (bots.timer || bots.busy) return;
  const ai = AI[room.gameId];
  const ids = Object.keys(room.players).filter(R.isBot);
  // 누구 차례인지만 가볍게 확인 (ready가 있으면 그것으로 — 오래 생각하는 AI를 두 번 돌리지 않게)
  const who = ids.find((b) => { try { return ai.ready ? ai.ready(room.game, b) : !!ai.think(room.game, b, room.players); } catch (e) { console.warn('AI 오류', e); return false; } });
  if (!who) return;
  const key = `${room.code}:${room.matchId}:${JSON.stringify(room.game).length}:${who}`;
  if (bots.failKey === key && bots.fails >= 3) return; // 같은 상황에서 계속 실패하면 멈춰요 (사람 차례·시간 초과로 넘어가요)
  bots.timer = setTimeout(() => {
    bots.timer = 0; bots.busy = true;
    const code = room.code;
    let played = null;
    // 생각은 한 번만: 지금 판으로 수를 정해 두고, 저장할 때 판이 그대로면 그 수를 써요
    const base = bots.room && bots.room.code === code ? bots.room : room;
    let pre = null, preSig = '';
    try { pre = ai.think(base.game, who, base.players); preSig = JSON.stringify(base.game); } catch (e) { console.warn('AI 오류', e); }
    backend.mutateRoom(code, (r) => {
      if (!r || r.status !== 'playing' || r.hostId !== user.uid || !r.players[who]) throw new Error('__noop');
      const mv = pre && JSON.stringify(r.game) === preSig ? pre : AI[r.gameId]?.think(r.game, who, r.players);
      if (!mv) throw new Error('__noop');
      played = { gameId: r.gameId, mv };
      return R.applyMove(r, getGame(r.gameId), who, mv);
    }).then(() => { bots.fails = 0; bots.failKey = ''; if (played && !NO_TAP_GAMES.has(played.gameId) && played.gameId !== 'splendor' && !(played.gameId === 'seedpoker' && played.mv.type === 'bet')) sfxForMove(played.gameId, played.mv); }) // AI가 낸 카드·베팅도 소리 (스플렌더는 보석이 날아갈 때 소리가 나요)
      .catch((e) => { if (e.message === '__noop') return; console.warn('AI 동작 실패', e.message); bots.fails = bots.failKey === key ? bots.fails + 1 : 1; bots.failKey = key; })
      .finally(() => { bots.busy = false; if (bots.room && bots.room.code === code) driveBots(bots.room); });
  }, thinkDelay(room.gameId));
}

function recordIfFinished(room) {
  if (room.status !== 'finished' || !room.result || room.result.aborted || !room.matchId) return;
  if (getGame(room.gameId)?.solo) return; // 혼자 하는 게임은 전적·인장 없음 (랭킹만)
  if (room.result.practice || R.hasBots(room)) return; // AI와 한 판은 연습 판 (기록 없음)
  const key = `${room.code}:${room.matchId}`;
  if (recordedMatches.has(key)) return;
  recordedMatches.add(key);
  const mine = (room.result.ranking || []).find((r) => r.uid === user.uid);
  const place = mine?.place || ((room.result.winners || []).includes(user.uid) ? 1 : 0);
  const garnets = room.result.rewards?.[user.uid] || 0;
  backend.recordResult(user.uid, key, room.gameId, { place, garnets }).catch((e) => {
    console.warn('전적 저장 실패', e);
    const n = (recordRetries.get(key) || 0) + 1;
    recordRetries.set(key, n);
    if ((!e.status || e.status >= 500) && !e.code && n < 4) setTimeout(() => recordedMatches.delete(key), 5000 * n); // 네트워크·서버 문제면 잠시 뒤 다시 (최대 3번)
  });
}

// ───────── 게임 중 전체 화면 ─────────
// 게임이 시작되면 앱 머리말 · 방 정보를 숨기고 게임이 화면을 꽉 채워요.
// 나가기 · 방 코드 · 다시하기는 왼쪽 위 작은 막대(ghud)로, 소리 · 음성채팅은 오른쪽 위로 옮겨요.
let fsByUs = false;
function setGameFull(on) {
  document.documentElement.classList.toggle('gfull', !!on);
  if (!on) { document.querySelector('.gmenu')?.remove(); document.documentElement.classList.remove('ax-modal'); }
}
function exitOurFull() {
  try { screen.orientation?.unlock?.(); } catch { /* 지원 안 함 */ }
  if (fsByUs && document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  fsByUs = false;
}
const isPhone = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
// 원하는 화면 방향: 앱 전체는 가로, 세로로 만든 게임(game.portrait)을 하는 동안만 세로
let wantOrient = 'landscape';
function lockLandscape() { if (isPhone()) screen.orientation?.lock?.(wantOrient).catch(() => {}); }
function setWantOrient(o) { if (o === wantOrient) return; wantOrient = o; lockLandscape(); }
function enterBrowserFull() { // 브라우저 주소창까지 숨기기 (안 되는 기기는 그냥 넘어가요) + 휴대폰은 가로로
  if (!document.fullscreenEnabled) return;
  if (document.fullscreenElement) { lockLandscape(); return; }
  document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => { fsByUs = true; lockLandscape(); }).catch(() => {});
}
function toggleBrowserFull() {
  if (document.fullscreenElement) { fsManualOff = true; document.exitFullscreen?.().catch(() => {}); fsByUs = false; } else { fsManualOff = false; enterBrowserFull(); }
}
// ───────── 휴대폰: 게임이 시작되면 자동으로 가로 + 전체 화면 ─────────
// 브라우저는 사용자가 화면을 누를 때만 전체 화면을 허락해요 → 게임 중 첫 터치에 전환해요.
// 아이폰(사파리)은 화면 돌리기를 막아 두어서, 세로일 때 "가로로 돌려주세요" 안내를 띄워요.
let phonePlay = false, fsManualOff = false, rotSkip = false;
function setPhonePlay(on, portrait = false) {
  setWantOrient(on && portrait ? 'portrait' : 'landscape');
  if (on === phonePlay) return;
  phonePlay = on;
  if (on) lockLandscape(); // 홈 화면 앱으로 실행 중이면 전체 화면 요청 없이도 바로 가로로 돌아가요
  if (!on) {
    rotSkip = false; document.querySelector('.rot-hint')?.remove();
    if (!isPhone()) { fsManualOff = false; exitOurFull(); }
  }
  rotHint();
}
// 휴대폰은 앱 전체를 가로 + 전체 화면으로: 화면을 누를 때마다 (사용자가 직접 끄지 않았다면) 다시 맞춰요
const autoFull = () => { if (isPhone() && !fsManualOff && !document.querySelector('.gmenu') && (!document.fullscreenElement || !screen.orientation?.type?.startsWith(wantOrient))) enterBrowserFull(); };
// 홈 화면 앱으로 실행하면 누르기 전에도 바로 가로로
setTimeout(() => { if (isPhone() && isInstalled()) lockLandscape(); }, 0);
document.addEventListener('click', autoFull, true);
document.addEventListener('touchend', autoFull, true);
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && fsByUs) { fsByUs = false; fsManualOff = true; } });
function rotHint() {
  const need = phonePlay && isPhone() && !rotSkip && wantOrient === 'landscape' && (!document.fullscreenEnabled || fsManualOff) && matchMedia('(orientation: portrait)').matches;
  let $h = document.querySelector('.rot-hint');
  if (!need) { $h?.remove(); return; }
  if ($h) return;
  $h = document.createElement('div'); $h.className = 'rot-hint';
  $h.innerHTML = `<div class="rot-box"><div class="rot-ph">📱</div><b>휴대폰을 가로로 돌려주세요</b><p>가로 화면에서 게임이 더 크게 보여요.<br><small>화면 회전 잠금이 켜져 있다면 꺼 주세요.</small></p>
    ${document.fullscreenEnabled ? '<button class="btn primary block" data-rot-fs>⛶ 가로 전체 화면으로</button>' : ''}<button class="btn block" data-rot-skip>세로로 할게요</button></div>`;
  $h.querySelector('[data-rot-skip]').onclick = () => { rotSkip = true; $h.remove(); };
  $h.querySelector('[data-rot-fs]')?.addEventListener('click', () => { fsManualOff = false; enterBrowserFull(); });
  document.body.appendChild($h);
}
matchMedia('(orientation: portrait)').addEventListener?.('change', rotHint);
document.addEventListener('fullscreenchange', rotHint);
document.addEventListener('fullscreenchange', () => { const b = document.querySelector('[data-gfs]'); if (b) b.textContent = document.fullscreenElement ? '🗗' : '⛶'; });
function gameMenu(askLeave) {
  document.querySelector('.gmenu')?.remove();
  const $m = document.createElement('div'); $m.className = 'gmenu';
  const close = () => $m.remove();
  const menu = () => {
    $m.innerHTML = `<div class="gm-box"><div class="gm-t">⏸ 메뉴</div><div class="gm-btns">
      <button class="btn primary block" data-x>계속하기</button>
      ${document.fullscreenEnabled ? `<button class="btn block" data-fs>${document.fullscreenElement ? '🗗 전체 화면 끄기' : '⛶ 전체 화면으로'}</button>` : ''}
      <button class="btn block gm-out" data-out>⏏ 나가기</button></div><small>Esc를 다시 누르면 닫혀요</small></div>`;
    $m.querySelector('[data-x]').onclick = close;
    $m.querySelector('[data-fs]')?.addEventListener('click', () => { toggleBrowserFull(); close(); });
    $m.querySelector('[data-out]').onclick = ask;
  };
  const ask = () => {
    $m.innerHTML = `<div class="gm-box"><div class="gm-t">나가시겠습니까?</div><p class="gm-warn">⚠️ 게임이 끝나고 모두 <b>대기실(게임방)</b>로 돌아가요. 이 판의 <b>보상(인장)은 없어요.</b></p>
      <div class="gm-btns row"><button class="btn block" data-x>취소</button><button class="btn block gm-out" data-yes>나가기</button></div></div>`;
    $m.querySelector('[data-x]').onclick = close;
    $m.querySelector('[data-yes]').onclick = () => { close(); window.__leaveConfirmed = true; document.querySelector('[data-leave]')?.click(); };
  };
  $m.onclick = (e) => { if (e.target === $m) close(); };
  if (askLeave) ask(); else menu();
  document.body.appendChild($m);
}
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !document.documentElement.classList.contains('gfull')) return;
  const $m = document.querySelector('.gmenu');
  if ($m) { $m.remove(); return; }
  if (document.querySelector('.intro-ov, .end-ov, .rv-ov, .og-alert, .sk-modal, .dr-pop, .ms-pop, .am-kick')) return; // 다른 창이 떠 있으면 그 창이 먼저
  e.preventDefault(); gameMenu(false);
});

// 대기실: 원탁 둘레에 참가자 자리 (빈 자리 · 초대 자리 포함), 탁자 가운데에 게임 그림
function roundTable(room, game, players, isHost, emptySeats) {
  const seats = players.map((p) => ({ p }));
  const aiOk = isHost && hasAI(game.id) && room.status === 'waiting';
  for (let i = 0; i < emptySeats; i++) seats.push(aiOk ? { bot: true } : { empty: true });
  if (players.length >= game.minPlayers && players.length < game.maxPlayers) { seats.push({ add: true }); if (aiOk) seats.push({ bot: true }); }
  const n = seats.length;
  return `<section class="wtable" aria-label="참가자 ${players.length}/${game.maxPlayers}">
    <div class="wt-board">${THUMBS.has(game.id) ? `<div class="wt-art thumb"><img src="/img/thumb/${game.id}.webp" alt=""></div>` : `<div class="wt-art">${game.art}</div>`}<div class="wt-name"><i></i>${esc(game.name)}<i></i></div>
      <div class="wt-count">${players.length} / ${game.maxPlayers}명</div></div>
    ${seats.map((s, i) => {
      const a = (-90 + (i * 360) / n) * Math.PI / 180;
      const pos = `left:${(50 + 44 * Math.cos(a)).toFixed(1)}%;top:${(50 + 41 * Math.sin(a)).toFixed(1)}%`;
      if (s.empty) return `<div class="seat wseat empty" style="${pos}"><span class="seat-av"><span class="avatar">?</span></span><span class="seat-name">빈 자리</span></div>`;
      if (s.bot) return `<div class="seat wseat add addbot" data-addbot role="button" tabindex="0" style="${pos}" title="AI 플레이어 넣기"><span class="seat-av"><span class="avatar">🤖</span></span><span class="seat-name">AI 추가</span></div>`;
      if (s.add) return `<div class="seat wseat add" data-invite-seat role="button" tabindex="0" style="${pos}"><span class="seat-av"><span class="avatar">+</span></span><span class="seat-name">초대하기</span></div>`;
      const p = s.p, host = p.uid === room.hostId;
      const bot = R.isBot(p.uid);
      const tag = host ? '방장' : bot ? 'AI' : (p.ready ? 'READY' : '대기');
      return `<div class="seat wseat ${bot ? 'bot' : ''} ${p.uid === user.uid ? 'is-me' : ''} ${host ? 'host' : ''} ${!host && p.ready ? 'ready' : ''} ${profile?.friends?.[p.uid] ? 'friend' : ''}" data-uid="${esc(p.uid)}" style="${pos}" title="${esc(p.name)}">
        ${ttlBadge(p.title)}<span class="seat-av">${avatarF(p, 'lg')}${host ? '<span class="crown">👑</span>' : ''}</span>
        <span class="seat-name">${profile?.friends?.[p.uid] ? '<i class="fr-mark">♥</i>' : ''}${esc(p.name)}</span>
        <span class="seat-tag">${tag}</span>
        ${isHost && p.uid !== user.uid ? `<button class="seat-kick" ${bot ? 'data-unbot' : 'data-kick'}="${esc(p.uid)}" title="${esc(p.name)} ${bot ? '빼기' : '님 내보내기'}" aria-label="${esc(p.name)} 빼기">✕</button>` : ''}
      </div>`;
    }).join('')}
  </section>`;
}

// ───────── 대기실 아래: 이 게임의 명예의 전당 (1~3위, 금·은·동) ─────────
// 많이 이긴 순서 (혼자 하는 게임은 최고 점수 순서). 1분 동안은 다시 불러오지 않아요.
const fameCache = {};
function fameHtml(game) {
  const c = fameCache[game.id];
  if (!c || (Date.now() - c.at > 60000 && !c.loading)) loadFame(game);
  const list = c?.list;
  const MEDAL = [{ k: 'gold', n: '1' }, { k: 'silver', n: '2' }, { k: 'bronze', n: '3' }];
  const slot = (i) => {
    const r = list?.[i], m = MEDAL[i];
    return `<div class="wf-slot ${m.k} ${r ? '' : 'none'}">
      ${r ? `<span class="wf-av">${avatarF(r, 'lg')}</span>${ttlBadge(r.title)}<span class="wf-name">${esc(r.name)}</span><span class="wf-val">${esc(r.val)}</span>`
        : `<span class="wf-av"><span class="avatar lg wf-empty">?</span></span><span class="wf-name">${list ? '도전자 대기 중' : '불러오는 중…'}</span>`}
    </div>`;
  };
  return `<section class="wfame" data-fame="${esc(game.id)}" aria-label="${esc(game.name)} 명예의 전당">
    <h3 class="wf-h"><span class="wf-laurel">❦</span>명예의 전당<span class="wf-laurel r">❦</span></h3>
    <div class="wf-stage">${slot(1)}${slot(0)}${slot(2)}</div>
  </section>`;
}
async function loadFame(game) {
  const c = (fameCache[game.id] ||= { at: 0, list: null });
  c.loading = true;
  try {
    const raw = game.solo ? await backend.topScores(game.id, 3) : await backend.topWins?.(game.id, 3);
    c.list = (raw || []).slice(0, 3).map((r) => ({ ...r, ...equipOf(r), wear: wearOf(r), val: game.solo ? `${Number(r.score).toLocaleString()}점` : `${r.wins}승` }));
  } catch (e) { console.warn('명예의 전당을 불러오지 못했어요', e); c.list = c.list || []; }
  c.at = Date.now(); c.loading = false;
  const $f = document.querySelector(`[data-fame="${game.id}"]`);
  if ($f) $f.outerHTML = fameHtml(game);
}

// 게임 화면 위쪽 버튼 아이콘 (이모지 🗗는 휴대폰에서 네모로 깨져 보여서 직접 그려요)
const GFS_IN = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
const GFS_OUT = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
document.addEventListener('fullscreenchange', () => {
  const $b = document.querySelector('[data-gfs]'); if (!$b) return;
  const fs = !!document.fullscreenElement, portraitGame = wantOrient === 'portrait';
  const lab = isPhone() && !portraitGame ? (fs ? '세로모드' : '가로모드') : (fs ? '창 모드' : '전체화면');
  $b.innerHTML = `${fs ? GFS_OUT : GFS_IN}<small>${lab}</small>`; $b.title = lab;
});
function drawRoom($main, room, game) {
  const players = R.sortedPlayers(room);
  const isHost = room.hostId === user.uid;
  const mine = room.players[user.uid];
  const check = R.canStart(room, game);
  const act = (fn, silent) => backend.mutateRoom(room.code, fn).catch((e) => { if (silent) return; if (room.status === 'playing') showAlert(e.message); else toast(e.message); });

  const emptySeats = Math.max(0, game.minPlayers - players.length);
  const playing = room.status === 'playing';
  const gameChat = playing && !game.ownChat; // 초성퀴즈·타이핑퀴즈는 게임 안 채팅을 그대로 써요

  let controls = '';
  if (room.status === 'waiting') {
    controls = isHost
      ? `<div class="controls"><button class="btn primary block big" data-start ${check.ok ? '' : 'disabled'}>게임 시작</button>
         <p class="hint">${check.ok ? '모두 준비됐어요!' : esc(check.reason)}</p></div>`
      : `<div class="controls"><button class="btn ${mine.ready ? 'ghost' : 'primary'} block big" data-ready>${mine.ready ? '준비 취소' : '준비'}</button>
         <p class="hint">${mine.ready ? '방장이 시작하길 기다리는 중…' : '준비를 누르면 방장이 시작할 수 있어요'}</p></div>`;
  }

  let resultBanner = '';
  if (room.status === 'finished') {
    const r = room.result || {};
    const mineRank = (r.ranking || []).find((x) => x.uid === user.uid);
    const reward = r.rewards?.[user.uid] || 0;
    const tag = r.aborted ? ''
      : r.draw && mineRank ? '<span class="res-tag draw">DRAW</span>'
      : mineRank && game.coopGame ? `<span class="res-tag ${reward > 0 ? 'win' : reward < 0 ? 'lose' : 'draw'}">${reward > 0 ? 'CLEAR' : reward < 0 ? 'FAIL' : 'DRAW'}</span>${reward ? `<span class="res-garnet ${reward < 0 ? 'minus' : ''}">${GARNET}${reward > 0 ? '+' : '−'}${Math.abs(reward)}</span>` : ''}`
      : mineRank ? `<span class="res-tag ${mineRank.place === 1 ? 'win' : 'lose'}">${game.deathmatch || game.teamGame ? (mineRank.place === 1 ? 'WIN' : 'LOSE') : `${Number(mineRank.place) || 0}등`}</span>${reward ? `<span class="res-garnet ${reward < 0 ? 'minus' : ''}">${GARNET}${reward > 0 ? '+' : '−'}${Math.abs(reward)}</span>` : ''}`
      : r.draw ? '<span class="res-tag draw">DRAW</span>'
      : (r.winners || []).includes(user.uid) ? '<span class="res-tag win">WIN</span>' : '<span class="res-tag lose">LOSE</span>';
    resultBanner = `
      <div class="result">
        <div class="result-msg">${tag}${esc(r.message || '게임 종료')}</div>
        <span class="row">${mine ? '<button class="btn primary" data-again>🔁 한 번 더 하기</button>' : ''}${isHost ? '<button class="btn" data-reset>대기실로</button>' : ''}</span>
      </div>`;
  }

  const stage = room.status === 'waiting'
    ? `<div class="waiting">
         <div class="waiting-art">${game.art}</div>
         <div class="ribbon static"><span><i>◆</i>${esc(game.name)}<i>◆</i></span></div>
         <p class="muted">${playerCount(game)} · ${esc(game.duration)}</p>
         ${themeHtml(game)}
         ${(game.options || []).map((o) => {
           const val = room.options?.[o.key] ?? o.default;
           return `<div class="game-opt"><span>${esc(o.label)}</span>${isHost
             ? `<select data-opt="${o.key}">${o.choices.map((c) => `<option value="${c}" ${c === val ? 'selected' : ''}>${c}</option>`).join('')}</select>`
             : `<b>${esc(val)}</b>`}</div>`;
         }).join('')}
         ${controls}
       </div>`
    : `${resultBanner}${isHost && room.status === 'playing' ? '<div class="stage-tools"><button class="btn sm ghost" data-restart title="같은 사람들로 처음부터 다시 시작 (모두 동의 필요)">🔄 다시하기</button></div>' : ''}<div class="game-area"></div>`;

  const full = playing && !game.ownFull;
  setGameFull(full);
  const waiting = room.status === 'waiting';
  document.documentElement.classList.toggle('wroom-on', waiting);
  // 게임 중: 그 게임 그림을 어둡게·흐리게 깔아 게임마다 어울리는 배경 (거래소의 홀 배경처럼)
  const gbg = !waiting && GAME_BG.has(game.id);
  document.documentElement.classList.toggle('gbg-on', gbg);
  if (gbg) document.documentElement.style.setProperty('--gbg', `url(/img/gamebg/${game.id}.webp)`);
  if (waiting) document.documentElement.style.setProperty('--wroom', `url(/img/hall/room-${getCategory(game.category) ? game.category : 'genius'}.webp)`);
  setPhonePlay(playing, !!game.portrait);
  $main.innerHTML = `${full ? `<div class="ghud">
      <button class="ghud-b exit" data-gexit title="나가기 (Esc)">⏏<span> 나가기</span></button>
      <span class="ghud-t">${game.emoji} <b>${esc(game.name)}</b> <i>${esc(room.code)}</i></span>
      ${document.fullscreenEnabled ? (() => { const fs = !!document.fullscreenElement; const lab = isPhone() && !game.portrait ? (fs ? '세로모드' : '가로모드') : (fs ? '창 모드' : '전체화면'); return `<button class="ghud-b ghud-lb" data-gfs title="${lab}">${fs ? GFS_OUT : GFS_IN}<small>${lab}</small></button>`; })() : ''}
      ${gameChat ? '<button class="ghud-b ghud-lb" data-gchatbtn title="채팅 (말풍선으로 떠요)">💬<small>채팅</small></button>' : ''}
      ${isHost ? '<button class="ghud-b ghud-lb" data-grestart title="같은 사람들로 처음부터 다시 시작 (모두 동의 필요)">🔄<small>다시하기</small></button>' : ''}
    </div>` : ''}
    <div class="room-head">
      <div class="room-head-l">

        <div>
        <div class="eyebrow">${game.deathmatch ? '<span class="dm-chip">⚔ DEATH MATCH</span> ' : ''}${game.teamGame ? '<span class="tg-chip">👥 팀게임</span> ' : ''}${game.coopGame ? '<span class="tg-chip coop">🤝 협동게임</span> ' : ''}${game.emoji} ${esc(game.name)} · ${room.status === 'waiting' ? '대기 중' : room.status === 'playing' ? '게임 중' : '게임 종료'}</div>
        <h2 class="room-code">방 코드 <span class="code">${esc(room.code)}</span></h2>
        </div>
      </div>
      <div class="row">
        ${room.status === 'finished' && mine ? '<button class="btn" data-again title="같은 사람들로 한 판 더">🔁 한 번 더 하기</button>' : ''}
        <button class="btn ghost" data-rsheet="profile" title="내 정보 · 전적" aria-label="내 정보">📜<span class="rs-t"> 내 정보</span></button>
        <button class="btn ghost" data-rsheet="friends" title="친구 목록" aria-label="친구">👥<span class="rs-t"> 친구</span></button>
        <button class="btn primary" data-invite>친구 초대</button>
        <button class="btn ghost" data-leave>나가기</button>
      </div>
    </div>
    <div class="room-body">
      ${waiting ? `<div class="wleft">${roundTable(room, game, players, isHost, emptySeats)}${fameHtml(game)}</div>` : ''}
      <section class="players panel ${gameChat ? 'ingame' : ''}" ${waiting ? 'hidden' : ''}>
        <h3>${gameChat ? '플레이어' : '참가자'} <span class="muted">${players.length}/${game.maxPlayers}</span></h3>
        <ul class="seats">
          ${players.map((p) => {
            const host = p.uid === room.hostId;
            const bot = R.isBot(p.uid);
            const tag = host ? '방장' : bot ? 'AI' : room.status === 'waiting' ? (p.ready ? 'READY' : '대기') : '';
            return `<li class="seat ${p.uid === user.uid ? 'is-me' : ''} ${host ? 'host' : ''} ${!host && room.status === 'waiting' && p.ready ? 'ready' : ''} ${profile?.friends?.[p.uid] ? 'friend' : ''}" title="${esc(p.name)}${p.uid === user.uid ? '' : ' · 우클릭(길게 누르기)으로 친구 요청'}" ${bot ? '' : `data-person="${esc(p.uid)}"`} data-pname="${esc(p.name)}" data-pphoto="${esc(p.photo || '')}">
              ${gameChat ? `<span class="seat-bubble" data-bub="${esc(p.uid)}"></span>` : ''}
              <span class="seat-av">${avatarF(p, gameChat ? 'lg' : '')}${host ? '<span class="crown">👑</span>' : ''}</span>
              <span class="seat-name">${ttlBadge(p.title)}${profile?.friends?.[p.uid] ? '<i class="fr-mark">♥</i>' : ''}${esc(p.name)}</span>
              ${tag ? `<span class="seat-tag">${tag}</span>` : ''}
              ${isHost && room.status !== 'playing' && p.uid !== user.uid ? `<button class="seat-kick" ${bot ? 'data-unbot' : 'data-kick'}="${esc(p.uid)}" title="${esc(p.name)}님 내보내기" aria-label="${esc(p.name)}님 내보내기">✕</button>` : ''}
            </li>`;
          }).join('')}
          ${'<li class="seat empty"><span class="seat-av"><span class="avatar">?</span></span><span class="seat-name">빈 자리</span></li>'.repeat(emptySeats)}
          ${room.status === 'waiting' && players.length >= game.minPlayers && players.length < game.maxPlayers
            ? '<li class="seat add" data-invite-seat role="button" tabindex="0"><span class="seat-av"><span class="avatar">+</span></span><span class="seat-name">초대하기</span></li>' : ''}
        </ul>
        ${gameChat && mine ? '<form class="gchat"><input maxlength="60" placeholder="💬 채팅" title="채팅 입력 (말풍선으로 떠요)" autocomplete="off"><button class="btn sm primary">💬</button></form>' : ''}
      </section>
      ${playing ? '' : '<section class="panel rchat" id="rchat"></section>'}
      <section class="stage panel">${stage}</section>
    </div>`;

  drawRoomChat(room, true);
  if (gameChat) bindGameChat($main, room);
  if (full) {
    $main.querySelector('[data-gexit]').onclick = () => gameMenu(true);
    $main.querySelector('[data-gfs]')?.addEventListener('click', () => toggleBrowserFull());
    $main.querySelector('[data-grestart]')?.addEventListener('click', () => $main.querySelector('[data-restart]')?.click());
    $main.querySelector('[data-gchatbtn]')?.addEventListener('click', () => openChatBar(room));
  }
  $main.querySelector('[data-invite]').onclick = () => invite(room, game);
  $main.querySelectorAll('[data-rsheet]').forEach((b) => { b.onclick = () => openSheet(b.dataset.rsheet); });
  const $seatInvite = $main.querySelector('[data-invite-seat]');
  if ($seatInvite) $seatInvite.onclick = () => invite(room, game);
  $main.querySelector('[data-leave]').onclick = () => {
    const ok = window.__leaveConfirmed; window.__leaveConfirmed = false; // 게임 화면에서 이미 물어봤으면 다시 묻지 않아요
    if (room.status === 'playing' && !ok) { askConfirm('게임 중에 나가면 게임이 끝나고 모두 대기실(게임방)로 돌아가요. 나갈까요?', { ok: '나가기' }).then((y) => { if (y) { window.__leaveConfirmed = true; $main.querySelector('[data-leave]')?.click(); } }); return; }
    // 게임 도중 나가기 = 게임을 끝내고 이 방의 대기실로 (방에서 나가지는 않아요)
    if (room.status === 'playing') { const uid = user.uid; backend.mutateRoom(room.code, (r) => R.quitToRoom(r, uid)).then(() => backend.mutateRoom(room.code, (r) => R.backToRoom(r, uid))).catch((e) => { if (e.message !== '__noop') toast(e.message); }); return; }
    const uid = user.uid;
    cleanup?.(); // 방 감시를 먼저 끊어야 나가자마자 자동 재입장되지 않아요
    cleanup = null;
    nav('#/'); // 대기실에서 나가면 메인 화면으로
    backend.mutateRoom(room.code, (r) => R.leave(r, uid)).catch(() => {});
  };
  $main.querySelector('[data-ready]')?.addEventListener('click', () => act((r) => R.setReady(r, user.uid, !mine.ready)));
  $main.querySelectorAll('[data-kick]').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation();
    const p = room.players[b.dataset.kick];
    if (p) askConfirm(`${p.name}님을 방에서 내보낼까요? (이 방에는 다시 들어올 수 없어요)`, { ok: '내보내기' }).then((y) => y && act((r) => R.kick(r, user.uid, b.dataset.kick)));
  }));
  // AI 넣기·빼기: 실제 서버에서는 /api/game이 대신 해요 (보안 규칙상 방장도 남의 자리를 만들 수 없어서)
  const botOp = (move, local) => (backend.mode === 'mock' ? backend.mutateRoom(room.code, local) : backend.callApi('/api/game', { code: room.code, move }))
    .catch((e) => { if (e.message !== '__noop') toast(e.message); });
  $main.querySelectorAll('[data-unbot]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); botOp({ type: 'removeBot', uid: b.dataset.unbot }, (r) => R.removeBot(r, user.uid, b.dataset.unbot)); }));
  $main.querySelectorAll('[data-addbot]').forEach((b) => b.addEventListener('click', () => { if (b.dataset.busy) return; b.dataset.busy = '1'; botOp({ type: 'addBot' }, (r) => R.addBot(r, user.uid, game)); }));
  $main.querySelector('[data-start]')?.addEventListener('click', () => act((r) => R.beginIntro(r, game, user.uid)));
  $main.querySelector('[data-reset]')?.addEventListener('click', () => act((r) => R.reset(r, user.uid)));
  $main.querySelector('[data-restart]')?.addEventListener('click', () => {
    if (R.humans(room).length <= 1) { // 혼자면(AI만 있으면) 바로
      askConfirm('처음부터 다시 시작할까요?', { ok: '다시 시작' }).then((y) => y && doRestart(room.code));
      return;
    }
    askConfirm('다른 사람들에게 다시하기 동의를 요청할까요?\n모두 동의하면 같은 사람들로 처음부터 다시 시작해요.', { ok: '요청하기' }).then((y) => y && act((r) => R.requestRestart(r, user.uid)));
  });
  $main.querySelectorAll('[data-again]').forEach((b) => b.addEventListener('click', () => requestAgain(room)));
  $main.querySelectorAll('[data-opt]').forEach((sel) => {
    sel.onchange = () => act((r) => R.setOption(r, user.uid, game, sel.dataset.opt, Number.isNaN(Number(sel.value)) ? sel.value : Number(sel.value)));
  });

  const $area = $main.querySelector('.game-area');
  latestGameId = game.id;
  primeSounds(room.code);
  if ($area && room.game) {
    game.render($area, {
      state: room.game,
      me: user.uid,
      players: room.players,
      finished: room.status === 'finished',
      room,
      chat: (text) => sendRoomChat(room, text),
      secret: roomSecret && roomSecret.match === room.matchId && roomSecret.nonce && roomSecret.nonce === room.game?.nonce ? roomSecret : null,
      sendMove: ((send) => (move, opts) => { if (!opts?.silent && move && !QUIET_MOVES.test(move.type || '') && !NO_TAP_GAMES.has(game.id)) sfxForMove(game.id, move); return send(move && typeof move.text === 'string' && /chat|say/.test(move.type || '') ? { ...move, text: censor(move.text) } : move, opts); })(game.serverMoves
        ? (move, opts) => backend.serverMove(room.code, move).catch((e) => { if (e.message === '__noop') return; opts?.onError?.(e); if (opts?.silent) return; showAlert(e.message); })
        : (move, opts) => act((r) => R.applyMove(r, game, user.uid, move), opts?.silent)),
    });
  }
}

// 고를 때 '톡' 소리: 게임 화면 안의 버튼·카드·토큰을 누르면 (실시간 조작 게임은 빼요)
let latestGameId = '';
const NO_TAP_GAMES = new Set(['merge', 'kkumtle', 'assassin', 'typing', 'stock']); // stock(알쏭달쏭 거래소)은 자기 딸깍 소리를 내요
const QUIET_MOVES = /^(tick|deal|chat|say|ping|pos|move_pos|heartbeat|next)$/;
document.addEventListener('pointerdown', (e) => {
  const $a = e.target.closest?.('.game-area');
  if (!$a || !latestGameId || NO_TAP_GAMES.has(latestGameId)) return;
  const t = e.target.closest('button, [data-card], [data-cid], [data-bk], [role="button"], .om-c, [data-i], label, select');
  if (t && !t.disabled) sfxTap();
}, true);
function invite(room, game) {
  openInviteModal(room, game);
}

async function shareInviteLink(room, game) {
  const url = `${location.origin}${location.pathname}${location.search}#/room/${room.code}`;
  const text = `${me().name}님이 [${game.name}] 게임에 초대했어요! O게임에 참여하시겠습니까? 방 코드: ${room.code}`;
  // 혼자 테스트 모드: 새 탭 주소창에 바로 붙여 넣을 수 있게 주소만 복사
  if (backend.mode === 'mock') {
    try {
      await navigator.clipboard.writeText(url);
      toast('테스트용 링크를 복사했어요. 새 탭 주소창에 붙여 넣으세요!');
    } catch {
      toast(url);
    }
    return;
  }
  if (navigator.share) {
    try { await navigator.share({ title: APP_NAME, text, url }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    toast('초대 링크를 복사했어요. 친구에게 붙여넣어 보내세요!');
  } catch {
    toast(url);
  }
}

// ── 새 버전 알림: 배포 전에 열어 둔 탭은 옛날 코드로 돌아가요 (새 게임 화면이 안 나오는 원인) ──
// 2분마다·화면으로 돌아올 때 서버의 버전을 확인해서 다르면 위쪽에 "새로고침" 띠를 띄워요.
async function checkVersion() {
  try {
    const r = await fetch(`/js/config.js?vc=${Date.now()}`, { cache: 'no-store' });
    const v = (await r.text()).match(/APP_VERSION\s*=\s*'([^']+)'/)?.[1];
    if (!v || v === APP_VERSION || document.querySelector('.ver-bar')) return;
    const $b = document.createElement('div');
    $b.className = 'ver-bar';
    $b.innerHTML = `<span>🔄 새 버전(${v})이 나왔어요. 새로고침해야 게임이 제대로 보여요</span><button class="btn sm primary">새로고침</button>`;
    $b.querySelector('button').onclick = () => location.reload();
    document.body.appendChild($b);
  } catch {}
}
setTimeout(checkVersion, 15000);
setInterval(checkVersion, 120000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVersion(); });
