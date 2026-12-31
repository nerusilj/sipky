import { makeDart } from './x01.ts';
import type { Dart, GamePlayer } from './x01.ts';
import type { X01Game, X01State } from './x01.ts';
import { applyShooterBullOff, undoShooterBullOff } from './shooterBullOff.ts';

export const SHOOTER_ROUNDS = [5, 6, 9, 10, 12, 15, 20, 25] as const;
export const SHOOTER_SECONDS = [3, 4, 5, 6, 7, 8, 9, 10] as const;
// 15 s zůstává platných pouze pro čtení starších herních záznamů.
export interface ShooterSettings { variant?: 'classic' | 'dart'; multipliers?: boolean; finish: 'rounds' | 'race'; rounds: (typeof SHOOTER_ROUNDS)[number]; seconds: 0 | (typeof SHOOTER_SECONDS)[number] | 15 | 'random'; roulette?: boolean; randomTimeVersion?: 2 | 3; targetVersion?: 2; rotateBoard?: boolean; timeFromFirstDart?: boolean }
export const DEFAULT_SHOOTER_SETTINGS: ShooterSettings = { variant: 'classic', multipliers: true, finish: 'rounds', rounds: 15, seconds: 0, roulette: true, randomTimeVersion: 3, targetVersion: 2, rotateBoard: false, timeFromFirstDart: false };
export const SHOOTER_RANDOM_SECONDS = SHOOTER_SECONDS;
const VERSION_2_RANDOM_SECONDS = [3, 5, 8] as const;
const LEGACY_RANDOM_SECONDS = [5, 8, 10, 15] as const;
export const shooterRandomSeconds = (settings: ShooterSettings): readonly number[] => settings.randomTimeVersion === 3 ? SHOOTER_RANDOM_SECONDS : settings.randomTimeVersion === 2 ? VERSION_2_RANDOM_SECONDS : LEGACY_RANDOM_SECONDS;
// Starší uložené hry a sestavy zachovají původní pravidla.
export const shooterVariant = (settings: ShooterSettings) => settings.variant ?? 'dart';
// Chybějící volba ve starých herních záznamech zachovává tehdejší bodování.
export const shooterMultipliers = (settings: ShooterSettings): boolean => settings.multipliers ?? shooterVariant(settings) === 'classic';
export interface ShooterDart extends Dart { timeout?: true; skipped?: true }
export interface ShooterGame { settings: ShooterSettings; players: GamePlayer[]; seed: number; visits: ShooterDart[][]; current: ShooterDart[]; tieBreak?: X01Game }
export interface ShooterVisit { player: number; round: number; darts: ShooterDart[]; targets: number[]; timeLimits: number[]; hits: boolean[]; points: number }
export interface ShooterState {
  settings: ShooterSettings; players: GamePlayer[]; round: number; current: number;
  points: number[]; hitCounts: number[]; attempts: number[]; dartsThrown: number[]; history: ShooterVisit[];
  visit: ShooterDart[]; targets: number[]; timeLimits: number[]; hits: boolean[]; target?: number;
  visitResult: { points: number; closed: boolean; checkout: boolean };
  finished: boolean; winners: number[]; winner?: number;
  tieBreak?: X01State;
}

export function validShooterSettings(value: unknown): value is ShooterSettings {
  const s = value as Partial<ShooterSettings> | null;
  return !!s && (s.finish === 'rounds' || s.finish === 'race')
    && (s.variant === undefined || s.variant === 'classic' || s.variant === 'dart')
    && (s.multipliers === undefined || typeof s.multipliers === 'boolean')
    && SHOOTER_ROUNDS.some(rounds => rounds === s.rounds) && [0, ...SHOOTER_SECONDS, 15, 'random'].includes(s.seconds!)
    && (s.roulette === undefined || typeof s.roulette === 'boolean')
    && (s.targetVersion === undefined || s.targetVersion === 2)
    && (s.rotateBoard === undefined || typeof s.rotateBoard === 'boolean')
    && (s.timeFromFirstDart === undefined || typeof s.timeFromFirstDart === 'boolean')
    && (s.randomTimeVersion === undefined || s.randomTimeVersion === 2 || s.randomTimeVersion === 3);
}

