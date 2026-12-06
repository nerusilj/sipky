import { useSyncExternalStore } from 'react';
import { BoardGameInput, readBoardFrame } from './boardInput.ts';
import type { BoardPhase } from './boardInput.ts';
import { addShooterDart, commitShooterVisit, createShooter, deriveShooter, setShooterVisit, shooterBotTarget, shooterMiss, shooterShotSeconds, shooterVariant, undoShooter } from './shooter.ts';
import type { ShooterDart, ShooterGame, ShooterSettings, ShooterState } from './shooter.ts';
import type { Dart, GamePlayer } from './x01.ts';
import { botThrow } from './bots.ts';
import { BotRunner } from './botRunner.ts';
import { caller } from '../caller/caller.ts';
import { playerSpeech } from '../caller/playerSpeech.ts';
import { celebrate } from '../effects/confetti.ts';
import { getCallerVoice, isAutodartsEnabled, isConfettiActive } from '../settings.ts';
import { recorder } from '../recording.ts';
import { legCalibration } from './legCalibration.ts';
import { SHOOTER_DRAW_MS, SHOOTER_DRAW_REVEAL_MS } from './shooterDraw.ts';

export type ShooterClockPhase = 'off' | 'drawing' | 'ready' | 'countdown' | 'running' | 'paused' | 'timeout' | 'manual' | 'offline' | 'takeout' | 'finished' | 'blocked' | 'bot';
export interface ShooterClock { phase: ShooterClockPhase; remainingMs: number; drawStage?: 'both' | 'reveal' | 'target' | 'time' }
interface ShooterSnapshot {
  game?: ShooterGame; state?: ShooterState; boardPhase?: BoardPhase; boardNotice?: string;
  clock: ShooterClock; physicalEmpty: boolean; botPaused?: boolean;
}
let prefix: ShooterDart[] = [];
let prefixManual = false;
const board = new BoardGameInput<ShooterGame>({
  commit: commitShooterVisit,
  setVisit: (game, darts) => setShooterVisit(game, [...prefix, ...darts]),
  status: deriveShooter,
});
const listeners = new Set<() => void>();
let snapshot: ShooterSnapshot = { clock: { phase: 'off', remainingMs: 0 }, physicalEmpty: false };
let physicalEmpty = false, connected = false, frozen = false;
let hold: 'ready' | 'paused' | 'manual' = 'ready';
let deadline: number | undefined, countdown: number | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
let match = 0;
let drawEnd: number | undefined, drawKey: string | undefined, drawResume = false;
const revealedDraws = new Set<string>();
let announcement: Promise<unknown> = Promise.resolve();

const bot = new BotRunner(() => {
  const state = snapshot.state;
  if (legCalibration.blocked('shooter') || drawEnd !== undefined || !state || state.finished || !state.players[state.current].bot) return;
  return { id: `${match}:${state.history.length}`, darts: state.visit.length, closed: state.visitResult.closed };
}, () => {
  const { game, state } = snapshot;
  if (game && state?.target) set(addShooterDart(game, botThrow(shooterBotTarget(state), state.players[state.current].bot!)));
}, () => { if (snapshot.game) finish(snapshot.game); });

