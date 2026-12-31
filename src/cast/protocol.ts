import type { CricketState } from '../game/cricket.ts';
import { CRICKET_SCORING, CRICKET_VARIANTS } from '../game/cricket.ts';
import { cricketScore } from '../game/cricketPresentation.ts';
import { x01PlayerScore } from '../game/x01Presentation.ts';
import type { X01State } from '../game/x01.ts';
import type { Dart } from '../caller/visitTracker.ts';
import type { BoardPhase } from '../game/boardInput.ts';
import { BOARD_STATUS_TONES } from '../autodarts/boardStatus.ts';
import type { BoardStatusDisplay } from '../autodarts/boardStatus.ts';
import { EFFECT_IDS } from '../effects/effectRules.ts';
import type { ActiveEffect } from '../effects/effects.ts';
import type { ShooterState } from '../game/shooter.ts';
import { shooterDartPoints, shooterHit, shooterMultipliers, shooterRandomSeconds, shooterVariant, validShooterSettings } from '../game/shooter.ts';
import { shooterScore } from '../game/shooterPresentation.ts';
import type { ShooterClock } from '../game/shooterStore.ts';
import { SHOOTER_DRAW_MS, SHOOTER_DRAW_REVEAL_MS } from '../game/shooterDraw.ts';
import { validKillerSettings } from '../game/killer.ts';
import type { KillerState } from '../game/killer.ts';
import { killerScore } from '../game/killerPresentation.ts';

export const CAST_NAMESPACE = 'urn:x-cast:cz.sipky.scoreboard.v1';
export const CAST_PROTOCOL = 1;

export type BullOffDisplay = Pick<X01State, 'players' | 'current' | 'visit' | 'bullOff'>;
export type BullOffResultsDisplay = Pick<X01State, 'players' | 'winner' | 'lastBullOffResult'>;

export function x01Display(state: X01State, resultOpen: boolean, phase?: BoardPhase, busy = false) {
  const last = state.history[state.history.length - 1];
  const bull = state.bullOff;
  const result = resultOpen ? state.lastBullOffResult : undefined;
  const resultHits = result?.rounds.flat() ?? [];
  return {
    mode: 'x01' as const,
    settings: state.settings, leg: result?.leg ?? state.leg, round: state.round,
    finishersNeeded: state.finishersNeeded,
    players: state.order.map(index => x01PlayerScore(state, index)),
    visit: {
      winner: state.winner, lastLegByBullOff: state.lastLegByBullOff, visitResult: state.visitResult,
      history: state.winner !== undefined && last ? [last] : [],
    },
    darts: state.visit,
    bull: bull ? {
      state: { players: state.players, current: state.current, visit: state.visit,
        bullOff: { ...bull, previous: bull.previous.slice(0, 1) } },
      phase, busy,
    } : undefined,
    result: result ? {
      players: state.players, winner: state.winner,
      lastBullOffResult: {
        ...result,
        // Ponech poslední hody i těm, kteří už v závěrečných rozstřelech neházeli.
        rounds: [result.places.flatMap(player => resultHits.filter(hit => hit.player === player).slice(-3))],
      },
    } : undefined,
  };
}

export function cricketDisplay(state: CricketState, current?: Dart[]) {
  const last = state.winner !== undefined ? state.history[state.history.length - 1] : undefined;
  return {
    mode: 'cricket' as const,
    settings: state.settings, leg: state.leg, round: state.round,
    score: cricketScore(state), winner: state.winner,
    darts: state.winner !== undefined ? last?.darts ?? [] : current ?? state.visit,
    marks: last?.marks ?? state.visitResult.marks,
    points: last?.scored ?? state.visitResult.scored,
  };
}

export function shooterDisplay(state: ShooterState, clock: ShooterClock, resultOpen = false, busy = false) {
  const tie = state.tieBreak ? x01Display(state.tieBreak, resultOpen, undefined, busy) : undefined;
  return { mode: 'shooter' as const, settings: state.settings, leg: 1, round: state.round, darts: state.visit, score: shooterScore(state), clock,
    bull: tie?.bull, result: tie?.result };
}

