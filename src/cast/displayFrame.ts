import type { CastSnapshot } from './protocol.ts';
import { shooterShotSeconds } from '../game/shooter.ts';
import { sameShooterWheelFrame } from '../game/shooterWheelFrame.ts';

// Jen malé JSON projekce TV, nikoli celý herní archiv. Přesná rovnost,
// bez serializace a bez uchovávání další kopie dat; hlubší neznámé tvary
// se záměrně znovu vykreslí místo neomezené rekurze.
export function sameDisplayValue(a: unknown, b: unknown, depth = 0): boolean {
  if (Object.is(a, b)) return true;
  if (depth >= 16 || !a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length
    && a.every((value, i) => sameDisplayValue(value, b[i], depth + 1));
  const left = a as Record<string, unknown>, right = b as Record<string, unknown>;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length && keys.every(key => Object.prototype.hasOwnProperty.call(right, key) && sameDisplayValue(left[key], right[key], depth + 1));
}

// Efekty / oslavy vyřizuje receiver zvlášť. Hodiny kola a prstence běží
// přes Web Animations; React potřebuje stejné hranice jako samotné kolo.
export function sameTvDisplay(a: CastSnapshot | undefined, b: CastSnapshot | undefined): boolean {
  if (a === b) return true;
  if (!a || !b || a.boardVisible !== b.boardVisible || a.autodartsEnabled !== b.autodartsEnabled
    || a.autodartsEnabled && !sameDisplayValue(a.boardStatus, b.boardStatus)) return false;
  const before = a.game, after = b.game;
  if (before?.mode !== 'shooter' || after?.mode !== 'shooter') return sameDisplayValue(before, after);
  const { clock: previousClock, ...previousGame } = before;
  const { clock: nextClock, ...nextGame } = after;
  return sameDisplayValue(previousGame, nextGame) && sameShooterWheelFrame(
    { clock: previousClock, seconds: shooterShotSeconds(before.score), target: undefined },
    { clock: nextClock, seconds: shooterShotSeconds(after.score), target: undefined },
  );
}