function cancelTimer() { clearTimeout(timer); timer = undefined; deadline = undefined; countdown = undefined; drawEnd = undefined; drawKey = undefined; drawResume = false; }
function clock(now = performance.now()): ShooterClock {
  const state = snapshot.state;
  const remainingMs = Math.max(0, (deadline ?? countdown ?? now) - now);
  if (!state) return { phase: 'off', remainingMs: 0 };
  if (state.finished) return { phase: 'finished', remainingMs: 0 };
  if (legCalibration.blocked('shooter')) return { phase: 'blocked', remainingMs: 0 };
  if (drawEnd !== undefined) return { phase: 'drawing', remainingMs: Math.max(0, drawEnd - now), drawStage: drawEnd - now <= SHOOTER_DRAW_REVEAL_MS ? 'reveal' : 'both' };
  if (!state.settings.seconds) return { phase: 'off', remainingMs: 0 };
  if (state.players[state.current].bot) return { phase: 'bot', remainingMs: 0 };
  if (frozen) return { phase: 'timeout', remainingMs: 0 };
  if (hold === 'manual') return { phase: 'manual', remainingMs: 0 };
  if ((!connected || !isAutodartsEnabled()) && hold === 'paused') return { phase: 'offline', remainingMs: 0 };
  if (physicalClock() && (board.notice || board.phase === 'blocked')) return { phase: 'blocked', remainingMs: 0 };
  if (state.visitResult.closed || physicalClock() && board.phase === 'takeout') return { phase: 'takeout', remainingMs: 0 };
  if (hold === 'paused') return { phase: 'paused', remainingMs: 0 };
  return { phase: countdown !== undefined ? 'countdown' : deadline !== undefined ? 'running' : 'ready', remainingMs };
}
function notify(now?: number) {
  snapshot = { ...snapshot, clock: clock(now), physicalEmpty, boardPhase: board.phase, boardNotice: board.notice, botPaused: bot.paused };
  listeners.forEach(listener => listener());
}
function set(game?: ShooterGame) {
  const before = snapshot.state;
  const state = game ? deriveShooter(game) : undefined;
  snapshot = { ...snapshot, game, state };
  if (!beginDraw() && state && state.history.length !== before?.history.length && (state.settings.roulette || state.settings.seconds === 'random') && canRunClock()) {
    countdown = performance.now() + 3000; scheduleTick();
  }
  notify(); bot.sync();
  if (state?.finished && !before?.finished && isConfettiActive()) celebrate();
}
function scheduleTick() {
  clearTimeout(timer);
  if (deadline === undefined && countdown === undefined && drawEnd === undefined) return;
  timer = setTimeout(() => { timer = undefined; tickShooterClock(); scheduleTick(); }, 100);
}
// Monotónní čas, společný pro příjem šipek a odpočet. Parametr umožňuje přesně ověřit hranici limitu.
export function tickShooterClock(now = performance.now()) {
  if (drawEnd !== undefined && now >= drawEnd) {
    const ended = drawEnd, resume = drawResume;
    if (drawKey) revealedDraws.add(drawKey);
    drawEnd = undefined; drawKey = undefined; drawResume = false;
    if (resume && canRunClock()) countdown = ended + 3000;
    bot.waitFor(announcement); bot.sync();
  }
  if (countdown !== undefined && now >= countdown) { deadline = countdown + shooterShotSeconds(snapshot.state!) * 1000; countdown = undefined; }
  if (deadline !== undefined && now >= deadline && snapshot.game && !snapshot.state?.visitResult.closed) {
    cancelTimer(); frozen = true;
    set(addShooterDart(snapshot.game, shooterMiss('timeout')));
    recorder.meta('shooter-timeout', { visit: snapshot.game?.visits.length, attempt: snapshot.game?.current.length });
  } else notify(now);
}
function stopClock() { cancelTimer(); }
function physicalClock() { return connected && isAutodartsEnabled() && board.phase !== 'manual'; }
function canRunClock() {
  const state = snapshot.state;
  return !!state?.settings.seconds && !state.finished && !state.visitResult.closed && hold === 'ready' && !frozen
    && !legCalibration.blocked('shooter') && (!physicalClock() || !board.notice && board.phase !== 'blocked' && board.phase !== 'takeout') && !state.players[state.current].bot;
}
function beginDraw(): boolean {
  const state = snapshot.state;
  if (!state || state.finished || state.visitResult.closed || frozen || legCalibration.blocked('shooter') || board.notice || board.phase === 'blocked') return false;
  if (!state.settings.roulette && state.settings.seconds !== 'random') return false;
  const key = shooterVariant(state.settings) === 'classic' ? `round:${state.round}` : `shot:${state.history.length}:${state.visit.length}`;
  if (revealedDraws.has(key) || drawKey === key) return false;
  cancelTimer(); drawKey = key;
  drawEnd = performance.now() + SHOOTER_DRAW_MS;
  drawResume = canRunClock();
  scheduleTick();
  return true;
}
function restartShotClock() {
  if (drawEnd !== undefined) { drawResume = canRunClock(); scheduleTick(); return; }
  if (!canRunClock()) { cancelTimer(); return; }
  deadline = performance.now() + shooterShotSeconds(snapshot.state!) * 1000;
  countdown = undefined; scheduleTick();
}
function announcePlayer(start = false) {
  if (legCalibration.blocked('shooter')) return;
  caller.cancelPlayer();
  const state = snapshot.state;
  if (!state || state.finished) return;
  const identity = state.history.length, players = state.players;
  const valid = () => snapshot.state?.players === players && snapshot.state.history.length === identity && !snapshot.state.finished && !snapshot.state.visit.length;
  announcement = caller.enqueuePlayer(state.players[state.current].bot ? undefined : state.players[state.current].name, valid, start);
  bot.waitFor(announcement);
}
export function startShooter(settings: ShooterSettings, players: GamePlayer[], seed?: number) {
  const game = createShooter(settings, players, seed);
  endShooter(); match++; prefix = []; prefixManual = false; frozen = false; hold = 'ready'; board.begin();
  legCalibration.prepare('shooter', 1, () => { board.begin(); beginDraw(); notify(); bot.sync(); announcePlayer(true); });
  set(game);
  players.filter(p => !p.bot).forEach(p => { void playerSpeech.prepare(p.name, getCallerVoice()); });
  announcePlayer(true);
  recorder.meta('shooter-start', { settings: game.settings, seed: game.seed, players: players.map(p => p.name) });
}
export function endShooter() {
  legCalibration.cancel('shooter');
  stopClock(); bot.reset();
  if (snapshot.game) { caller.stop(); recorder.meta('shooter-end', { winners: snapshot.state?.winners }); }
  prefix = []; prefixManual = false; frozen = false; hold = 'ready'; revealedDraws.clear(); announcement = Promise.resolve(); set();
}
export const hasShooter = () => !!snapshot.game;
export const isShooterRunning = () => !!snapshot.state && !snapshot.state.finished;
export function rematchShooter() {
  if (snapshot.game) { const { settings, players } = snapshot.game; startShooter(settings, [...players.slice(1), players[0]]); }
}
function finish(game: ShooterGame) {
  cancelTimer(); bot.reset(); caller.cancelPlayer();
  const next = commitShooterVisit(game);
  if (next === game) return;
  prefix = []; prefixManual = false; frozen = false; hold = 'ready'; board.begin(); set(next);
  const visit = snapshot.state?.history.at(-1);
  if (visit) recorder.meta('shooter-visit', { ...visit, darts: visit.darts.map(d => ({ name: d.name, timeout: d.timeout, skipped: d.skipped })) });
  announcePlayer();
}
export function nextShooterPlayer() {
  if (legCalibration.blocked('shooter')) return;
  if (snapshot.state?.players[snapshot.state.current].bot) { if (bot.paused) { bot.resume(); notify(); } return; }
  if (snapshot.game && (!physicalClock() || physicalEmpty)) finish(snapshot.game);
}
export function enterShooterDart(dart: Dart) {
  if (legCalibration.blocked('shooter')) return;
  if (deadline !== undefined || countdown !== undefined || drawEnd !== undefined) tickShooterClock();
  const { game, state } = snapshot;
  if (!game || state?.finished || state?.players[state.current].bot || frozen) return;
  if (state?.settings.seconds && clock().phase !== 'running') return;
  const next = addShooterDart(game, dart);
  if (next === game) return;
  cancelTimer(); board.overrideDart(game.current.length - prefix.length, dart);
  set(next);
  if (dart.score === 0) void caller.enqueueTurnSound('miss', () => snapshot.game === next);
  if (snapshot.state?.visitResult.closed) finish(next);
  else { restartShotClock(); notify(); }
}
export function replaceShooterDart(index: number, dart: Dart) {
  if (legCalibration.blocked('shooter')) return;
  const { game, state } = snapshot;
  if (!game || state?.finished || state?.players[state.current].bot || index < 0 || index >= game.current.length || !Number.isInteger(index)) return;
  const darts = [...game.current]; darts[index] = dart;
  cancelTimer(); hold = 'paused';
  if (index < prefix.length || game.current[index].timeout) { board.editManually(); hold = 'manual'; frozen = false; }
  else board.overrideDart(index - prefix.length, dart);
  const next = setShooterVisit(game, darts); set(next);
  recorder.meta('shooter-correction', { index, dart: dart.name });
  if ((board.hasManualInput || prefixManual) && snapshot.state?.visitResult.closed) finish(next);
}
export function undoShooterDart() {
  if (legCalibration.blocked('shooter')) return;
  if (!snapshot.game) return;
  cancelTimer(); caller.cancelPlayer(); bot.pause(); board.editManually(); prefix = []; prefixManual = false; frozen = false; hold = 'manual';
  set(undoShooter(snapshot.game));
}
export function pauseShooter() { cancelTimer(); hold = 'paused'; if (snapshot.state?.players[snapshot.state.current].bot) bot.pause(); notify(); }
export function resumeShooterClock() {
  if (legCalibration.blocked('shooter')) return;
  const { game, state } = snapshot;
  if (!game || !state || state.finished || physicalClock() && board.notice || state.players[state.current].bot) return;
  // Po timeoutu nebo ruční opravě nesmí staré/pozdní šipky přetéct do nového cíle.
  if (frozen || board.phase === 'manual' || board.phase === 'blocked') {
    if (connected && isAutodartsEnabled() && !physicalEmpty) return;
    prefixManual ||= board.hasManualInput;
    prefix = [...game.current]; board.begin(); frozen = false;
  }
  if (state.visitResult.closed) { if (!physicalClock() || physicalEmpty) finish(game); return; }
  hold = 'ready'; cancelTimer();
  if (beginDraw()) drawResume = !!state.settings.seconds;
  else if (state.settings.seconds) countdown = performance.now() + 3000;
  notify(); scheduleTick();
}
export function setShooterBoardConnected(value: boolean) {
  if (connected === value) return;
  const wasPhysical = physicalClock();
  connected = value;
  if (!value) { physicalEmpty = false; if (wasPhysical && !snapshot.state?.players[snapshot.state.current].bot) { cancelTimer(); hold = 'paused'; } }
  if (snapshot.game) notify();
}
export function resetShooterBoardInput(enabled: boolean) {
  cancelTimer(); hold = 'paused'; physicalEmpty = false; prefix = []; prefixManual = false;
  board.resetPhysicalInput(!!snapshot.game?.current.length, enabled);
  if (snapshot.state?.players[snapshot.state.current].bot) { beginDraw(); bot.sync(); }
  if (snapshot.game) notify();
}
export function feedShooterFromBoard(payload: unknown) {
  const frame = readBoardFrame(payload);
  if (frame) physicalEmpty = !frame.darts.length && !frame.takingOut;
  if (legCalibration.blocked('shooter')) { board.handle(payload); return; }
  if (!snapshot.game || snapshot.state?.players[snapshot.state.current].bot) { board.handle(payload); return; }
  if (deadline !== undefined || countdown !== undefined || drawEnd !== undefined) tickShooterClock();
  if (frozen) { board.handle(payload); notify(); return; }
  const previous = snapshot.game;
  const before = snapshot.state!;
  // Časovaná hra bere nové fyzické hody až po odpočtu; opravy už přijatých šipek jsou povolené.
  const gated = (drawEnd !== undefined || !!before.settings.seconds && clock().phase !== 'running') && (frame?.darts.length ?? 0) > previous.current.length - prefix.length;
  if (gated) { cancelTimer(); hold = 'paused'; prefixManual ||= board.hasManualInput; prefix = [...previous.current]; board.handle(payload); board.begin(); notify(); return; }
  const update = board.handle(payload, previous);
  if (board.notice || board.phase === 'takeout' || board.phase === 'blocked') cancelTimer();
  if (update.committed) { finish(previous); return; }
  if (update.game !== previous) {
    // Z jediného snapshotu nelze při losování přijmout více nových šipek: další ještě neměla odhalený cíl.
    const overrun = shooterVariant(before.settings) === 'dart' && (!!before.settings.roulette || before.settings.seconds === 'random') && !before.visitResult.closed
      && (frame?.darts.length ?? 0) > previous.current.length - prefix.length + 1;
    const next = overrun && update.game ? setShooterVisit(update.game, update.game.current.slice(0, previous.current.length + 1)) : update.game;
    set(next);
    if (overrun && next) { cancelTimer(); hold = 'paused'; prefixManual ||= board.hasManualInput; prefix = [...next.current]; board.begin(); }
    else if ((snapshot.game?.current.length ?? 0) > previous.current.length || before.visitResult.closed && !snapshot.state?.visitResult.closed) restartShotClock();
  }
  if (snapshot.state?.visitResult.closed) cancelTimer();
  if (snapshot.game && (board.hasManualInput || prefixManual) && snapshot.state?.visitResult.closed) finish(snapshot.game);
  if (hold === 'ready') beginDraw();
  notify();
}
export const getShooterSnapshot = () => snapshot;
export function subscribeShooter(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export const useShooter = () => useSyncExternalStore(subscribeShooter, getShooterSnapshot);
// Kořen aplikace nepotřebuje překreslení při každém tiknutí časomíry.
export const useShooterGame = () => useSyncExternalStore(subscribeShooter, () => snapshot.game);
