// POST /api/game  { code, move }  — 비밀 정보가 있는 게임(아발론)의 동작을 서버가 확인하고 적용해요.
// 방 문서에는 공개 정보만, 비밀은 rooms/{code}/secret/SERVER(아무도 못 읽음)와 secret/{uid}(본인만)에 저장해요.
// GET /api/game — 서버 점검 (게임 규칙 파일을 불러올 수 있는지)
const { uidFrom, transact, send, readJson, rtdbGet, getDoc } = require('./_lib/google');
const { askAI, check } = require('./_lib/sim');

// AI 플레이어가 있는 게임 (js/ai/index.js와 맞춰 주세요)
const AI_GAMES = {
  omok: () => import('../js/games/omok.js'),
  janggi: () => import('../js/games/janggi.js'),
  parade: () => import('../js/games/parade.js'),
  lexio: () => import('../js/games/lexio.js'),
  skullking: () => import('../js/games/skullking.js'),
  seedpoker: () => import('../js/games/seedpoker.js'),
  splendor: () => import('../js/games/splendor.js'),
};
let engine = null;
const HANGUL = /^[가-힣]{1,8}$/;
const hits = new Map();
async function aiTest(req, q) {
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'ip';
  const now = Date.now(), list = (hits.get(ip) || []).filter((t) => now - t < 600000);
  if (list.length >= 40) return { ok: false, error: '테스트 AI 점수는 10분에 40번까지예요' };
  list.push(now); hits.set(ip, list);
  const word = String(q?.word || ''), hint = q?.hint == null ? null : String(q.hint);
  const avoid = Array.isArray(q?.near?.avoid) ? q.near.avoid.map(String).filter((w) => HANGUL.test(w)).slice(0, 40) : null;
  if (!HANGUL.test(word) || (hint != null && !HANGUL.test(hint))) return { ok: false, error: '단어가 올바르지 않아요' };
  if (!process.env.GEMINI_API_KEY) return { ok: false, error: 'AI 키가 없어요' };
  const core = await import('../js/games/hiddenword-core.js');
  try { return { ok: true, ai: await askAI({ word, hint, near: q?.near ? { avoid: avoid || [] } : null }, core.localAI) }; }
  catch (e) { return { ok: false, error: 'AI 채점이 잠깐 안 돼요' }; }
}
const load = async () => (engine ||= await import('../js/games/server-games.js'));

