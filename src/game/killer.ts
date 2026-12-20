import { makeDart } from './x01.ts';
import type { Dart, GamePlayer } from './x01.ts';

export const KILLER_VARIANTS = ['easy', 'classic', 'double'] as const;
export type KillerVariant = typeof KILLER_VARIANTS[number];
export interface KillerSettings { variant: KillerVariant; lives: 3 | 5 | 7; assignment: 'random' | 'throw'; legsToWin: number; restoreLives?: boolean }
export const DEFAULT_KILLER_SETTINGS: KillerSettings = { variant: 'classic', lives: 3, assignment: 'random', legsToWin: 1, restoreLives: false };
export interface KillerGame { settings: KillerSettings; players: GamePlayer[]; seed: number; visits: Dart[][]; current: Dart[] }
export interface KillerVisit {
  player: number; leg: number; round: number; kind: 'selection' | 'play'; darts: Dart[];
  activated: boolean; damage: number[]; eliminated: number[]; restored?: number;
  selection?: number; selectionError?: 'miss' | 'taken'; checkout: boolean; closed: boolean; winner?: number;
}
export interface KillerState {
  settings: KillerSettings; players: GamePlayer[]; leg: number; round: number; order: number[]; current: number;
  phase: 'selecting' | 'playing'; numbers: (number | null)[]; lives: number[]; killers: boolean[];
  legsWon: number[]; history: KillerVisit[]; visit: Dart[]; visitResult: KillerVisit; winner?: number; lastLegWinner?: number;
}

export function validKillerSettings(value: unknown): value is KillerSettings {
  const s = value as Partial<KillerSettings> | null;
  return !!s && KILLER_VARIANTS.includes(s.variant!) && [3, 5, 7].includes(s.lives!)
    && (s.assignment === 'random' || s.assignment === 'throw')
    && (s.restoreLives === undefined || typeof s.restoreLives === 'boolean')
    && Number.isInteger(s.legsToWin) && s.legsToWin! >= 0 && s.legsToWin! <= 5;
}
export function createKiller(settings: KillerSettings, players: GamePlayer[], seed = Math.floor(Math.random() * 0x100000000)): KillerGame {
  if (!validKillerSettings(settings)) throw new Error('Neplatná pravidla Killeru.');
  if (players.length < 2 || players.length > 8 || new Set(players.map(p => p.id)).size !== players.length) throw new Error('Vyberte dva až osm různých hráčů.');
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new Error('Neplatný los hry.');
  return { settings: { ...settings }, players: [...players], seed, visits: [], current: [] };
}

