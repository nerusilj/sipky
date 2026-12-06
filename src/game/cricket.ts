import type { Dart, GamePlayer } from './x01.ts';
import { DARTS_PER_VISIT } from './x01.ts';

export const CRICKET_TARGETS = [20, 19, 18, 17, 16, 15, 25] as const;
export const CRICKET_SCORING = ['standard', 'cutThroat', 'noScore'] as const;
export const CRICKET_VARIANTS = ['classic', 'low', 'random', 'hidden'] as const;
export type CricketScoring = typeof CRICKET_SCORING[number];
export type CricketVariant = typeof CRICKET_VARIANTS[number];
// Nepřítomné volby zachovávají pravidla starších her a sestav.
export interface CricketSettings { legsToWin: number; scoring?: CricketScoring; variant?: CricketVariant }
export type ResolvedCricketSettings = Required<CricketSettings>;
export function resolveCricketSettings(settings: CricketSettings): ResolvedCricketSettings {
  return { legsToWin: settings.legsToWin, scoring: settings.scoring ?? 'standard', variant: settings.variant ?? 'classic' };
}
export interface CricketGame { settings: CricketSettings; players: GamePlayer[]; visits: Dart[][]; current: Dart[]; randomSeed?: number }
export interface CricketVisit { player: number; leg: number; round: number; darts: Dart[]; marks: number; scored: number; pointsByPlayer: number[]; checkout: boolean; closed: boolean; winner?: number }
export interface CricketState {
  settings: ResolvedCricketSettings; players: GamePlayer[]; leg: number; round: number; order: number[]; current: number;
  targets: number[]; revealed: boolean[]; searched: number[];
  marks: number[][]; points: number[]; legsWon: number[]; history: CricketVisit[];
  visit: Dart[]; visitResult: { marks: number; scored: number; pointsByPlayer: number[]; checkout: boolean; closed: boolean; winner?: number };
  winner?: number; lastLegWinner?: number;
}

export function createCricket(settings: CricketSettings, players: GamePlayer[], random: () => number = Math.random): CricketGame {
  if (!Number.isInteger(settings.legsToWin) || settings.legsToWin < 0 || settings.legsToWin > 5) throw new Error('Neplatný počet legů.');
  if (!players.length || players.length > 8 || new Set(players.map(player => player.id)).size !== players.length) throw new Error('Vyberte jednoho až osm různých hráčů.');
  const resolved = resolveCricketSettings(settings);
  if (!CRICKET_SCORING.includes(resolved.scoring) || !CRICKET_VARIANTS.includes(resolved.variant)) throw new Error('Neplatná pravidla Cricketu.');
  return { settings: resolved, players: [...players], visits: [], current: [], randomSeed: Math.floor(random() * 0x100000000) >>> 0 };
}

// Losování je čistá funkce seedu zápasu a legu. Oprava, Zpět ani přepočet jej nemění.
function legTargets(settings: ResolvedCricketSettings, seed: number, leg: number): number[] {
  if (settings.variant === 'classic') return [...CRICKET_TARGETS];
  if (settings.variant === 'low') return [6, 5, 4, 3, 2, 1, 25];
  let value = (seed ^ Math.imul(leg, 0x9e3779b9)) >>> 0;
  const numbers = Array.from({ length: 20 }, (_, i) => i + 1);
  for (let i = numbers.length - 1; i > 0; i--) {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    const j = Math.floor(value / 0x100000000 * (i + 1));
    [numbers[i], numbers[j]] = [numbers[j], numbers[i]];
  }
  const targets = numbers.slice(0, 6);
  // Skryté řádky nejsou seřazené podle hodnoty, aby poloha neprozrazovala číslo.
  return [...(settings.variant === 'hidden' ? targets : targets.sort((a, b) => b - a)), 25];
}