export function createShooter(settings: ShooterSettings, players: GamePlayer[], seed = Math.floor(Math.random() * 0x100000000)): ShooterGame {
  if (!validShooterSettings(settings)) throw new Error('Neplatná pravidla Shooteru.');
  if (!players.length || players.length > 8 || new Set(players.map(p => p.id)).size !== players.length) throw new Error('Vyberte jednoho až osm různých hráčů.');
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new Error('Neplatný los hry.');
  return { settings: { ...settings, variant: shooterVariant(settings) }, players: [...players], seed, visits: [], current: [] };
}

// Los je součást záznamu. Replay, oprava šipky ani Zpět nikdy nepřelosují ukázané cíle.
export function shooterTargets(seed: number, visit: number, includeBull = false): number[] {
  if (includeBull) return [0, 1, 2].map(dart => shooterRoundTarget(seed, visit * 3 + dart));
  let value = seed >>> 0, previous = 0;
  const result: number[] = [];
  for (let i = 0; i < (visit + 1) * 3; i++) {
    value = (value + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(value ^ value >>> 15, value | 1);
    mixed ^= mixed + Math.imul(mixed ^ mixed >>> 7, mixed | 61);
    const random = ((mixed ^ mixed >>> 14) >>> 0) / 0x100000000;
    const choice = 1 + Math.floor(random * (previous ? 19 : 20));
    const target = previous && choice >= previous ? choice + 1 : choice;
    previous = target;
    if (i >= visit * 3) result.push(target);
  }
  return result;
}

// Klasický Shooter: společný cíl na celé kolo všech hráčů, včetně středu.
export function shooterRoundTarget(seed: number, round: number): number {
  let value = seed >>> 0, previous = -1;
  for (let i = 0; i <= round; i++) {
    value = (value + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(value ^ value >>> 15, value | 1);
    mixed ^= mixed + Math.imul(mixed ^ mixed >>> 7, mixed | 61);
    const random = ((mixed ^ mixed >>> 14) >>> 0) / 0x100000000;
    let choice = Math.floor(random * (previous < 0 ? 21 : 20));
    if (previous >= 0 && choice >= previous) choice++;
    previous = choice;
  }
  return previous === 20 ? 25 : previous + 1;
}
export function shooterVisitTargets(game: ShooterGame, visit: number): number[] {
  return shooterVariant(game.settings) === 'classic'
    ? Array(3).fill(shooterRoundTarget(game.seed, Math.floor(visit / game.players.length)))
    : shooterTargets(game.seed, visit, game.settings.targetVersion === 2);
}
// Nezávislý deterministický los času; nemění dosavadní posloupnost cílů.
export function shooterVisitTimeLimits(game: ShooterGame, visit: number): number[] {
  if (game.settings.seconds !== 'random') return Array(3).fill(game.settings.seconds);
  const classic = shooterVariant(game.settings) === 'classic';
  return [0, 1, 2].map(dart => {
    const index = classic ? Math.floor(visit / game.players.length) : visit * 3 + dart;
    let value = (game.seed ^ 0x9e3779b9) + Math.imul(index + 1, 0x6d2b79f5);
    value = Math.imul(value ^ value >>> 16, 0x21f0aaad);
    value = Math.imul(value ^ value >>> 15, 0x735a2d97);
    const choices = shooterRandomSeconds(game.settings);
    return choices[((value ^ value >>> 15) >>> 0) % choices.length];
  });
}
export const shooterShotSeconds = (state: Pick<ShooterState, 'settings' | 'timeLimits' | 'visit'>): number =>
  !state.visit.length && !state.settings.timeFromFirstDart ? 0 : state.timeLimits?.[Math.min(state.visit.length, 2)] ?? (typeof state.settings.seconds === 'number' ? state.settings.seconds : 0);
export const shooterTargetLabel = (target: number) => target === 25 ? 'BULL' : String(target);

export const shooterMiss = (reason?: 'timeout' | 'skipped'): ShooterDart => ({ ...makeDart(0, 0), ...(reason ? { [reason]: true as const } : {}) });
export const shooterDartLabel = (dart: ShooterDart) => dart.timeout ? 'ČAS' : dart.skipped ? '—' : dart.name === 'M' ? 'MIMO' : dart.name;
export function shooterHit(dart: ShooterDart, target: number): boolean {
  return !dart.timeout && !dart.skipped && !dart.bouncer && dart.number === target
    && (target === 25 ? [1, 2] : [1, 2, 3]).includes(dart.multiplier) && dart.score === target * dart.multiplier;
}
export function shooterDartPoints(dart: ShooterDart, target: number, settings: ShooterSettings): number {
  if (!shooterHit(dart, target)) return 0;
  return shooterMultipliers(settings) ? dart.multiplier * (target === 25 ? 2 : 1) : 1;
}
export function shooterBotTarget(state: ShooterState): Dart {
  const target = state.target ?? 20;
  return makeDart(target, shooterMultipliers(state.settings) ? target === 25 ? 2 : 3 : 1);
}

export function deriveShooter(game: ShooterGame): ShooterState {
  const { players, settings } = game;
  const state: ShooterState = {
    settings, players, round: 1, current: 0, points: players.map(() => 0), hitCounts: players.map(() => 0), attempts: players.map(() => 0),
    dartsThrown: players.map(() => 0), history: [], visit: [], targets: [], timeLimits: [], hits: [],
    visitResult: { points: 0, closed: false, checkout: false }, finished: false, winners: [],
  };
  const play = (darts: readonly ShooterDart[], index: number): ShooterVisit => {
    const targets = shooterVisitTargets(game, index);
    const record: ShooterVisit = { player: state.current, round: state.round, darts: [], targets, timeLimits: shooterVisitTimeLimits(game, index), hits: [], points: 0 };
    for (const dart of darts.slice(0, 3)) {
      const hit = shooterHit(dart, targets[record.darts.length]);
      const points = shooterDartPoints(dart, targets[record.darts.length], settings);
      record.darts.push(dart); record.hits.push(hit); record.points += points;
      state.points[state.current] += points; state.hitCounts[state.current] += Number(hit); state.attempts[state.current]++;
      if (!dart.timeout && !dart.skipped) state.dartsThrown[state.current]++;
      if (settings.finish === 'race' && state.points[state.current] >= 15) break;
    }
    return record;
  };
  for (const darts of game.visits) {
    const record = play(darts, state.history.length);
    state.history.push(record);
    const raceWon = settings.finish === 'race' && state.points[state.current] >= 15;
    if (raceWon || settings.finish === 'rounds' && state.history.length >= settings.rounds * players.length) {
      state.finished = true;
      const high = Math.max(...state.points);
      state.winners = raceWon ? [state.current] : state.points.flatMap((points, i) => points === high ? [i] : []);
      state.winner = state.winners[0];
      state.visit = record.darts; state.targets = record.targets; state.timeLimits = record.timeLimits; state.hits = record.hits;
      state.visitResult = { points: record.points, closed: true, checkout: raceWon };
      return applyShooterBullOff(game, state);
    }
    state.current = state.history.length % players.length;
    state.round = Math.floor(state.history.length / players.length) + 1;
  }
  const live = play(game.current, state.history.length);
  const checkout = settings.finish === 'race' && state.points[state.current] >= 15;
  state.visit = live.darts; state.targets = live.targets; state.timeLimits = live.timeLimits; state.hits = live.hits;
  state.visitResult = { points: live.points, closed: checkout || live.darts.length === 3, checkout };
  state.target = state.visitResult.closed ? undefined : live.targets[live.darts.length];
  return state;
}

export function setShooterVisit(game: ShooterGame, darts: readonly ShooterDart[]): ShooterGame {
  if (game.tieBreak || deriveShooter(game).finished) return game;
  return { ...game, current: darts.slice(0, 3) };
}
export function addShooterDart(game: ShooterGame, dart: ShooterDart): ShooterGame {
  const state = deriveShooter(game);
  return state.finished || state.visitResult.closed ? game : setShooterVisit(game, [...game.current, dart]);
}
export function commitShooterVisit(game: ShooterGame): ShooterGame {
  if (game.tieBreak) return game;
  const state = deriveShooter(game);
  if (state.finished) return game;
  const darts = [...state.visit];
  if (!state.visitResult.checkout) while (darts.length < 3) darts.push(shooterMiss('skipped'));
  return { ...game, visits: [...game.visits, darts], current: [] };
}
export function undoShooter(game: ShooterGame): ShooterGame {
  if (game.tieBreak) return undoShooterBullOff(game);
  if (game.current.length) return { ...game, current: game.current.slice(0, -1) };
  return game.visits.length ? { ...game, visits: game.visits.slice(0, -1), current: game.visits.at(-1)!.slice(0, -1) } : game;
}