export function killerDisplay(state: KillerState, current?: Dart[]) {
  return { mode: 'killer' as const, settings: state.settings, leg: state.leg, round: state.round,
    darts: state.winner === undefined ? current ?? state.visit : state.visit, score: killerScore(state), result: state.visitResult };
}
function validKillerDisplay(game: ReturnType<typeof killerDisplay>): boolean {
  const { score, result } = game;
  if (!validKillerSettings(game.settings) || !score || !validKillerSettings(score.settings)
    || !['selecting', 'playing'].includes(score.phase) || !Array.isArray(score.players) || score.players.length < 2 || score.players.length > 8
    || !Number.isSafeInteger(game.leg) || game.leg < 1 || !Number.isSafeInteger(game.round) || game.round < 1) return false;
  const count = score.players.length;
  const index = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < count;
  const natural = (n: unknown) => Number.isSafeInteger(n) && (n as number) >= 0;
  const dart = (d: Dart) => !!d && typeof d.name === 'string' && d.name.length <= 40
    && Number.isInteger(d.number) && (d.number >= 0 && d.number <= 20 || d.number === 25)
    && Number.isInteger(d.multiplier) && d.multiplier >= 0 && d.multiplier <= (d.number === 25 ? 2 : 3) && d.score === d.number * d.multiplier;
  if ((game.settings.restoreLives ?? false) !== (score.settings.restoreLives ?? false)
    || Object.keys(game.settings).some(k => k !== 'restoreLives' && game.settings[k as keyof typeof game.settings] !== score.settings[k as keyof typeof score.settings])
    || !score.players.every(p => p && p.player && typeof p.player.id === 'string' && typeof p.player.name === 'string' && typeof p.player.color === 'string'
      && (p.number === null ? score.phase === 'selecting' : Number.isInteger(p.number) && p.number >= 1 && p.number <= 20)
      && natural(p.lives) && p.lives <= game.settings.lives && typeof p.killer === 'boolean'
      && natural(p.legsWon) && natural(p.darts) && natural(p.damage) && natural(p.eliminated)
      && (p.restored === undefined || natural(p.restored)))) return false;
  const numbers = score.players.flatMap(p => p.number === null ? [] : [p.number]);
  if (new Set(numbers).size !== numbers.length || new Set(score.players.map(p => p.player.id)).size !== count
    || (score.winner === undefined ? !index(score.active) || !score.players[score.active!].lives : !index(score.winner) || score.active !== undefined)
    || score.phase === 'selecting' && game.settings.assignment !== 'throw'
    || !Array.isArray(game.darts) || game.darts.length > (score.phase === 'selecting' ? 1 : 3) || !game.darts.every(dart)
    || !result || !index(result.player) || !['selection', 'play'].includes(result.kind)
    || result.kind !== (score.phase === 'selecting' ? 'selection' : 'play')
    || typeof result.activated !== 'boolean' || typeof result.checkout !== 'boolean' || typeof result.closed !== 'boolean'
    || !Array.isArray(result.darts) || result.darts.length > (result.kind === 'selection' ? 1 : 3) || !result.darts.every(dart)
    || !Array.isArray(result.damage) || result.damage.length !== count || !result.damage.every(n => natural(n) && n <= 3)
    || result.damage.reduce((a, b) => a + b, 0) > 3 || !Array.isArray(result.eliminated) || !result.eliminated.every(index)
    || result.restored !== undefined && (!natural(result.restored) || result.restored > Math.min(result.darts.length, game.settings.lives - 1)
      || result.restored > 0 && (!game.settings.restoreLives || result.kind !== 'play' || !score.players[result.player].killer
        || score.players[result.player].lives <= result.restored))
    || result.damage.reduce((a, b) => a + b, 0) + (result.restored ?? 0) > result.darts.length
    || new Set(result.eliminated).size !== result.eliminated.length
    || result.winner !== undefined && !index(result.winner)
    || result.selection !== undefined && (!Number.isInteger(result.selection) || result.selection < 1 || result.selection > 20)
    || result.selectionError !== undefined && !['miss', 'taken'].includes(result.selectionError)) return false;
  return true;
}