export function deriveCricket(game: CricketGame): CricketState {
  const { players } = game, settings = resolveCricketSettings(game.settings);
  const freshMarks = () => players.map(() => Array<number>(7).fill(0));
  const freshRevealed = () => Array.from({ length: 7 }, (_, i) => settings.variant !== 'hidden' || i === 6);
  const closedOrder: number[] = [];
  const state: CricketState = {
    settings, players, leg: 1, round: 1, order: players.map((_, i) => i), current: 0,
    targets: legTargets(settings, game.randomSeed ?? 0, 1), revealed: freshRevealed(), searched: [],
    marks: freshMarks(), points: players.map(() => 0), legsWon: players.map(() => 0), history: [], visit: [],
    visitResult: { marks: 0, scored: 0, pointsByPlayer: players.map(() => 0), checkout: false, closed: false },
  };
  const play = (input: readonly Dart[]): CricketVisit => {
    const player = state.current;
    const result: CricketVisit = { player, leg: state.leg, round: state.round, darts: [], marks: 0, scored: 0, pointsByPlayer: players.map(() => 0), checkout: false, closed: false };
    for (const dart of input.slice(0, DARTS_PER_VISIT)) {
      result.darts.push(dart);
      const target = state.targets.indexOf(dart.number);
      const valid = !dart.bouncer && dart.score > 0 && Number.isInteger(dart.multiplier)
        && dart.multiplier >= 1 && dart.multiplier <= (dart.number === 25 ? 2 : 3);
      if (valid && dart.number >= 1 && dart.number <= 20 && !state.searched.includes(dart.number)) state.searched.push(dart.number);
      if (target >= 0 && valid) state.revealed[target] = true;
      if (target >= 0 && valid && !state.marks.every(marks => marks[target] === 3)) {
        const before = state.marks[player][target];
        const closing = Math.min(3 - before, dart.multiplier);
        state.marks[player][target] += closing;
        const recipients = players.flatMap((_, i) => i !== player && state.marks[i][target] < 3 ? [i] : []);
        const scoring = settings.scoring !== 'noScore' && recipients.length > 0;
        result.marks += scoring ? dart.multiplier : closing;
        if (scoring) {
          const scored = (dart.multiplier - closing) * state.targets[target];
          for (const recipient of settings.scoring === 'cutThroat' ? recipients : [player]) {
            state.points[recipient] += scored; result.pointsByPlayer[recipient] += scored; result.scored += scored;
          }
        }
      }
      if (state.marks[player].every(marks => marks === 3) && !closedOrder.includes(player)) closedOrder.push(player);
      // V Cut Throat může bodující soupeř zajistit vítězství již zavřenému hráči.
      // Při současné shodě rozhoduje, kdo zavřel všechna čísla dříve.
      const winner = closedOrder.find(index => settings.scoring === 'noScore' || state.points.every(points => settings.scoring === 'cutThroat' ? points >= state.points[index] : points <= state.points[index]));
      if (winner !== undefined) {
        result.checkout = true; result.winner = winner; break;
      }
    }
    result.closed = result.checkout || result.darts.length >= DARTS_PER_VISIT;
    return result;
  };
  for (const input of game.visits) {
    if (state.winner !== undefined) break;
    const record = play(input);
    state.history.push(record);
    if (record.checkout) {
      const winner = record.winner!;
      state.legsWon[winner]++;
      state.lastLegWinner = winner;
      if (settings.legsToWin > 0 && state.legsWon[winner] >= settings.legsToWin) { state.winner = winner; break; }
      state.leg++; state.round = 1;
      closedOrder.length = 0;
      state.targets = legTargets(settings, game.randomSeed ?? 0, state.leg); state.revealed = freshRevealed(); state.searched = [];
      state.order = [...state.order.slice(1), state.order[0]];
      state.current = state.order[0]; state.marks = freshMarks(); state.points = players.map(() => 0);
    } else {
      const index = state.order.indexOf(state.current) + 1;
      state.current = state.order[index % state.order.length];
      if (index === state.order.length) state.round++;
    }
  }
  if (state.winner === undefined) {
    const live = play(game.current); state.visit = live.darts; state.visitResult = live;
  }
  return state;
}

export function addCricketDart(game: CricketGame, dart: Dart): CricketGame {
  const state = deriveCricket(game);
  if (state.winner !== undefined || state.visitResult.closed) return game;
  return { ...game, current: [...game.current, dart] };
}
export function setCricketVisit(game: CricketGame, darts: readonly Dart[]): CricketGame {
  if (deriveCricket(game).winner !== undefined) return game;
  return { ...game, current: darts.slice(0, DARTS_PER_VISIT) };
}
export function commitCricketVisit(game: CricketGame): CricketGame {
  const state = deriveCricket(game);
  if (state.winner !== undefined) return game;
  return { ...game, visits: [...game.visits, state.visit], current: [] };
}
export function undoCricket(game: CricketGame): CricketGame {
  if (game.current.length) return { ...game, current: game.current.slice(0, -1) };
  if (!game.visits.length) return game;
  return { ...game, visits: game.visits.slice(0, -1), current: game.visits.at(-1)!.slice(0, -1) };
}
export function cricketTotals(state: CricketState, player: number, leg?: number) {
  const totals = state.history.filter(visit => leg === undefined || visit.leg === leg).reduce((sum, visit) => ({
    marks: sum.marks + (visit.player === player ? visit.marks : 0), points: sum.points + visit.pointsByPlayer[player],
    darts: sum.darts + (visit.player === player ? visit.checkout ? visit.darts.length : 3 : 0),
  }), { marks: 0, points: 0, darts: 0 });
  if (state.winner === undefined && (leg === undefined || state.leg === leg)) {
    totals.points += state.visitResult.pointsByPlayer[player];
    if (state.current === player) { totals.marks += state.visitResult.marks; totals.darts += state.visit.length; }
  }
  return { ...totals, mpr: totals.darts ? totals.marks / totals.darts * 3 : 0 };
}
