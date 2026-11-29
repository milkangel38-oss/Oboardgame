// 화면 고쳐 그리기: innerHTML로 통째로 갈아엎지 않고, 바뀐 부분만 고쳐요
// (그림·카드가 많은 게임에서 누를 때마다 전체를 다시 그리면 휴대폰에서 반응이 느려져요)
// 주의: 다시 그릴 때마다 붙이는 이벤트는 addEventListener 대신 onclick 같은 속성으로 붙여야 겹치지 않아요
export function morph(el, html) {
  const t = document.createElement('template');
  t.innerHTML = html;
  patchChildren(el, t.content);
}
function patchChildren(a, b) {
  const an = [...a.childNodes], bn = [...b.childNodes];
  for (let i = 0; i < bn.length; i++) {
    const x = an[i], y = bn[i];
    if (!x) a.appendChild(y);
    else patch(x, y, a);
  }
  for (let i = bn.length; i < an.length; i++) an[i].remove();
}
function patch(x, y, parent) {
  if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) { parent.replaceChild(y, x); return; }
  if (x.nodeType !== 1) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; return; }
  for (const at of [...x.attributes]) if (!y.hasAttribute(at.name)) x.removeAttribute(at.name);
  for (const at of y.attributes) if (x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value);
  if (x.nodeName === 'INPUT' || x.nodeName === 'TEXTAREA') return; // 입력 중인 값은 그대로
  patchChildren(x, y);
}