// Los je stabilní pro celý leg, včetně oprav, serializace a návratu přes hranici legu.
export function killerNumbers(seed: number, leg: number, count: number): number[] {
  let value = (seed ^ Math.imul(leg, 0x9e3779b9)) >>> 0;
  const pool = Array.from({ length: 20 }, (_, i) => i + 1);
  for (let i = pool.length - 1; i > 0; i--) {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    const j = Math.floor(value / 0x100000000 * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}
function validNumberDart(dart: Dart): boolean {
  return !dart.bouncer && Number.isInteger(dart.number) && dart.number >= 1 && dart.number <= 20
    && [1, 2, 3].includes(dart.multiplier) && dart.score === dart.number * dart.multiplier;
}

export function deriveKiller(game: KillerGame): KillerState {
  const { settings, players } = game;
  const numbers = (leg: number): (number | null)[] => settings.assignment === 'random' ? killerNumbers(game.seed, leg, players.length) : players.map(() => null);
  const emptyVisit = (state: Pick<KillerState, 'current' | 'leg' | 'round' | 'phase'>): KillerVisit => ({
    player: state.current, leg: state.leg, round: state.round, kind: state.phase === 'selecting' ? 'selection' : 'play',
    darts: [], activated: false, damage: players.map(() => 0), eliminated: [], checkout: false, closed: false,
  });
  const initial = { current: 0, leg: 1, round: 1, phase: settings.assignment === 'throw' ? 'selecting' as const : 'playing' as const };
  const state: KillerState = {
    ...initial, settings, players, order: players.map((_, i) => i), numbers: numbers(1),
    lives: players.map(() => settings.lives), killers: players.map(() => false), legsWon: players.map(() => 0),
    history: [], visit: [], visitResult: emptyVisit(initial),
  };
  const play = (input: readonly Dart[]): KillerVisit => {
    const record = emptyVisit(state), player = state.current;
    if (state.phase === 'selecting') {
      const dart = input[0];
      if (dart) {
        record.darts.push(dart); record.closed = true;
        if (!validNumberDart(dart)) record.selectionError = 'miss';
        else if (state.numbers.includes(dart.number)) record.selectionError = 'taken';
        else { state.numbers[player] = dart.number; record.selection = dart.number; }
      }
      return record;
    }
    for (const dart of input.slice(0, 3)) {
      record.darts.push(dart);
      if (!validNumberDart(dart)) continue;
      const ownHit = dart.number === state.numbers[player] && (settings.variant === 'easy' || dart.multiplier === 2);
      if (!state.killers[player]) {
        if (ownHit) {
          state.killers[player] = true; record.activated = true;
        }
      } else if (settings.restoreLives && ownHit && state.lives[player] > 0 && state.lives[player] < settings.lives) {
        state.lives[player]++; record.restored = (record.restored ?? 0) + 1;
      } else {
        const victim = state.numbers.indexOf(dart.number);
        if (victim >= 0 && victim !== player && state.lives[victim] > 0 && (settings.variant !== 'double' || dart.multiplier === 2)) {
          state.lives[victim]--; record.damage[victim]++;
          if (!state.lives[victim]) record.eliminated.push(victim);
          const alive = state.order.filter(i => state.lives[i] > 0);
          if (alive.length === 1) { record.checkout = true; record.winner = alive[0]; break; }
        }
      }
    }
    record.closed = record.checkout || record.darts.length === 3;
    return record;
  };
  for (const darts of game.visits) {
    const record = play(darts); state.history.push(record);
    if (record.kind === 'selection') {
      if (record.selection !== undefined) {
        if (state.numbers.every(n => n !== null)) { state.phase = 'playing'; state.current = state.order[0]; }
        else state.current = state.order.find(i => state.numbers[i] === null)!;
      }
    } else if (record.checkout) {
      const winner = record.winner!;
      state.legsWon[winner]++; state.lastLegWinner = winner;
      if (settings.legsToWin > 0 && state.legsWon[winner] >= settings.legsToWin) {
        state.winner = winner; state.visit = record.darts; state.visitResult = record; return state;
      }
      state.leg++; state.round = 1; state.order = [...state.order.slice(1), state.order[0]]; state.current = state.order[0];
      state.phase = settings.assignment === 'throw' ? 'selecting' : 'playing'; state.numbers = numbers(state.leg);
      state.lives = players.map(() => settings.lives); state.killers = players.map(() => false);
    } else {
      const from = state.order.indexOf(state.current);
      for (let offset = 1; offset <= state.order.length; offset++) {
        const index = (from + offset) % state.order.length, next = state.order[index];
        if (state.lives[next] > 0) { state.current = next; if (index <= from) state.round++; break; }
      }
    }
  }
  state.visitResult = play(game.current); state.visit = state.visitResult.darts;
  return state;
}

export function addKillerDart(game: KillerGame, dart: Dart): KillerGame {
  const state = deriveKiller(game);
  return state.winner !== undefined || state.visitResult.closed ? game : { ...game, current: [...game.current, dart] };
}
export function setKillerVisit(game: KillerGame, darts: readonly Dart[]): KillerGame {
  const state = deriveKiller(game);
  return state.winner !== undefined ? game : { ...game, current: darts.slice(0, state.phase === 'selecting' ? 1 : 3) };
}
export function commitKillerVisit(game: KillerGame): KillerGame {
  const state = deriveKiller(game);
  // Výběr čísla nelze přeskočit prázdným kolem.
  if (state.winner !== undefined || state.phase === 'selecting' && !state.visit.length) return game;
  return { ...game, visits: [...game.visits, state.visit], current: [] };
}
export function undoKiller(game: KillerGame): KillerGame {
  if (game.current.length) return { ...game, current: game.current.slice(0, -1) };
  return game.visits.length ? { ...game, visits: game.visits.slice(0, -1), current: game.visits.at(-1)!.slice(0, -1) } : game;
}
export function killerTotals(state: KillerState, player: number) {
  const visits = state.history.filter(v => v.kind === 'play' && v.player === player);
  if (state.winner === undefined && state.visitResult.kind === 'play' && state.current === player) visits.push(state.visitResult);
  return visits.reduce((sum, visit) => ({
    darts: sum.darts + visit.darts.length, damage: sum.damage + visit.damage.reduce((a, b) => a + b, 0),
    eliminated: sum.eliminated + visit.eliminated.length, restored: sum.restored + (visit.restored ?? 0),
  }), { darts: 0, damage: 0, eliminated: 0, restored: 0 });
}

export function killerBotTarget(state: KillerState): Dart {
  if (state.phase === 'selecting') return makeDart(Array.from({ length: 20 }, (_, i) => i + 1).find(n => !state.numbers.includes(n))!, 1);
  if (!state.killers[state.current]) return makeDart(state.numbers[state.current]!, state.settings.variant === 'easy' ? 1 : 2);
  if (state.settings.restoreLives && state.lives[state.current] === 1) return makeDart(state.numbers[state.current]!, state.settings.variant === 'easy' ? 1 : 2);
  const victims = state.order.filter(i => i !== state.current && state.lives[i] > 0)
    .sort((a, b) => state.lives[a] - state.lives[b] || Number(state.killers[b]) - Number(state.killers[a]));
  return makeDart(state.numbers[victims[0]]!, state.settings.variant === 'double' ? 2 : 1);
}
