import { useSyncExternalStore } from 'react';
import { matchArchives } from '../statistics/archiveStore.ts';
import { BoardGameInput } from './boardInput.ts';
import type { BoardPhase } from './boardInput.ts';
import { addKillerDart, commitKillerVisit, createKiller, deriveKiller, killerBotTarget, setKillerVisit, undoKiller } from './killer.ts';
import type { KillerGame, KillerSettings, KillerState } from './killer.ts';
import type { Dart, GamePlayer } from './x01.ts';
import { botThrow } from './bots.ts';
import { BotRunner } from './botRunner.ts';
import { legCalibration } from './legCalibration.ts';
import { VisitCompletion } from './visitCompletion.ts';
import type { CompletionStage } from './visitCompletion.ts';
import { caller } from '../caller/caller.ts';
import { playerSpeech } from '../caller/playerSpeech.ts';
import { celebrate } from '../effects/confetti.ts';
import { getCallerVoice, isConfettiActive } from '../settings.ts';
import { recorder } from '../recording.ts';

interface KillerSnapshot { game?: KillerGame; state?: KillerState; boardPhase?: BoardPhase; boardNotice?: string; completing?: CompletionStage; botPaused?: boolean }
const board = new BoardGameInput<KillerGame>({ commit: commitKillerVisit, setVisit: setKillerVisit, status: deriveKiller });
const completion = new VisitCompletion();
const listeners = new Set<() => void>();
const buffered: unknown[] = [];
let stage: CompletionStage | undefined;
let automaticCompletion = false;
let matchId = 0;
let snapshot: KillerSnapshot = {};
const bot = new BotRunner(() => {
  const state = snapshot.state;
  if (legCalibration.blocked('killer') || !state || state.winner !== undefined || !state.players[state.current].bot || completion.active) return;
  return { id: `${matchId}:${state.leg}:${state.current}:${state.history.length}`, darts: state.visit.length, closed: state.visitResult.closed };
}, () => {
  const { game, state } = snapshot;
  if (!game || !state) return;
  caller.cancelPlayer();
  const next = addKillerDart(game, botThrow(killerBotTarget(state), state.players[state.current].bot!));
  set(next); miss(next, next.current.at(-1)!);
}, () => { if (snapshot.game) finish(snapshot.game); });

