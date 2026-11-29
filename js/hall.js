// 메인화면: 생존 게임장 홀
// 배경(어두운 홀) + 흐릿한 초대자 + 게임장 문 4개 + 바닥을 오가는 참가자들.
// 내 캐릭터는 가운데서 "…" 고민하다가, 문을 고르면 그 문으로 걸어가고 문이 열려요.

export const WALKERS = [
  { id: 1, name: '붉은 넥타이' }, { id: 2, name: '붉은 구두' }, { id: 3, name: '흰 장갑' }, { id: 4, name: '노란 끈' },
  { id: 5, name: '청록 리본' }, { id: 6, name: '금빛 지팡이' }, { id: 7, name: '보라 헤드폰' }, { id: 8, name: '흰 리본 모자' },
];
export const walkerImg = (id, k = 's') => `/img/hall/ch/c${id}${k}.webp`;
export const DOOR_ORDER = ['genius', 'board', 'variety', 'mini'];
const DOOR_AR = { genius: 254 / 420, board: 262 / 420, variety: 268 / 420, mini: 418 / 420 };


// 문 여는 소리 (짧은 저음 울림 + 바람 소리) — 음원 파일 없이 만들어요
let actx = null;
function doorSound() {
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const t = actx.currentTime, sr = actx.sampleRate;
    const out = actx.createGain(); out.gain.value = 0.9; out.connect(actx.destination);
    // 넓은 홀 울림
    [[0.07, 0.3], [0.15, 0.18], [0.26, 0.1]].forEach(([d, g]) => { const dl = actx.createDelay(1); dl.delayTime.value = d; const gg = actx.createGain(); gg.gain.value = g; out.connect(dl); dl.connect(gg); gg.connect(actx.destination); });
    const noise = (len) => { const L = Math.floor(sr * len), b = actx.createBuffer(1, L, sr), d = b.getChannelData(0); for (let i = 0; i < L; i++) d[i] = Math.random() * 2 - 1; const n = actx.createBufferSource(); n.buffer = b; return n; };
    // ① 철컥 — 빗장이 풀리는 소리 (짧은 딸깍 + 묵직한 쿵)
    const k = noise(0.06), kh = actx.createBiquadFilter(); kh.type = 'bandpass'; kh.frequency.value = 2200; kh.Q.value = 3;
    const kg = actx.createGain(); kg.gain.setValueAtTime(0.9, t); kg.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    k.connect(kh); kh.connect(kg); kg.connect(out); k.start(t);
    const th = actx.createOscillator(), tg = actx.createGain(); th.type = 'sine'; th.frequency.setValueAtTime(95, t + 0.03); th.frequency.exponentialRampToValueAtTime(45, t + 0.3);
    tg.gain.setValueAtTime(0.0001, t + 0.03); tg.gain.exponentialRampToValueAtTime(0.7, t + 0.05); tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    th.connect(tg); tg.connect(out); th.start(t + 0.03); th.stop(t + 0.45);
    // ② 끼이익 — 오래된 경첩이 돌아가는 소리 (떨리는 음 + 좁은 공명)
    const c0 = t + 0.35, cr = actx.createOscillator(); cr.type = 'sawtooth';
    cr.frequency.setValueAtTime(140, c0); cr.frequency.linearRampToValueAtTime(230, c0 + 0.5); cr.frequency.linearRampToValueAtTime(170, c0 + 1.2);
    const lfo = actx.createOscillator(), lg = actx.createGain(); lfo.frequency.value = 23; lg.gain.value = 14; lfo.connect(lg); lg.connect(cr.frequency);
    const bp1 = actx.createBiquadFilter(); bp1.type = 'bandpass'; bp1.frequency.value = 1100; bp1.Q.value = 9;
    const bp2 = actx.createBiquadFilter(); bp2.type = 'bandpass'; bp2.frequency.value = 2300; bp2.Q.value = 7;
    const cg = actx.createGain(); cg.gain.setValueAtTime(0.0001, c0); cg.gain.exponentialRampToValueAtTime(0.32, c0 + 0.15); cg.gain.setValueAtTime(0.28, c0 + 0.9); cg.gain.exponentialRampToValueAtTime(0.0001, c0 + 1.3);
    cr.connect(bp1); cr.connect(bp2); bp1.connect(cg); bp2.connect(cg); cg.connect(out);
    cr.start(c0); lfo.start(c0); cr.stop(c0 + 1.35); lfo.stop(c0 + 1.35);
    // ③ 휘이잉 — 무거운 문이 열리며 밀려나는 바람
    const w = noise(1.6), wl = actx.createBiquadFilter(); wl.type = 'lowpass'; wl.frequency.setValueAtTime(200, c0); wl.frequency.exponentialRampToValueAtTime(1400, c0 + 1.2);
    const wg = actx.createGain(); wg.gain.setValueAtTime(0.0001, c0); wg.gain.exponentialRampToValueAtTime(0.35, c0 + 0.7); wg.gain.exponentialRampToValueAtTime(0.0001, c0 + 1.6);
    w.connect(wl); wl.connect(wg); wg.connect(out); w.start(c0); w.stop(c0 + 1.65);
  } catch { /* 소리 없이 */ }
}