function validCricketDisplay(game: ReturnType<typeof cricketDisplay>): boolean {
  const { score, settings } = game;
  if (!score || !Array.isArray(score.players) || score.players.length < 1 || score.players.length > 8
    || !Number.isInteger(settings.legsToWin) || settings.legsToWin < 0 || settings.legsToWin > 5
    || settings.scoring !== undefined && !CRICKET_SCORING.includes(settings.scoring)
    || settings.variant !== undefined && !CRICKET_VARIANTS.includes(settings.variant)
    || score.scoring !== undefined && score.scoring !== (settings.scoring ?? 'standard')) return false;
  // Starší klasický snapshot pole targets ještě neobsahuje.
  if (score.targets === undefined) return (settings.variant ?? 'classic') === 'classic' && (settings.scoring ?? 'standard') === 'standard';
  if (!Array.isArray(score.targets) || score.targets.length !== 7 || score.targets[6] !== 25) return false;
  const visible = score.targets.filter(n => n !== null);
  return new Set(visible).size === visible.length && score.targets.slice(0, 6).every(n =>
    n === null ? settings.variant === 'hidden' : Number.isInteger(n) && n >= 1 && n <= 20);
}

function validShooterDisplay(game: ReturnType<typeof shooterDisplay>): boolean {
  const { score, clock } = game;
  const validTarget = (n: number) => Number.isInteger(n) && (n >= 1 && n <= 20 || n === 25 && (shooterVariant(game.settings) === 'classic' || game.settings.targetVersion === 2));
  if (!validShooterSettings(game.settings) || !score || !validShooterSettings(score.settings) || !Array.isArray(score.players)
    || score.players.length < 1 || score.players.length > 8 || !score.players.every(p => p && typeof p.id === 'string' && typeof p.name === 'string' && typeof p.color === 'string')
    || !Number.isInteger(score.current) || score.current < 0 || score.current >= score.players.length || !Number.isSafeInteger(score.round) || score.round < 1
    || typeof score.finished !== 'boolean' || !Array.isArray(score.winners) || !score.winners.every(i => Number.isInteger(i) && i >= 0 && i < score.players.length)
    || !Array.isArray(score.targets) || score.targets.length !== 3 || !score.targets.every(validTarget)
    || score.target !== undefined && !validTarget(score.target)
    || !Array.isArray(score.visit) || score.visit.length > 3 || !score.visit.every(d => d && typeof d.name === 'string' && Number.isInteger(d.number) && Number.isInteger(d.multiplier) && Number.isFinite(d.score))
    || !Array.isArray(score.hits) || score.hits.length !== score.visit.length || !score.hits.every(h => typeof h === 'boolean')
    || !score.visitResult || !Number.isInteger(score.visitResult.points) || score.visitResult.points < 0 || score.visitResult.points > 12
    || typeof score.visitResult.closed !== 'boolean' || typeof score.visitResult.checkout !== 'boolean') return false;
  for (const values of [score.points, score.attempts, score.dartsThrown]) {
    if (!Array.isArray(values) || values.length !== score.players.length || !values.every(n => Number.isSafeInteger(n) && n >= 0)) return false;
  }
  if (shooterVariant(game.settings) !== shooterVariant(score.settings) || game.settings.finish !== score.settings.finish
    || shooterMultipliers(game.settings) !== shooterMultipliers(score.settings)
    || game.settings.rounds !== score.settings.rounds || game.settings.seconds !== score.settings.seconds
    || game.round !== score.round || score.target !== undefined && score.target !== score.targets[score.visit.length]
    || shooterVariant(game.settings) === 'classic' && !score.targets.every(n => n === score.targets[0])
    || score.visit.some((dart, i) => score.hits[i] !== shooterHit(dart, score.targets[i]))
    || score.visitResult.points !== score.visit.reduce((sum, dart, i) => sum + shooterDartPoints(dart, score.targets[i], score.settings), 0)) return false;
  // Původní snapshot bez hitCounts měl jediný bod za zásah.
  if (score.hitCounts === undefined) {
    if (shooterVariant(game.settings) !== 'dart' || shooterMultipliers(game.settings)) return false;
  } else if (!Array.isArray(score.hitCounts) || score.hitCounts.length !== score.players.length
    || !score.hitCounts.every((n, i) => Number.isSafeInteger(n) && n >= 0 && n <= score.attempts[i] && n <= score.dartsThrown[i])) return false;
  if (score.dartsThrown.some((n, i) => n > score.attempts[i])) return false;
  if (!!game.settings.roulette !== !!score.settings.roulette) return false;
  if (!!game.settings.rotateBoard !== !!score.settings.rotateBoard || game.settings.targetVersion !== score.settings.targetVersion) return false;
  if (!!game.settings.timeFromFirstDart !== !!score.settings.timeFromFirstDart) return false;
  if (game.settings.randomTimeVersion !== score.settings.randomTimeVersion) return false;
  if (score.timeLimits === undefined) {
    if (game.settings.seconds === 'random') return false;
  } else if (!Array.isArray(score.timeLimits) || score.timeLimits.length !== 3
    || !score.timeLimits.every(n => game.settings.seconds === 'random' ? shooterRandomSeconds(game.settings).includes(n) : n === game.settings.seconds)
    || shooterVariant(game.settings) === 'classic' && !score.timeLimits.every(n => n === score.timeLimits[0])) return false;
  if (!validShooterBullOffDisplay(game)) return false;
  return !!clock && ['off', 'announcing', 'feedback', 'drawing', 'ready', 'countdown', 'running', 'paused', 'timeout', 'manual', 'offline', 'takeout', 'finished', 'blocked', 'bot'].includes(clock.phase)
    && (clock.shotFeedback === undefined || !!clock.shotFeedback && Number.isSafeInteger(clock.shotFeedback.id) && clock.shotFeedback.id > 0
      && typeof clock.shotFeedback.hit === 'boolean' && Number.isSafeInteger(clock.shotFeedback.at) && clock.shotFeedback.at > 0)
    && Number.isFinite(clock.remainingMs) && clock.remainingMs >= 0 && clock.remainingMs <= 15000
    && (!['announcing', 'feedback'].includes(clock.phase) || clock.remainingMs === 0)
    && (clock.phase !== 'drawing' || (!!game.settings.roulette || game.settings.seconds === 'random') && clock.remainingMs <= SHOOTER_DRAW_MS
      && (clock.drawStage === 'both' && clock.remainingMs > SHOOTER_DRAW_REVEAL_MS
        || clock.drawStage === 'reveal' && clock.remainingMs <= SHOOTER_DRAW_REVEAL_MS
        || clock.drawStage === 'target' && clock.remainingMs <= 1200
        || clock.drawStage === 'time' && game.settings.seconds === 'random' && clock.remainingMs <= 500));
}

