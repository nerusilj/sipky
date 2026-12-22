import { useSyncExternalStore } from 'react';
import { matchArchives } from '../statistics/archiveStore.ts';
import { BoardGameInput, readBoardFrame } from './boardInput.ts';
import type { BoardPhase } from './boardInput.ts';
import { addShooterDart, commitShooterVisit, createShooter, deriveShooter, setShooterVisit, shooterBotTarget, shooterDartPoints, shooterMiss, shooterShotSeconds, shooterVariant, undoShooter } from './shooter.ts';
import type { ShooterDart, ShooterGame, ShooterSettings, ShooterState } from './shooter.ts';
import type { Dart, GamePlayer } from './x01.ts';
import { botThrow } from './bots.ts';
import { BotRunner } from './botRunner.ts';
import { caller } from '../caller/caller.ts';
import { playerSpeech } from '../caller/playerSpeech.ts';
import { shooterWheelSound } from '../caller/shooterWheelSound.ts';
import { shooterTimeSound } from '../caller/shooterTimeSound.ts';
import { celebrate } from '../effects/confetti.ts';
import { getCallerVoice, isAutodartsEnabled, isCallerEnabled, isConfettiActive, isSoundEnabled } from '../settings.ts';
import { recorder } from '../recording.ts';
import { legCalibration } from './legCalibration.ts';
import { SHOOTER_DRAW_MS, SHOOTER_DRAW_REVEAL_MS } from './shooterDraw.ts';
import { SHOOTER_SHOT_FEEDBACK_MS } from './shooterShotFeedback.ts';
import type { ShooterShotFeedback } from './shooterShotFeedback.ts';
import { ShooterBullOffController } from './shooterBullOffController.ts';
import { startShooterBullOffGame, cancelShooterBullOffGame } from './shooterBullOff.ts';
import type { BullOffReview, BullThrowChoice } from './x01.ts';

