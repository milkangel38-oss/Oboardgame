// 게임 중 잘못된 행동을 했을 때 이유를 알려 주는 알림창
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function showAlert(message, title = '할 수 없어요') {
  document.querySelector('.og-alert')?.remove();
  const $m = document.createElement('div');
  $m.className = 'modal-backdrop og-alert';
  $m.innerHTML = `
    <div class="modal panel og-alert-box" role="alertdialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="og-alert-icon">⚠️</div>
      <h3>${esc(title)}</h3>
      <p>${esc(message)}</p>
      <button class="btn primary block" data-ok>확인</button>
    </div>`;
  document.body.appendChild($m);
  const close = () => { $m.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); close(); } };
  $m.querySelector('[data-ok]').onclick = close;
  $m.onclick = (e) => { if (e.target === $m) close(); };
  document.addEventListener('keydown', onKey);
  $m.querySelector('[data-ok]').focus();
}

// 확인창 (브라우저 기본 confirm 대신) — 기본 확인창은 휴대폰에서 전체 화면이 풀리면서 세로로 돌아가 버려요
export function askConfirm(message, { ok = '확인', cancel = '취소', title = '' } = {}) {
  return new Promise((resolve) => {
    document.querySelector('.og-confirm')?.remove();
    const $m = document.createElement('div');
    $m.className = 'modal-backdrop og-alert og-confirm';
    $m.innerHTML = `
      <div class="modal panel og-alert-box" role="alertdialog" aria-modal="true">
        ${title ? `<h3>${esc(title)}</h3>` : ''}
        <p style="white-space:pre-line">${esc(message)}</p>
        <div class="row og-confirm-btns"><button class="btn block" data-no>${esc(cancel)}</button><button class="btn primary block" data-yes>${esc(ok)}</button></div>
      </div>`;
    document.body.appendChild($m);
    const done = (v) => { $m.remove(); document.removeEventListener('keydown', onKey, true); resolve(v); };
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); } else if (e.key === 'Enter') { e.preventDefault(); done(true); } };
    $m.querySelector('[data-yes]').onclick = () => done(true);
    $m.querySelector('[data-no]').onclick = () => done(false);
    $m.onclick = (e) => { if (e.target === $m) done(false); };
    document.addEventListener('keydown', onKey, true);
    $m.querySelector('[data-yes]').focus();
  });
}