// 걷는 그림에서 엉덩이 높이(hip)와 다리 가운데(cx) — 다리를 오므렸다 벌렸다 하는 기준점
const LEG = { 1: [0.55, 0.43], 2: [0.64, 0.613], 3: [0.75, 0.476], 4: [0.56, 0.5], 5: [0.51, 0.511], 6: [0.75, 0.488], 7: [0.54, 0.508], 8: [0.62, 0.541] };
// 배경 그림(1376×768)에서 안쪽 벽 바닥선과 안쪽 벽 가로 범위
const BG = { w: 1376, h: 768, floor: 530, x0: 370, x1: 1010, posY: 0.62 };
// 진짜 걷는 동작(영상에서 뽑은 연속 그림)이 있는 캐릭터 — 없으면 다리 벌리기로 대신해요
export const SPRITES = { 1: { n: 16, w: 152, h: 300 }, 2: { n: 16, w: 141, h: 300 }, 3: { n: 16, w: 134, h: 300 }, 4: { n: 16, w: 142, h: 300 }, 8: { n: 16, w: 146, h: 300 } };
const TALK = ['…', '흠', '?', '!', '저 문?', '글쎄…', '쉿', '정말?'];

// 또각또각 구두 소리 (뒤꿈치가 대리석에 닿는 소리) — 걸음마다 한 번
// 구두 발소리: 녹음한 발소리(7걸음)를 한 걸음씩 돌아가며 재생해요
let stepN = 0, stepBuf = null, stepLoading = false;
function loadSteps() {
  if (stepBuf || stepLoading) return; stepLoading = true;
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    fetch('/sfx/step.mp3').then((r) => r.arrayBuffer()).then((ab) => actx.decodeAudioData(ab)).then((b) => { stepBuf = b; }).catch(() => { stepLoading = false; });
  } catch { stepLoading = false; }
}
function heel(vol = 1) {
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    if (!stepBuf) { loadSteps(); return; }
    const k = stepN++ % 7;
    const src = actx.createBufferSource(); src.buffer = stepBuf;
    const g = actx.createGain(); g.gain.value = 0.9 * Math.max(0.12, vol);
    src.connect(g); g.connect(actx.destination);
    src.start(actx.currentTime, k * 0.5 + 0.02, 0.46);
  } catch { /* 소리 없이 */ }
}