function set(game?: KillerGame, origin: 'board' | 'manual' | 'bot' | 'unknown' = snapshot.state?.players[snapshot.state.current]?.bot ? 'bot' : board.hasManualInput ? 'manual' : 'unknown') {
  const before = snapshot.state, state = game ? deriveKiller(game) : undefined;
  matchArchives.killer.capture(game, origin, { killer: state });
  snapshot = game ? { game, state, boardPhase: board.phase, boardNotice: board.notice, completing: stage, botPaused: bot.paused } : {};
  listeners.forEach(listener => listener()); bot.sync();
  if (state?.winner === undefined && state?.visitResult.checkout && before && before.players === state.players
    && (!before.visitResult.checkout || before.leg !== state.leg || before.history.length !== state.history.length)
    && isConfettiActive()) celebrate();
}
function cancelCompletion() {
  bot.reset(); caller.cancelPlayer(); completion.cancel(); stage = undefined; automaticCompletion = false;
  buffered.splice(0).forEach(payload => board.handle(payload));
}
export function startKiller(settings: KillerSettings, players: GamePlayer[], seed?: number) {
  const game = createKiller(settings, players, seed);
  matchArchives.killer.begin(game);
  legCalibration.cancel('killer');
  cancelCompletion(); matchId++; board.begin(); prepareLeg(1, true); set(game);
  players.filter(p => !p.bot).forEach(p => { void playerSpeech.prepare(p.name, getCallerVoice()); });
  announcePlayer(true);
  recorder.meta('killer-start', { settings: game.settings, seed: game.seed, players: players.map(p => p.name) });
}
export function endKiller() {
  legCalibration.cancel('killer');
  cancelCompletion();
  if (snapshot.game) { caller.stop(); recorder.meta('killer-end', { winner: snapshot.state?.winner ?? null }); }
  set();
}
export const hasKiller = () => !!snapshot.game;
export const isKillerRunning = () => !!snapshot.state && snapshot.state.winner === undefined;
export function rematchKiller() {
  if (snapshot.game) { const { settings, players } = snapshot.game; startKiller(settings, [...players.slice(1), players[0]]); }
}
function miss(game: KillerGame, dart: Dart) { if (dart.score === 0) void caller.enqueueTurnSound('miss', () => snapshot.game === game); }
function finishManualVisit(game: KillerGame) {
  if (board.hasManualInput && deriveKiller(game).visitResult.closed) finish(game, true);
}
function finish(game: KillerGame, automatic = false) {
  const next = commitKillerVisit(game); if (next === game || completion.active) return;
  automaticCompletion = automatic;
  caller.cancelPlayer();
  completion.run(async valid => {
    const record = deriveKiller(game).visitResult;
    if (valid() && record.kind === 'play') await caller.handle({ kind: 'visit', darts: record.darts, total: record.damage.reduce((a, b) => a + b, 0) }, false);
  }, () => {
    stage = undefined; automaticCompletion = false; bot.reset();
    if (automatic) buffered.splice(0).forEach(payload => board.handle(payload));
    board.begin();
    const after = deriveKiller(next);
    if (after.winner === undefined && after.leg > deriveKiller(game).leg) prepareLeg(after.leg);
    set(next);
    const record = snapshot.state?.history.at(-1);
    if (record) recorder.meta(record.kind === 'selection' ? 'killer-selection' : 'killer-visit', { ...record, darts: record.darts.map(d => d.name) });
    buffered.splice(0).forEach(feedKillerFromBoard); announcePlayer();
  }, value => { stage = value; set(game); });
}
export function enterKillerDart(dart: Dart) {
  if (legCalibration.blocked('killer')) return;
  const { game, state } = snapshot;
  if (!game || completion.active || state?.players[state.current].bot) return;
  const next = addKillerDart(game, dart); if (next === game) return;
  caller.cancelPlayer(); board.overrideDart(game.current.length, dart); set(next); miss(next, dart);
  finishManualVisit(next);
}
export function replaceKillerDart(index: number, dart: Dart) {
  if (legCalibration.blocked('killer')) return;
  const { game, state } = snapshot;
  if (!game || completion.active && !automaticCompletion || state?.winner !== undefined || state?.players[state.current].bot || !Number.isInteger(index) || index < 0 || index >= game.current.length) return;
  if (completion.active) cancelCompletion();
  const darts = [...game.current]; darts[index] = dart;
  caller.cancelPlayer(); board.overrideDart(index, dart); const next = setKillerVisit(game, darts); set(next); miss(next, dart);
  finishManualVisit(next);
  recorder.meta('killer-correction', { index, dart: dart.name });
}
export function nextKillerPlayer() {
  if (legCalibration.blocked('killer')) return;
  if (snapshot.state?.players[snapshot.state.current].bot && snapshot.state.winner === undefined) {
    if (bot.paused) { bot.resume(); set(snapshot.game); } return;
  }
  if (snapshot.game && !completion.active) finish(snapshot.game);
}
export function undoKillerDart() {
  if (legCalibration.blocked('killer')) return;
  cancelCompletion();
  if (snapshot.game) { board.editManually(); bot.pause(); set(undoKiller(snapshot.game)); }
}
export function feedKillerFromBoard(payload: unknown) {
  if (legCalibration.blocked('killer')) { board.handle(payload); return; }
  if (snapshot.state?.players[snapshot.state.current].bot && snapshot.state.winner === undefined) { board.handle(payload); return; }
  if (completion.active) {
    if (payload && typeof payload === 'object' && 'type' in payload && payload.type === 'state') buffered.push(payload);
    return;
  }
  const previous = snapshot.game?.current.length ?? 0;
  const update = board.handle(payload, snapshot.game);
  if (!snapshot.game) return;
  if (update.committed) { finish(snapshot.game); return; }
  if (update.game !== snapshot.game || snapshot.boardPhase !== board.phase || snapshot.boardNotice !== board.notice) set(update.game, 'board');
  if (snapshot.game && snapshot.game.current.length > previous) miss(snapshot.game, snapshot.game.current.at(-1)!);
  if (snapshot.game) finishManualVisit(snapshot.game);
}
export function resetKillerBoardInput(enabled: boolean) {
  buffered.length = 0; board.resetPhysicalInput(!!snapshot.game?.current.length, enabled);
  if (snapshot.game) set(snapshot.game);
}
function announcePlayer(start = false) {
  if (legCalibration.blocked('killer')) return;
  caller.cancelPlayer(); const state = snapshot.state;
  if (!state || state.winner !== undefined || state.visit.length || completion.active) return;
  const { players, current, leg } = state, visits = state.history.length;
  bot.waitFor(caller.enqueuePlayer(players[current].bot ? undefined : players[current].name, () => {
    const next = snapshot.state;
    return !!next && next.players === players && next.current === current && next.leg === leg && next.history.length === visits
      && next.winner === undefined && !next.visit.length && !completion.active;
  }, start));
}
function prepareLeg(leg: number, start = false) {
  legCalibration.prepare('killer', leg, () => { board.begin(); set(snapshot.game); announcePlayer(start); });
}
export const getKillerSnapshot = () => snapshot;
export function subscribeKiller(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export const useKiller = () => useSyncExternalStore(subscribeKiller, getKillerSnapshot);