function validShooterBullOffDisplay(game: ReturnType<typeof shooterDisplay>): boolean {
  const { bull, result, score } = game;
  if (!bull && !result) return true;
  if (bull && result || game.settings.finish !== 'rounds') return false;
  const players = bull ? bull.state?.players : result?.players;
  const leaders = score.players.filter((_, i) => score.points[i] === Math.max(...score.points));
  if (!Array.isArray(players) || players.length < 2 || players.length !== leaders.length
    || !players.every((player, i) => player && player.id === leaders[i].id && typeof player.name === 'string' && typeof player.color === 'string')) return false;
  const index = (n: number) => Number.isInteger(n) && n >= 0 && n < players.length;
  const indices = (value: number[]) => Array.isArray(value) && value.every(index) && new Set(value).size === value.length;
  const dart = (d: Dart) => !!d && typeof d.name === 'string' && Number.isInteger(d.number) && Number.isInteger(d.multiplier)
    && Number.isFinite(d.score) && (d.distance === undefined || Number.isFinite(d.distance) && d.distance >= 0)
    && (d.coords === undefined || !!d.coords && Number.isFinite(d.coords.x) && Number.isFinite(d.coords.y));
  const throws = (value: { player: number; dart: Dart }[]) => Array.isArray(value) && value.every(hit => hit && index(hit.player) && dart(hit.dart));
  if (bull) {
    const state = bull.state, round = state.bullOff;
    if (score.finished || typeof bull.busy !== 'boolean' || !index(state.current) || !Array.isArray(state.visit) || state.visit.length > 1 || !state.visit.every(dart)
      || !round || !Number.isSafeInteger(round.round) || round.round < 1 || !indices(round.contenders) || !round.contenders.includes(state.current)
      || !throws(round.throws) || !Array.isArray(round.previous) || !round.previous.every(throws)) return false;
    const ranking = round.ranking;
    return !ranking || indices(ranking.ordered) && Array.isArray(ranking.pending) && ranking.pending.every(indices) && throws(ranking.results);
  }
  const final = result?.lastBullOffResult;
  return !!result && score.finished && index(result.winner!) && !!final && final.leg === 1 && indices(final.places) && final.places.length === players.length
    && Array.isArray(final.closedPlayers) && final.closedPlayers.length === 0 && Array.isArray(final.rounds) && final.rounds.every(throws);
}