module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      if (/[?&]ai=1/.test(req.url || '')) return send(res, 200, { 히든워드_AI_점검: await check() });
      const m = await load();
      return send(res, 200, { ok: true, message: '게임 서버 정상 ✅', games: Object.keys(m.SERVER_GAMES) });
    }
    if (req.method !== 'POST') return send(res, 405, { ok: false });
    const body = await readJson(req);
    // 테스트 모드(?test)용 AI 점수: 로그인 없이, 한 사람(IP)당 10분에 40번까지
    if (body?.aiTest) return send(res, 200, await aiTest(req, body.aiTest));
    const uid = await uidFrom(req);
    const { code, move } = body;
    if (!/^[A-Z0-9]{3,12}$/.test(String(code || ''))) return send(res, 400, { ok: false, error: '방 코드가 올바르지 않아요' });
    if (JSON.stringify(move || {}).length > 2000) return send(res, 400, { ok: false, error: '동작이 너무 커요' });
    // AI 플레이어 넣기·빼기 (방장만, 대기 중에만) — 보안 규칙상 브라우저는 다른 자리를 못 만들어서 서버가 대신 해요
    if (move?.type === 'addBot' || move?.type === 'removeBot') {
      const R = await import('../js/room-logic.js');
      await transact(async (read) => {
        const room = await read('rooms', code);
        if (!room) { const e = new Error('방을 찾을 수 없어요'); e.status = 404; throw e; }
        const loadGame = AI_GAMES[room.gameId];
        if (!loadGame) { const e = new Error('AI를 넣을 수 없는 게임이에요'); e.status = 400; throw e; }
        const game = (await loadGame()).default;
        let next;
        try { next = move.type === 'addBot' ? R.addBot(structuredClone(room), uid, game) : R.removeBot(structuredClone(room), uid, String(move.uid || '')); }
        catch (e) { e.status = e.message === '__noop' ? 200 : 400; throw e; }
        return [{ col: 'rooms', id: code, data: next }];
      });
      return send(res, 200, { ok: true });
    }
    const { serverApply, SERVER_GAMES } = await load();
    // 공격·시체발견처럼 거리가 중요한 동작은 실시간 위치를 읽어 확인해요 (못 읽으면 거부)
    let positions = null, strict = false;
    if (Object.values(SERVER_GAMES).some((c) => c.needsPositions?.(move))) {
      const room0 = await getDoc('rooms', code); // 먼저 이 방 참가자인지 확인 (아무나 위치 읽기를 시키지 못하게)
      if (!room0?.players?.[uid] || !SERVER_GAMES[room0.gameId]?.needsPositions?.(move)) return send(res, 400, { ok: false, error: '할 수 없는 동작이에요' });
      try { positions = (await rtdbGet(`live/${code}`)) || {}; strict = true; }
      catch (e) { console.warn('위치 확인 실패', e.message); return send(res, 503, { ok: false, error: '위치를 확인하지 못했어요. 잠시 후 다시 해 주세요' }); }
    }
    // 히든 워드: 힌트 유사도·가까운 단어를 AI에게 먼저 물어봐요 (트랜잭션 밖에서, 서버 사본의 히든 워드로)
    let ai = null;
    if (['hint', 'stop', 'tick'].includes(move?.type)) {
      const room0 = await getDoc('rooms', code);
      const core = SERVER_GAMES[room0?.gameId];
      if (core?.aiNeeds && room0?.players?.[uid]) {
        const srv0 = await getDoc(`rooms/${code}/secret`, 'SERVER');
        const req0 = srv0?.full && srv0.nonce === room0.game?.nonce ? core.aiNeeds(srv0.full, move, uid) : null;
        if (req0) {
          try { ai = await askAI(req0, core.localAI); }
          catch (e) {
            console.warn('AI 채점 실패', e.message);
            if (move.type === 'hint') return send(res, 503, { ok: false, error: 'AI 채점이 잠깐 안 돼요. 다시 내 주세요' });
          }
        }
      }
    }
    let missErr = null;
    await transact(async (read) => {
      const room = await read('rooms', code);
      if (!room) { const e = new Error('방을 찾을 수 없어요'); e.status = 404; throw e; }
      const srv = await read(`rooms/${code}/secret`, 'SERVER');
      let out;
      try { out = serverApply({ ...room, code }, srv, uid, move, { positions, strict, ai }); }
      catch (e) {
        if (e.server) { missErr = e; return [{ col: `rooms/${code}/secret`, id: 'SERVER', data: e.server }]; } // 실패 기록만 저장
        e.status = e.message === '__noop' ? 200 : 400; throw e;
      }
      const writes = [{ col: `rooms/${code}/secret`, id: 'SERVER', data: out.server }];
      if (out.roomChanged) writes.push({ col: 'rooms', id: code, data: out.room });
      // 각자 알아도 되는 비밀 (바뀐 사람 것만)
      out.changedMine.forEach((u) => writes.push({ col: `rooms/${code}/secret`, id: u, data: { ...out.mine[u], match: room.matchId } }));
      return writes;
    });
    if (missErr) return send(res, 400, { ok: false, error: missErr.message });
    return send(res, 200, { ok: true });
  } catch (e) {
    if (e.message === '__noop') return send(res, 200, { ok: true, noop: true });
    const status = e.status || 500;
    if (status === 500) console.error('game', e);
    return send(res, status, { ok: false, error: status === 500 ? '서버 오류' : e.message });
  }
};
