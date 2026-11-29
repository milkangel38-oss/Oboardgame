// AI 플레이어가 있는 게임 목록. think(state, uid, players) → 보낼 동작 (없으면 null = 지금은 기다림)
import * as omok from './omok.js';
import * as janggi from './janggi.js';
import * as parade from './parade.js';
import * as lexio from './lexio.js';
import * as skullking from './skullking.js';
import * as seedpoker from './seedpoker.js';
import * as splendor from './splendor.js';

export const AI = { omok, janggi, parade, lexio, skullking, seedpoker, splendor };
export const hasAI = (gameId) => !!AI[gameId];
// 생각하는 척하는 시간 (ms)
export const thinkDelay = (gameId) => ({ omok: 900, janggi: 1200, splendor: 1400, seedpoker: 1500 }[gameId] || 1100) + Math.random() * 900;
