// POST /api/shop  { act: 'buy' | 'equip', id, cat }  — 상점: 인장으로 꾸미기 아이템 사기 · 장착하기
// 가격과 규칙은 js/shop-items.js 하나에서만 정해요 (브라우저가 값을 바꿔 보내도 서버가 다시 계산해요).
const { uidFrom, transact, send, readJson, topWinner } = require('./_lib/google');

module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST') return send(res, 405, { ok: false });
    const uid = await uidFrom(req);
    const { act, id, cat, game } = await readJson(req);
    const { shopApply } = await import('../js/shop-items.js');
    // '명예의 전당' 칭호: 그 게임의 1위가 정말 나인지 서버가 확인해요
    const ctx = { fame: id === 'ttl_fame' && game ? (await topWinner(String(game))) === uid : false };
    let out = null;
    await transact(async (read) => {
      out = shopApply(await read('users', uid), String(act || ''), id ? String(id) : '', cat ? String(cat) : '', Date.now(), ctx);
      return [{ col: 'users', id: uid, data: out.data, fields: out.fields }];
    });
    return send(res, 200, { ok: true, msg: out.msg, garnets: out.data.garnets });
  } catch (e) {
    const status = e.status || 500;
    if (status === 500) console.error('shop', e);
    return send(res, status, { ok: false, error: status === 500 ? '서버 오류' : e.message });
  }
};