export type CastSnapshot = {
  venue: string;
  boardVisible: boolean;
  autodartsEnabled: boolean;
  boardStatus?: BoardStatusDisplay;
  effect?: ActiveEffect;
  lastEffect?: ActiveEffect;
  celebration?: number;
  game?: ReturnType<typeof x01Display> | ReturnType<typeof cricketDisplay> | ReturnType<typeof shooterDisplay> | ReturnType<typeof killerDisplay>;
};

export type CastMessage =
  | { v: typeof CAST_PROTOCOL; type: 'state'; seq: number; snapshot: CastSnapshot }
  | { v: typeof CAST_PROTOCOL; type: 'offline'; seq: number };

export function readCastMessage(data: unknown): CastMessage | undefined {
  if (typeof data !== 'object' || data === null) return;
  const message = data as Partial<CastMessage>;
  if (message.v !== CAST_PROTOCOL || !Number.isSafeInteger(message.seq) || (message.seq ?? 0) < 1) return;
  if (message.type === 'offline') return message as CastMessage;
  if (message.type !== 'state') return;
  const snapshot = message.snapshot;
  if (!snapshot || typeof snapshot.venue !== 'string' || typeof snapshot.boardVisible !== 'boolean'
    || typeof snapshot.autodartsEnabled !== 'boolean') return;
  const boardStatus = snapshot.boardStatus;
  if (boardStatus !== undefined && (!boardStatus || typeof boardStatus.label !== 'string'
    || !BOARD_STATUS_TONES.includes(boardStatus.tone))) return;
  for (const effect of [snapshot.effect, snapshot.lastEffect]) {
    if (effect !== undefined && (!effect || !EFFECT_IDS.includes(effect.id)
      || !Number.isSafeInteger(effect.key) || effect.key < 1)) return;
  }
  if (snapshot.celebration !== undefined
    && (!Number.isSafeInteger(snapshot.celebration) || snapshot.celebration < 0)) return;
  const game = snapshot.game;
  if (game && (!game.settings || !Array.isArray(game.darts) || !Number.isInteger(game.leg) || !Number.isInteger(game.round)
    || (game.mode === 'x01' ? !Array.isArray(game.players) || !game.visit
      : game.mode === 'cricket' ? !validCricketDisplay(game)
      : game.mode === 'shooter' ? !validShooterDisplay(game)
      : game.mode === 'killer' ? !validKillerDisplay(game) : true))) return;
  return message as CastMessage;
}
