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

const R = (a, b) => a + Math.random() * (b - a);

// 문 여는 소리 (짧은 저음 울림 + 바람 소리) — 음원 파일 없이 만들어요
let actx = null;
function doorSound() {
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const t = actx.currentTime;
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(42, t + 1.1);
    const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    o.connect(lp); lp.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + 1.25);
    const L = Math.floor(actx.sampleRate * 1.4), nb = actx.createBuffer(1, L, actx.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < L; i++) d[i] = Math.random() * 2 - 1;
    const n = actx.createBufferSource(); n.buffer = nb;
    const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.7;
    bp.frequency.setValueAtTime(300, t + 0.2); bp.frequency.exponentialRampToValueAtTime(2400, t + 1.3);
    const ng = actx.createGain(); ng.gain.setValueAtTime(0.0001, t + 0.2); ng.gain.exponentialRampToValueAtTime(0.12, t + 0.7); ng.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    n.connect(bp); bp.connect(ng); ng.connect(actx.destination); n.start(t + 0.2); n.stop(t + 1.45);
  } catch { /* 소리 없이 */ }
}

// $root 안에 장면을 그려요. opts: { doors:[{id,name,count}], walker, myName, onDoor(id), onMe() }
export function mountHall($root, opts) {
  $root.insertAdjacentHTML('afterbegin', `
    <div class="hall-bg"></div>
    <img class="hall-host" src="/img/hall/host.webp" alt="" draggable="false">
    <div class="hall-fog"></div>
    <div class="hall-doors">${opts.doors.map((d) => `
      <button class="hdoor" data-door="${d.id}" aria-label="${d.name} 게임장으로 (게임 ${d.count}개)">
        <span class="hdoor-img"><img class="closed" src="/img/hall/door-${d.id}.webp" alt="" draggable="false"><img class="open" src="/img/hall/door-${d.id}-open.webp" alt="" draggable="false"></span>
      </button>`).join('')}
    </div>
    <div class="hall-floor"></div>
    <div class="hall-plates">${opts.doors.map((d) => `<span class="hdoor-plate" data-plate="${d.id}" aria-hidden="true"><b>${d.name}</b><small>게임 ${d.count}개</small></span>`).join('')}</div>
    <div class="hall-flash"></div>`);
  const $floor = $root.querySelector('.hall-floor');
  const $doors = [...$root.querySelectorAll('.hdoor')];
  const $plates = [...$root.querySelectorAll('.hdoor-plate')];
  $plates.forEach(($p) => $p.addEventListener('click', () => $root.querySelector(`.hdoor[data-door="${$p.dataset.plate}"]`).click()));
  let W = 0, H = 0, land = true, band = [0, 0], CH = 100;
  const doorPos = {};

  // ── 배치 (가로 · 세로 화면 다르게) ──
  function layout() {
    W = $root.clientWidth; H = $root.clientHeight; land = W >= H * 1.1;
    if (land) {
      const dh = Math.min(H * 0.42, W * 0.2);
      const ws = DOOR_ORDER.map((id) => dh * DOOR_AR[id]);
      const gap = Math.min(W * 0.045, 46);
      const total = ws.reduce((a, b) => a + b, 0) + gap * 3;
      let x = (W - total) / 2; const bottom = H * 0.585;
      DOOR_ORDER.forEach((id, i) => { doorPos[id] = { x, y: bottom - dh, w: ws[i], h: dh }; x += ws[i] + gap; });
      band = [H * 0.7, H * 0.84]; CH = H * 0.25;
    } else {
      const dh = Math.min(H * 0.19, W * 0.34);
      const rows = [H * 0.33, H * 0.585];
      DOOR_ORDER.forEach((id, i) => {
        const w = dh * DOOR_AR[id], col = i % 2;
        const cx = W * (col ? 0.72 : 0.28);
        doorPos[id] = { x: cx - w / 2, y: rows[i >> 1] - dh, w, h: dh };
      });
      band = [H * 0.71, H * 0.83]; CH = Math.min(H * 0.15, W * 0.36);
    }
    $doors.forEach(($d) => {
      const p = doorPos[$d.dataset.door];
      Object.assign($d.style, { left: p.x + 'px', top: p.y + 'px', width: p.w + 'px', height: p.h + 'px' });
    });
    $plates.forEach(($p) => {
      const d = doorPos[$p.dataset.plate];
      Object.assign($p.style, { left: d.x + d.w / 2 + 'px', top: d.y + d.h + 4 + 'px' });
    });
    $root.style.setProperty('--ch', CH + 'px');
  }
  layout();
  const ro = new ResizeObserver(() => { layout(); people.forEach(clampP); }); ro.observe($root);

  // ── 사람들 ──
  const mk = (id, mine) => {
    const el = document.createElement('div');
    el.className = 'hp' + (mine ? ' me' : '');
    el.innerHTML = `<img src="${walkerImg(id)}" alt="" draggable="false">${mine ? `<span class="hp-tag">${opts.myName}</span><span class="hp-bub"><i></i><i></i><i></i></span>` : ''}`;
    $floor.appendChild(el);
    if (mine) el.addEventListener('click', (e) => { e.stopPropagation(); if (!busy) opts.onMe?.(); });
    return el;
  };
  const people = [];
  const clampP = (p) => { p.y = Math.min(band[1], Math.max(band[0], p.y)); p.x = Math.min(W * 0.97, Math.max(W * 0.03, p.x)); };
  const others = WALKERS.map((w) => w.id).filter((id) => id !== opts.walker);
  const nOthers = W < 520 ? 5 : others.length;
  others.slice(0, nOthers).forEach((id) => {
    let x; do { x = R(0.05, 0.95); } while (Math.abs(x - 0.5) < 0.09);
    people.push({ id, el: mk(id, false), x: x * W, y: R(band[0], band[1]), dir: Math.random() < 0.5 ? -1 : 1, walk: false, tx: 0, ty: 0, until: performance.now() + R(300, 3500), sp: R(0.05, 0.085) });
  });
  const meP = { id: opts.walker, el: mk(opts.walker, true), x: W / 2, y: (band[0] + band[1]) / 2 + (band[1] - band[0]) * 0.15, dir: 1, walk: false, me: true };
  people.push(meP);

  function draw(p, now) {
    const k = (p.y - band[0]) / Math.max(1, band[1] - band[0]);
    const sc = (0.78 + 0.22 * k) * (p.scale ?? 1);
    const bob = p.walk ? Math.abs(Math.sin(now / 150 + p.x * 0.01)) * -CH * 0.025 : 0;
    const tilt = p.walk ? Math.sin(now / 150 + p.x * 0.01) * 1.6 : 0;
    const img = p.el.firstChild;
    const want = walkerImg(p.id, p.walk ? 'w' : 's');
    if (img.getAttribute('src') !== want) img.setAttribute('src', want);
    p.el.style.transform = `translate(${p.x}px, ${p.y + bob}px) scale(${sc})`;
    img.style.transform = `scaleX(${p.walk && p.dir < 0 ? -1 : 1}) rotate(${tilt}deg)`;
    p.el.style.zIndex = String(Math.round(p.y));
    if (p.fade != null) p.el.style.opacity = String(p.fade);
  }

  let busy = false, raf = 0, last = performance.now(), dead = false;
  function frame(now) {
    if (dead) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    for (const p of people) {
      if (p.me) {
        if (p.go) {
          const dx = p.go.x - p.x, dy = p.go.y - p.y, d = Math.hypot(dx, dy), v = Math.max(W, H) * 0.42 * dt;
          if (d <= v) { p.x = p.go.x; p.y = p.go.y; const cb = p.go.cb; p.go = null; p.walk = false; cb?.(); }
          else { p.x += dx / d * v; p.y += dy / d * v; p.walk = true; if (Math.abs(dx) > 2) p.dir = dx < 0 ? -1 : 1; }
        }
      } else if (p.walk) {
        const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), v = W * p.sp * dt;
        if (d <= v) { p.walk = false; p.until = now + R(1200, 4500); }
        else { p.x += dx / d * v; p.y += dy / d * v; }
      } else if (now > p.until && !busy) {
        p.tx = R(0.04, 0.96) * W; p.ty = R(band[0], band[1]);
        if (Math.abs(p.tx - meP.x) < W * 0.06 && Math.abs(p.ty - meP.y) < 30) p.tx += W * 0.12 * (Math.random() < 0.5 ? -1 : 1);
        p.dir = p.tx < p.x ? -1 : 1; p.walk = true;
      }
      draw(p, now);
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  // ── 문 고르기 ──
  $doors.forEach(($d) => $d.addEventListener('click', () => {
    if (busy) return;
    busy = true;
    const id = $d.dataset.door, p = doorPos[id];
    $root.classList.add('choosing');
    $d.classList.add('pick');
    $root.querySelector(`[data-plate="${id}"]`)?.classList.add('pick');
    meP.el.classList.add('go');
    const cx = p.x + p.w / 2;
    meP.go = {
      x: cx, y: band[0], cb: () => {
        $d.classList.add('opening'); doorSound();
        // 문 안으로 걸어 들어가기
        const t0 = performance.now(), y0 = meP.y, yT = p.y + p.h * 0.98;
        meP.walk = true;
        const step = (now) => {
          const k = Math.min(1, (now - t0) / 900);
          meP.y = y0 + (yT - y0) * k; meP.scale = 1 - 0.45 * k; meP.fade = 1 - k * k;
          if (k < 1) requestAnimationFrame(step);
          else { $root.classList.add('enter'); setTimeout(() => opts.onDoor(id), 520); }
        };
        setTimeout(() => requestAnimationFrame(step), 350);
      },
    };
  }));

  return () => { dead = true; cancelAnimationFrame(raf); ro.disconnect(); };
}