// countdown zůstává pouze pro čtení starších TV snímků; nová hra jej nevysílá.
export type ShooterClockPhase = 'off' | 'announcing' | 'feedback' | 'drawing' | 'ready' | 'countdown' | 'running' | 'paused' | 'timeout' | 'manual' | 'offline' | 'takeout' | 'finished' | 'blocked' | 'bot';
export interface ShooterClock { phase: ShooterClockPhase; remainingMs: number; drawStage?: 'both' | 'reveal' | 'target' | 'time'; shotFeedback?: ShooterShotFeedback }
interface ShooterSnapshot {
  game?: ShooterGame; state?: ShooterState; boardPhase?: BoardPhase; boardNotice?: string;
  clock: ShooterClock; physicalEmpty: boolean; botPaused?: boolean;
  bullOffBusy?: boolean; bullOffResultOpen?: boolean;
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
let pausedByView = false;
// Vědomé Zpět musí přežít automatický návrat pohledu i otevření dialogu.
let botPausedByUndo = false;
let deadline: number | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
let match = 0;
let drawEnd: number | undefined, drawKey: string | undefined, drawResume = false;
const revealedDraws = new Set<string>();
let announcement: Promise<unknown> = Promise.resolve();
let announcing: object | undefined;
let feedback: object | undefined;
let feedbackFinish: ShooterGame | undefined;
let targetCall: object | undefined;
let shotFeedback: ShooterShotFeedback | undefined, shotFeedbackAt = 0, shotFeedbackId = 0;
const bullOff = new ShooterBullOffController(() => snapshot.game?.tieBreak,
  tieBreak => { if (snapshot.game) set({ ...snapshot.game, tieBreak }); }, () => legCalibration.blocked('shooter'));

const bot = new BotRunner(() => {
  const state = snapshot.state;
  if (pausedByView || legCalibration.blocked('shooter') || announcing || feedback || targetCall || drawEnd !== undefined || !state || state.finished || state.tieBreak || !state.players[state.current].bot) return;
  return { id: `${match}:${state.history.length}`, darts: state.visit.length, closed: state.visitResult.closed };
}, () => {
  const { game, state } = snapshot;
  if (game && state?.target) set(addShooterDart(game, botThrow(shooterBotTarget(state), state.players[state.current].bot!)), true);
}, () => { if (snapshot.game) finish(snapshot.game); });

function cancelTimer() { targetCall = undefined; caller.cancelShooterTarget(); shooterWheelSound.stop(); shooterTimeSound.stop(); clearTimeout(timer); timer = undefined; deadline = undefined; drawEnd = undefined; drawKey = undefined; drawResume = false; }
function clock(now = performance.now()): ShooterClock {
  const state = snapshot.state;
  const remainingMs = Math.max(0, (deadline ?? now) - now);
  if (!state) return { phase: 'off', remainingMs: 0 };
  if (state.finished) return { phase: 'finished', remainingMs: 0 };
  if (state.tieBreak) return { phase: bullOff.busy ? 'feedback' : 'off', remainingMs: 0 };
  if (legCalibration.blocked('shooter')) return { phase: 'blocked', remainingMs: 0 };
  if (announcing) return { phase: 'announcing', remainingMs: 0 };
  if (feedback) return { phase: 'feedback', remainingMs: 0 };
  // Během vyslovení cíle stojí kolo v odhalení; čas šipky ještě neběží.
  if (targetCall) return { phase: 'drawing', remainingMs: 0, drawStage: 'reveal' };
  if (drawEnd !== undefined) return { phase: 'drawing', remainingMs: Math.max(0, drawEnd - now), drawStage: drawEnd - now <= SHOOTER_DRAW_REVEAL_MS ? 'reveal' : 'both' };
  if (!state.settings.seconds && hold === 'ready') return { phase: 'off', remainingMs: 0 };
  if (state.players[state.current].bot) return { phase: 'bot', remainingMs: 0 };
  if (frozen) return { phase: 'timeout', remainingMs: 0 };
  if (hold === 'manual') return { phase: 'manual', remainingMs: 0 };
  if ((!connected || !isAutodartsEnabled()) && hold === 'paused') return { phase: 'offline', remainingMs: 0 };
  if (physicalClock() && (board.notice || board.phase === 'blocked')) return { phase: 'blocked', remainingMs: 0 };
  if (hold === 'paused') return { phase: 'paused', remainingMs: 0 };
  if (state.visitResult.closed || physicalClock() && board.phase === 'takeout') return { phase: 'takeout', remainingMs: 0 };
  // Bez zapnuté volby čeká první šipka každého tahu bez časového limitu.
  if (!state.visit.length && !state.settings.timeFromFirstDart) return { phase: 'off', remainingMs: 0 };
  return { phase: deadline !== undefined ? 'running' : 'ready', remainingMs };
}
function notify(now?: number) {
  if (shotFeedback && (now ?? performance.now()) - shotFeedbackAt >= SHOOTER_SHOT_FEEDBACK_MS) shotFeedback = undefined;
  snapshot = { ...snapshot, clock: { ...clock(now), ...(shotFeedback ? { shotFeedback } : {}) }, physicalEmpty,
    boardPhase: snapshot.game?.tieBreak ? bullOff.board.phase : board.phase, boardNotice: snapshot.game?.tieBreak ? bullOff.board.notice : board.notice,
    botPaused: snapshot.game?.tieBreak ? bullOff.botPaused : bot.paused, bullOffBusy: bullOff.busy, bullOffResultOpen: bullOff.resultOpen };
  if (snapshot.clock.phase === 'running' && deadline !== undefined) shooterTimeSound.update(deadline, now);
  else shooterTimeSound.stop();
  listeners.forEach(listener => listener());
}
function set(game?: ShooterGame, soundNewDarts = false, announce?: 'start' | 'player', origin: 'board' | 'manual' | 'bot' | 'unknown' = snapshot.state?.players[snapshot.state.current]?.bot ? 'bot' : board.hasManualInput ? 'manual' : 'unknown') {
  const before = snapshot.state;
  const state = game ? deriveShooter(game) : undefined;
  matchArchives.shooter.capture(game, origin, { shooter: state });
  snapshot = { ...snapshot, game, state };
  // Bránu hlášení nastavíme ještě před prvním pokusem spustit los.
  if (announce) announcePlayer(announce === 'start');
  if (soundNewDarts && before && state && before.history.length === state.history.length) {
    const identity = match;
    const sounds: Promise<void>[] = [];
    for (let i = before.visit.length; i < state.visit.length; i++) {
      const dart = state.visit[i];
      if (!dart.skipped && !dart.timeout) {
        shotFeedback = { id: ++shotFeedbackId, hit: state.hits[i], at: Date.now() };
        shotFeedbackAt = performance.now();
      }
      if (!dart.skipped) sounds.push(caller.enqueueTurnSound(dart.timeout ? 'shooterTimeout' : shooterDartPoints(dart, state.targets[i], state.settings) > 0 ? 'shooterHit' : 'miss', () => match === identity && !!snapshot.game));
    }
    if (sounds.length && isSoundEnabled()) {
      cancelTimer();
      const token = {}; feedback = token;
      void Promise.allSettled(sounds).then(() => {
        if (feedback !== token) return;
        feedback = undefined;
        const pending = feedbackFinish; feedbackFinish = undefined;
        if (hold === 'ready') {
          if (pending && snapshot.game === pending) { finish(pending); return; }
          if (!beginDraw()) restartShotClock();
        }
        notify(); bot.sync();
      });
    }
  }
  if (!beginDraw() && state && state.history.length !== before?.history.length && canRunClock()) {
    restartShotClock();
  }
  notify(); bot.sync();
  if (state?.finished && !before?.finished && isConfettiActive()) celebrate();
}
function scheduleTick() {
  clearTimeout(timer);
  if (deadline === undefined && drawEnd === undefined) return;
  timer = setTimeout(() => { timer = undefined; tickShooterClock(); scheduleTick(); }, 100);
}
// Monotónní čas, společný pro příjem šipek a odpočet. Parametr umožňuje přesně ověřit hranici limitu.
export function tickShooterClock(now = performance.now()) {
  if (drawEnd !== undefined && now >= drawEnd) {
    shooterWheelSound.stop();
    const ended = drawEnd, resume = drawResume;
    if (drawKey) revealedDraws.add(drawKey);
    drawEnd = undefined; drawKey = undefined; drawResume = false;
    if (!announceDrawTarget(resume) && resume && canRunClock()) deadline = ended + shooterShotSeconds(snapshot.state!) * 1000;
    bot.waitFor(announcement); bot.sync();
  }
  if (deadline !== undefined && now >= deadline && snapshot.game && !snapshot.state?.visitResult.closed) {
    cancelTimer(); frozen = true;
    set(addShooterDart(snapshot.game, shooterMiss('timeout')), true);
    recorder.meta('shooter-timeout', { visit: snapshot.game?.visits.length, attempt: snapshot.game?.current.length });
  } else notify(now);
}
function stopClock() { cancelTimer(); }
function announceDrawTarget(resume: boolean): boolean {
  const target = snapshot.state?.target;
  if (target === undefined || !isSoundEnabled() || !isCallerEnabled()) return false;
  const token = {}; targetCall = token;
  const valid = () => targetCall === token && !!snapshot.game && !snapshot.state?.finished;
  const completed = () => {
    if (targetCall !== token) return;
    targetCall = undefined;
    if (resume && canRunClock()) restartShotClock();
    notify(); scheduleTick(); bot.sync();
  };
  void caller.enqueueShooterTarget(target, valid).then(completed, completed);
  return true;
}
function physicalClock() { return connected && isAutodartsEnabled() && board.phase !== 'manual'; }
function canRunClock() {
  const state = snapshot.state;
  return !announcing && !feedback && !targetCall && !!state && !state.tieBreak && shooterShotSeconds(state) > 0 && !state.finished && !state.visitResult.closed && hold === 'ready' && !frozen
    && !legCalibration.blocked('shooter') && (!physicalClock() || !board.notice && board.phase !== 'blocked' && board.phase !== 'takeout') && !state.players[state.current].bot;
}
function beginDraw(): boolean {
  const state = snapshot.state;
  if (hold !== 'ready' || announcing || feedback || targetCall || !state || state.finished || state.tieBreak || state.visitResult.closed || frozen || legCalibration.blocked('shooter') || board.notice || board.phase === 'blocked') return false;
  if (!state.settings.roulette && state.settings.seconds !== 'random') return false;
  const key = shooterVariant(state.settings) === 'classic' ? `round:${state.round}` : `shot:${state.history.length}:${state.visit.length}`;
  if (revealedDraws.has(key) || drawKey === key) return false;
  cancelTimer(); drawKey = key;
  const startedAt = performance.now();
  drawEnd = startedAt + SHOOTER_DRAW_MS;
  shooterWheelSound.start(startedAt);
  drawResume = canRunClock();
  scheduleTick();
  return true;
}
function restartShotClock() {
  if (targetCall) return;
  if (drawEnd !== undefined) { drawResume = canRunClock(); scheduleTick(); return; }
  if (!canRunClock()) { cancelTimer(); return; }
  deadline = performance.now() + shooterShotSeconds(snapshot.state!) * 1000;
  scheduleTick();
}
function announcePlayer(start = false) {
  if (legCalibration.blocked('shooter')) return;
  caller.cancelPlayer();
  const state = snapshot.state;
  if (!state || state.finished) return;
  const identity = state.history.length, players = state.players;
  const valid = () => snapshot.state?.players === players && snapshot.state.history.length === identity && !snapshot.state.finished && !snapshot.state.visit.length;
  if (!isSoundEnabled() || !isCallerEnabled()) { announcing = undefined; announcement = Promise.resolve(); return; }
  const token = {}; announcing = token;
  announcement = caller.enqueuePlayer(state.players[state.current].bot ? undefined : state.players[state.current].name, valid, start);
  const completed = () => {
    if (announcing !== token) return;
    announcing = undefined;
    if (hold === 'ready' && !beginDraw()) restartShotClock();
    notify(); bot.sync();
  };
  void announcement.then(completed, completed);
}
export function startShooter(settings: ShooterSettings, players: GamePlayer[], seed?: number) {
  const game = createShooter(settings, players, seed);
  endShooter(); match++; prefix = []; prefixManual = false; frozen = false; hold = 'ready'; board.begin();
  matchArchives.shooter.begin(game);
  if (game.settings.roulette || game.settings.seconds === 'random') shooterWheelSound.prepare();
  if (game.settings.seconds) shooterTimeSound.prepare();
  legCalibration.prepare('shooter', 1, () => { board.begin(); announcePlayer(true); beginDraw(); notify(); bot.sync(); });
  set(game, false, 'start');
  players.filter(p => !p.bot).forEach(p => { void playerSpeech.prepare(p.name, getCallerVoice()); });
  recorder.meta('shooter-start', { settings: game.settings, seed: game.seed, players: players.map(p => p.name) });
}
export function endShooter() {
  bullOff.stop();
  shotFeedback = undefined;
  legCalibration.cancel('shooter');
  stopClock(); bot.reset();
  announcing = undefined; feedback = undefined; feedbackFinish = undefined;
  if (snapshot.game) { caller.stop(); recorder.meta('shooter-end', { winners: snapshot.state?.winners }); }
  prefix = []; prefixManual = false; frozen = false; hold = 'ready'; pausedByView = false; botPausedByUndo = false; revealedDraws.clear(); announcement = Promise.resolve(); set();
}
export const hasShooter = () => !!snapshot.game;
export const isShooterRunning = () => !!snapshot.state && !snapshot.state.finished;
export function rematchShooter() {
  if (snapshot.game) { const { settings, players } = snapshot.game; startShooter(settings, [...players.slice(1), players[0]]); }
}
function finish(game: ShooterGame, resume = false) {
  // Fyzické vytažení může přijít pod dialogem nebo v Nastavení.
  // Dokončený tah podržíme do výslovného návratu z viditelné hry.
  if (pausedByView && !resume) return;
  if (resume) { pausedByView = false; hold = 'ready'; }
  if (feedback) { feedbackFinish = game; return; }
  cancelTimer(); bot.reset(); caller.cancelPlayer();
  const next = commitShooterVisit(game);
  if (next === game) return;
  prefix = []; prefixManual = false; frozen = false; hold = 'ready'; botPausedByUndo = false; board.begin(); set(next, false, 'player');
  const visit = snapshot.state?.history.at(-1);
  if (visit) recorder.meta('shooter-visit', { ...visit, darts: visit.darts.map(d => ({ name: d.name, timeout: d.timeout, skipped: d.skipped })) });
}
export function nextShooterPlayer() {
  if (legCalibration.blocked('shooter')) return;
  if (snapshot.game?.tieBreak) { botPausedByUndo = false; bullOff.next(); notify(); return; }
  if (snapshot.state?.players[snapshot.state.current].bot) { if (bot.paused) { botPausedByUndo = false; pausedByView = false; hold = 'ready'; beginDraw(); bot.resume(); notify(); } return; }
  if (snapshot.game && (!physicalClock() || physicalEmpty)) finish(snapshot.game, true);
}
export function enterShooterDart(dart: Dart) {
  if (legCalibration.blocked('shooter')) return;
  if (snapshot.game?.tieBreak) return;
  if (deadline !== undefined || drawEnd !== undefined) tickShooterClock();
  const { game, state } = snapshot;
  if (!game || state?.finished || state?.players[state.current].bot || frozen || announcing || feedback || targetCall) return;
  if ((state?.settings.seconds || state?.settings.roulette) && !['off', 'running'].includes(clock().phase)) return;
  const next = addShooterDart(game, dart);
  if (next === game) return;
  cancelTimer(); board.overrideDart(game.current.length - prefix.length, dart);
  set(next, true);
  if (snapshot.state?.visitResult.closed) finish(next);
  else { restartShotClock(); notify(); }
}
export function replaceShooterDart(index: number, dart: Dart) {
  if (legCalibration.blocked('shooter')) return;
  const { game, state } = snapshot;
  if (!game || state?.finished || state?.players[state.current].bot || index < 0 || index >= game.current.length || !Number.isInteger(index)) return;
  shotFeedback = undefined;
  const darts = [...game.current]; darts[index] = dart;
  feedbackFinish = undefined;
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
  botPausedByUndo = true;
  if (snapshot.game.tieBreak) {
    const next = undoShooter(snapshot.game); bullOff.stop(); bullOff.board.begin(); set(next); bullOff.pause(); notify(); return;
  }
  shotFeedback = undefined;
  feedbackFinish = undefined;
  cancelTimer(); caller.cancelPlayer(); bot.pause(); board.editManually(); prefix = []; prefixManual = false; frozen = false; hold = 'manual';
  set(undoShooter(snapshot.game));
}
export function pauseShooter() { pausedByView = true; if (snapshot.game?.tieBreak) bullOff.pause(); shotFeedback = undefined; cancelTimer(); hold = 'paused'; if (snapshot.state?.players[snapshot.state.current].bot) bot.pause(); notify(); }
export function resumeShooterClock() {
  if (legCalibration.blocked('shooter')) return;
  const { game, state } = snapshot;
  if (!game || !state || state.finished || physicalClock() && board.notice || state.players[state.current].bot) return;
  pausedByView = false;
  // Po timeoutu nebo ruční opravě nesmí staré/pozdní šipky přetéct do nového cíle.
  if (frozen || board.phase === 'manual' || board.phase === 'blocked') {
    if (connected && isAutodartsEnabled() && !physicalEmpty) return;
    prefixManual ||= board.hasManualInput;
    prefix = [...game.current]; board.begin(); frozen = false;
  }
  if (announcing || feedback || targetCall) { hold = 'ready'; if (state.visitResult.closed) finish(game); notify(); return; }
  if (state.visitResult.closed) { if (!physicalClock() || physicalEmpty) finish(game, true); return; }
  hold = 'ready'; cancelTimer();
  if (beginDraw()) drawResume = canRunClock();
  else restartShotClock();
  notify(); scheduleTick();
}
// Volá pouze viditelná herní obrazovka, když není otevřený dialog ani oprava hodu.
// Obnova nadále respektuje hlasatele, zvuky, kalibraci a vyprázdnění fyzického terče.
export function continueShooterAutomatically() {
  const state = snapshot.state;
  if (botPausedByUndo && (state?.tieBreak ? state.tieBreak.players[state.tieBreak.current].bot : state?.players[state.current].bot)) return;
  if (state?.tieBreak) { pausedByView = false; if (connected && isAutodartsEnabled() || state.tieBreak.players[state.tieBreak.current].bot) bullOff.resume(); return; }
  if (!state || state.finished || board.notice || legCalibration.blocked('shooter')) return;
  const phase = clock().phase;
  if (state.players[state.current].bot) {
    if (phase !== 'bot' || !bot.paused) return;
    pausedByView = false; hold = 'ready'; beginDraw(); bot.resume(); notify();
  } else if (['ready', 'paused', 'timeout', 'manual', 'offline'].includes(phase)) resumeShooterClock();
}
export function setShooterBoardConnected(value: boolean) {
  if (connected === value) return;
  const wasPhysical = physicalClock();
  connected = value;
  if (!value && snapshot.game?.tieBreak) bullOff.pause();
  if (!value) { physicalEmpty = false; if (wasPhysical && !snapshot.state?.players[snapshot.state.current].bot) { cancelTimer(); hold = 'paused'; } }
  if (snapshot.game) notify();
}
export function resetShooterBoardInput(enabled: boolean) {
  bullOff.reset(enabled);
  cancelTimer(); hold = 'paused'; physicalEmpty = false; prefix = []; prefixManual = false;
  board.resetPhysicalInput(!!snapshot.game?.current.length, enabled);
  if (snapshot.state?.players[snapshot.state.current].bot) { beginDraw(); bot.sync(); }
  if (snapshot.game) notify();
}
export function feedShooterFromBoard(payload: unknown) {
  const frame = readBoardFrame(payload);
  if (frame) physicalEmpty = !frame.darts.length && !frame.takingOut;
  bullOff.feed(payload, isAutodartsEnabled());
  if (snapshot.game?.tieBreak) { board.handle(payload); notify(); return; }
  if (legCalibration.blocked('shooter')) { board.handle(payload); return; }
  if (!snapshot.game || snapshot.state?.players[snapshot.state.current].bot) { board.handle(payload); return; }
  if (deadline !== undefined || drawEnd !== undefined) tickShooterClock();
  if (frozen) { board.handle(payload); notify(); return; }
  const previous = snapshot.game;
  const before = snapshot.state!;
  // Nový fyzický hod čeká na odhalení cíle; opravy už přijatých šipek jsou povolené.
  const gated = (announcing || feedback || targetCall || drawEnd !== undefined || !!(before.settings.seconds || before.settings.roulette) && !['off', 'running'].includes(clock().phase)) && (frame?.darts.length ?? 0) > previous.current.length - prefix.length;
  if (gated) { cancelTimer(); hold = 'paused'; prefixManual ||= board.hasManualInput; prefix = [...previous.current]; board.handle(payload); board.begin(); notify(); return; }
  const update = board.handle(payload, previous);
  if (board.notice || board.phase === 'takeout' || board.phase === 'blocked') cancelTimer();
  if (update.committed) { finish(previous); return; }
  if (update.game !== previous) {
    // Z jediného snapshotu nelze při losování přijmout více nových šipek: další ještě neměla odhalený cíl.
    const overrun = shooterVariant(before.settings) === 'dart' && (!!before.settings.roulette || before.settings.seconds === 'random') && !before.visitResult.closed
      && (frame?.darts.length ?? 0) > previous.current.length - prefix.length + 1;
    const next = overrun && update.game ? setShooterVisit(update.game, update.game.current.slice(0, previous.current.length + 1)) : update.game;
    set(next, true, undefined, 'board');
    if (overrun && next) { cancelTimer(); hold = 'paused'; prefixManual ||= board.hasManualInput; prefix = [...next.current]; board.begin(); }
    else if ((snapshot.game?.current.length ?? 0) > previous.current.length || before.visitResult.closed && !snapshot.state?.visitResult.closed) restartShotClock();
  }
  if (snapshot.state?.visitResult.closed) cancelTimer();
  if (snapshot.game && (board.hasManualInput || prefixManual) && snapshot.state?.visitResult.closed) finish(snapshot.game);
  if (hold === 'ready') beginDraw();
  notify();
}
export const getShooterSnapshot = () => snapshot;
export function startShooterBullOff(): boolean {
  const { game, state } = snapshot;
  if (!game || !state || legCalibration.blocked('shooter') || feedback) return false;
  const next = startShooterBullOffGame(game, state); if (next === game) return false;
  cancelTimer(); bot.reset(); caller.stop(); shotFeedback = undefined; set(next); bullOff.begin(); notify();
  recorder.meta('shooter-bulloff-start', { players: next.tieBreak!.players.map(player => player.name) });
  return true;
}
export function cancelShooterBullOff() {
  const game = snapshot.game; if (!game?.tieBreak) return;
  bullOff.stop(); set(cancelShooterBullOffGame(game)); recorder.meta('shooter-bulloff-cancel');
}
export function markShooterBullOffMiss() { bullOff.miss(); notify(); }
export function correctShooterBullOffThrow(player: number, round: number, choice: BullThrowChoice) { return bullOff.correct(player, round, choice); }
export function continueAfterShooterBullOff(review?: BullOffReview) { bullOff.review(review); notify(); }
export function subscribeShooter(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export const useShooter = () => useSyncExternalStore(subscribeShooter, getShooterSnapshot);
// Kořen aplikace nepotřebuje překreslení při každém tiknutí časomíry.
export const useShooterGame = () => useSyncExternalStore(subscribeShooter, () => snapshot.game);
