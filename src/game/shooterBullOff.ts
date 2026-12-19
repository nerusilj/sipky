import { createGame, deriveState, startFinishBullOff, undo } from './x01.ts';
import type { ShooterGame, ShooterState } from './shooter.ts';

export function applyShooterBullOff(game: ShooterGame, state: ShooterState): ShooterState {
  const tie = game.tieBreak;
  if (!tie || !state.finished || state.winners.length < 2 || tie.players.length !== state.winners.length
    || !tie.players.every((player, i) => player.id === state.players[state.winners[i]].id)) return state;
  const result = deriveState(tie);
  const playerIndex = (index: number) => state.players.findIndex(player => player.id === tie.players[index].id);
  return { ...state, tieBreak: result, current: playerIndex(result.current), target: undefined,
    finished: result.winner !== undefined, winner: result.winner === undefined ? undefined : playerIndex(result.winner),
    winners: result.winner === undefined ? [] : [playerIndex(result.winner)] };
}

export function startShooterBullOffGame(game: ShooterGame, state: ShooterState): ShooterGame {
  if (game.tieBreak || !state.finished || state.settings.finish !== 'rounds' || state.winners.length < 2) return game;
  const players = state.winners.map(index => state.players[index]);
  const tieBreak = startFinishBullOff(createGame({ startScore: 501, doubleOut: true, legsToWin: 1 }, players));
  return { ...game, tieBreak };
}

export function cancelShooterBullOffGame(game: ShooterGame): ShooterGame {
  if (!game.tieBreak) return game;
  const { tieBreak: _tie, ...rest } = game;
  return rest;
}

export function undoShooterBullOff(game: ShooterGame): ShooterGame {
  const tie = game.tieBreak;
  if (!tie) return game;
  if (!tie.current.length && tie.visits.length === 1) return cancelShooterBullOffGame(game);
  return { ...game, tieBreak: undo(tie) };
}