// $root 안에 장면을 그려요. opts: { doors:[{id,name}], walker, myName, onDoor(id), onMe() }
export function mountHall($root, opts) {
  loadSteps();
  $root.insertAdjacentHTML('afterbegin', `
    <div class="hall-bg"></div>
    <img class="hall-host" src="/img/hall/host.webp" alt="" draggable="false">
    <div class="hall-fog"></div>
    <div class="hall-doors">${opts.doors.map((d) => `
      <button class="hdoor" data-door="${d.id}" aria-label="${d.name} 게임장으로">
        <span class="hdoor-img"><img class="closed" src="/img/hall/door-${d.id}.webp" alt="" draggable="false"><img class="open" src="/img/hall/door-${d.id}-open.webp" alt="" draggable="false"></span>
        <span class="hdoor-refl" aria-hidden="true"><img src="/img/hall/door-${d.id}.webp" alt="" draggable="false"></span>
      </button>`).join('')}
    </div>
    <div class="hall-haze"></div>
    <div class="hall-floor"></div>
    <div class="hall-plates">${opts.doors.map((d) => `<span class="hdoor-plate" data-plate="${d.id}" aria-hidden="true"><i></i><b>${d.name}</b><i></i></span>`).join('')}</div>
    <div class="hall-flash"></div>`);
  const $floor = $root.querySelector('.hall-floor');
  const $doors = [...$root.querySelectorAll('.hdoor')];
  const $plates = [...$root.querySelectorAll('.hdoor-plate')];
  $plates.forEach(($p) => $p.addEventListener('click', () => $root.querySelector(`.hdoor[data-door="${$p.dataset.plate}"]`).click()));
  let W = 0, H = 0, band = [0, 0], CH = 100, floorY = 0;
  const doorPos = {};

  // ── 배치: 문은 배경의 안쪽 벽 바닥선에 맞춰 멀리 세워요 ──
  function layout() {
    W = $root.clientWidth; H = $root.clientHeight;
    const sc = Math.max(W / BG.w, H / BG.h);
    const ox = (W - BG.w * sc) / 2, oy = (H - BG.h * sc) * BG.posY;
    floorY = oy + BG.floor * sc;
    const left = Math.max(W * 0.04, ox + BG.x0 * sc), right = Math.min(W * 0.96, ox + BG.x1 * sc);
    const gap = Math.max(10, (right - left) * 0.07);
    const sumAr = DOOR_ORDER.reduce((a, id) => a + DOOR_AR[id], 0);
    const dh = Math.min((right - left - gap * 3) / sumAr, H * 0.34) * 0.8;
    // 문 가운데끼리 간격을 똑같이 → 위 명판들도 같은 간격으로 놓여요
    const ws = DOOR_ORDER.map((id) => dh * DOOR_AR[id]);
    let pitch = 0;
    for (let i = 0; i < 3; i++) pitch = Math.max(pitch, (ws[i] + ws[i + 1]) / 2 + gap);
    const span = pitch * 3, c0 = W / 2 - span / 2;
    DOOR_ORDER.forEach((id, i) => { const cx = c0 + pitch * i; doorPos[id] = { x: cx - ws[i] / 2, y: floorY - dh, w: ws[i], h: dh }; });
    $root.style.setProperty('--plw', Math.max(64, pitch - 10) + 'px');
    $doors.forEach(($d) => {
      const p = doorPos[$d.dataset.door];
      Object.assign($d.style, { left: p.x + 'px', top: p.y + 'px', width: p.w + 'px', height: p.h + 'px' });
    });
    $plates.forEach(($p) => { const d = doorPos[$p.dataset.plate]; Object.assign($p.style, { left: d.x + d.w / 2 + 'px', top: d.y - 5 + 'px' }); });
    band = [floorY + H * 0.035, Math.min(H * 0.875, floorY + H * 0.2)];
    CH = Math.min(H * 0.25, W * 0.3);
    $root.style.setProperty('--ch', CH + 'px');
    $root.style.setProperty('--dh', dh + 'px');
    $root.style.setProperty('--floor', floorY + 'px');
  }
  layout();

  // ── 사람들 ──
  const people = [];
  const mk = (id, extra = '', cls = '') => {
    const el = document.createElement('div');
    el.className = 'hp ' + cls;
    const [hip, cx] = LEG[id];
    const org = `${cx * 100}% ${hip * 100}%`;
    el.innerHTML = `<div class="hb"><img class="st" src="${walkerImg(id)}" alt="" draggable="false">`
      + `<img class="wu" src="${walkerImg(id, 'w')}" alt="" draggable="false" style="transform-origin:${org};clip-path:inset(0 0 ${(1 - hip) * 100 - 1}% 0)">`
      + `<img class="wl" src="${walkerImg(id, 'w')}" alt="" draggable="false" style="transform-origin:${org};clip-path:inset(${hip * 100}% 0 0 0)">`
      + (SPRITES[id] ? `<span class="wsp" style="background-image:url(/img/hall/ch/c${id}walk.webp);aspect-ratio:${SPRITES[id].w}/${SPRITES[id].h};background-size:${SPRITES[id].n * 100}% 100%"></span>` : '')
      + `</div>${extra}`;
    if (SPRITES[id]) el.classList.add('has-sp');
    $floor.appendChild(el);
    return el;
  };
  const P = (o) => { o.ph = Math.random() * 6; o.dir ??= 1; people.push(o); return o; };
  const others = WALKERS.map((w) => w.id).filter((id) => id !== opts.walker).sort(() => Math.random() - 0.5);
  const at = (fx, fy) => ({ x: fx * W, y: band[0] + (band[1] - band[0]) * fy });
  const narrow = W < 560;
  const roles = narrow ? ['talk', 'talk', 'read', 'think', 'walk', 'walk'] : ['talk', 'talk', 'think', 'read', 'walk', 'walk', 'walk'];
  let talkN = 0;
  roles.forEach((role, i) => {
    const id = others[i]; if (!id) return;
    if (role === 'talk') {
      const k = talkN++;
      const o = P({ id, role, ...at((narrow ? 0.22 : 0.25) + k * (narrow ? 0.15 : 0.075), 0.35), el: mk(id, '', 'talk') });
      o.dir = k ? -1 : 1; o.el.classList.add(k ? 'face-l' : 'face-r');
    } else if (role === 'think') {
      P({ id, role, ...at(narrow ? 0.78 : 0.76, 0.25), el: mk(id, '', 'think') });
    } else if (role === 'read') {
      P({ id, role, ...at(narrow ? 0.64 : 0.65, 0.6), el: mk(id, '<span class="hp-card"></span>', 'read') });
    } else if (role === 'lean') {
      const side = Math.random() < 0.5 ? -1 : 1;
      P({ id, role, x: side < 0 ? W * 0.045 : W * 0.955, y: band[0] + 4, lean: side, el: mk(id, '', 'lean') });
    } else {
      P({ id, role: 'walk', ...at(0.18 + Math.random() * 0.64, Math.random()), walk: false, until: performance.now() + 500 + Math.random() * 3000, sp: 0.022 + Math.random() * 0.016, el: mk(id) });
    }
  });
  const meP = P({ id: opts.walker, me: true, ...at(0.5, 0.7), el: mk(opts.walker, `<span class="hp-tag">${opts.myName}</span>`, 'me') });
  meP.el.addEventListener('click', (e) => { e.stopPropagation(); if (!busy) opts.onMe?.(); });

  const ro = new ResizeObserver(() => {
    const ob = band.slice(), oW = W;
    layout();
    people.forEach((p) => { p.x *= W / (oW || W); p.y = band[0] + (p.y - ob[0]) / Math.max(1, ob[1] - ob[0]) * (band[1] - band[0]); });
  });
  ro.observe($root);


  function draw(p, now, dt) {
    const k = (p.y - band[0]) / Math.max(1, band[1] - band[0]);
    const sc = (0.72 + 0.28 * k) * (p.scale ?? 1);
    let bob = 0, tilt = 0;
    const spr = SPRITES[p.id];
    if (p.walk && spr) {
      // 실제 움직인 거리만큼 걸음이 넘어가요 (발이 미끄러지지 않게): 한 사이클(두 걸음) ≈ 키의 0.8배
      const moved = Math.hypot(p.x - (p.lx ?? p.x), p.y - (p.ly ?? p.y));
      const before = p.cyc || 0;
      p.cyc = (before + moved / Math.max(1, 0.8 * CH * sc)) % 1;
      if (p.me && (Math.floor(before * 2) !== Math.floor(p.cyc * 2))) heel(p.fade ?? 1);
      const $s = p.el.querySelector('.wsp');
      $s.style.backgroundPositionX = `${Math.floor(p.cyc * spr.n) / (spr.n - 1) * 100}%`;
      $s.style.transform = `scaleX(${p.dir})`;
    } else if (p.walk) {
      const ph0 = p.ph;
      p.ph += (p.me ? Math.hypot(p.x - (p.lx ?? p.x), p.y - (p.ly ?? p.y)) / Math.max(1, 0.4 * CH * sc) : dt / 0.6) * Math.PI; // 한 걸음
      if (p.me && Math.floor(ph0 / Math.PI) !== Math.floor(p.ph / Math.PI)) heel(p.fade ?? 1);
      bob = -Math.abs(Math.sin(p.ph)) * CH * 0.02;
      tilt = Math.sin(p.ph) * 1.2;
      const legs = 0.25 + 0.75 * Math.abs(Math.cos(p.ph)); // 다리를 벌렸다 오므렸다
      p.el.querySelector('.wl').style.transform = `scaleX(${p.dir * legs})`;
      p.el.querySelector('.wu').style.transform = `scaleX(${p.dir})`;
    } else if (p.role === 'talk') tilt = Math.sin(now / 900 + p.ph) * 1.4;
    else if (p.role === 'think') tilt = Math.sin(now / 1600 + p.ph) * 2;
    else if (p.lean) tilt = p.lean * -7;
    if (p.walk !== p.wasWalk) { p.el.classList.toggle('walking', !!p.walk); p.wasWalk = p.walk; }
    p.el.style.transform = `translate(${p.x}px, ${p.y + bob}px) scale(${sc})`;
    p.el.firstChild.style.transform = `rotate(${tilt}deg)`;
    p.el.style.zIndex = String(Math.round(p.y));
    if (p.fade != null) p.el.style.opacity = String(p.fade);
    p.lx = p.x; p.ly = p.y;
  }

  let busy = false, raf = 0, last = performance.now(), dead = false;
  function frame(now) {
    if (dead) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    for (const p of people) {
      if (p.me) {
        if (p.go) {
          const dx = p.go.x - p.x, dy = p.go.y - p.y, d = Math.hypot(dx, dy), v = Math.max(W, H) * 0.085 * dt;
          if (d <= v) { p.x = p.go.x; p.y = p.go.y; const cb = p.go.cb; p.go = null; p.walk = false; cb?.(); }
          else { p.x += dx / d * v; p.y += dy / d * v; p.walk = true; if (Math.abs(dx) > 1) p.dir = dx < 0 ? -1 : 1; }
        }
      } else if (p.role === 'walk') {
        if (p.walk) {
          const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), v = W * p.sp * dt;
          if (d <= v) { p.walk = false; p.until = now + 1500 + Math.random() * 4000; }
          else { p.x += dx / d * v; p.y += dy / d * v; }
        } else if (now > p.until && !busy) {
          p.tx = (0.16 + Math.random() * 0.68) * W; p.ty = band[0] + Math.random() * (band[1] - band[0]);
          if (Math.abs(p.tx - meP.x) < W * 0.08) p.tx += W * 0.16 * (p.tx < meP.x ? -1 : 1);
          p.dir = p.tx < p.x ? -1 : 1; p.walk = true;
        }
      }
      draw(p, now, dt);
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  // ── 문 고르기 ──
  $doors.forEach(($d) => $d.addEventListener('click', () => {
    if (busy) return;
    busy = true;
    const id = $d.dataset.door, p = doorPos[id];
    opts.onChoose?.();
    $root.classList.add('choosing');
    $d.classList.add('pick');
    $root.querySelector(`[data-plate="${id}"]`)?.classList.add('pick');
    meP.el.classList.add('go');
    meP.go = {
      x: p.x + p.w / 2, y: band[0], cb: () => {
        $d.classList.add('opening'); doorSound();
        const t0 = performance.now(), y0 = meP.y, yT = floorY;
        const step = (now) => {
          const k = Math.min(1, (now - t0) / 2200);
          meP.walk = true; meP.y = y0 + (yT - y0) * k; meP.scale = 1 - 0.4 * k; meP.fade = 1 - k * k;
          if (k < 1) requestAnimationFrame(step);
          else { $root.classList.add('enter'); setTimeout(() => opts.onDoor(id), 520); }
        };
        setTimeout(() => requestAnimationFrame(step), 600);
      },
    };
  }));

  return () => { dead = true; cancelAnimationFrame(raf); ro.disconnect(); };
}
