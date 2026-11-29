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
export const thinkDelay = (gameId) => ({ omok: 700, janggi: 500, splendor: 1400, seedpoker: 1500 }[gameId] || 1100) + Math.random() * (gameId === 'janggi' ? 400 : 900); // 장기는 실제로 0.7초쯤 생각해서 기다림을 줄였어요
