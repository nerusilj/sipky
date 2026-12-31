import type { ShooterState } from './shooter.ts';
import { shooterMultipliers, shooterRandomSeconds, shooterVariant } from './shooter.ts';
import type { ShooterClock } from './shooterStore.ts';
import { SHOOTER_DRAW_REVEAL_MS } from './shooterDraw.ts';

const scores = new WeakMap<ShooterState, ShooterScore>();
export function shooterScore(state: ShooterState): ShooterScore {
  const cached = scores.get(state);
  if (cached) return cached;
  const { settings, players, round, current, points, hitCounts, attempts, dartsThrown, visit, targets, timeLimits, hits, target, visitResult, finished, winners } = state;
  const score = { settings, players, round, current, points, hitCounts, attempts, dartsThrown, visit, targets, timeLimits, hits, target, visitResult, finished, winners };
  scores.set(state, score);
  return score;
}
export type ShooterScore = Pick<ShooterState, 'settings'|'players'|'round'|'current'|'points'|'hitCounts'|'attempts'|'dartsThrown'|'visit'|'targets'|'timeLimits'|'hits'|'target'|'visitResult'|'finished'|'winners'>;
// Během zvuku / po třetí šipce držíme právě dohraný cíl, ne cíl budoucí šipky.
export function shooterWheelTarget(score: ShooterScore, phase: ShooterClock['phase']): number | undefined {
  if (phase === 'announcing') return undefined;
  return phase === 'feedback' || score.visitResult.closed || score.finished
    ? score.targets[Math.max(0, score.visit.length - 1)] : score.target;
}

/** Úzký přehled nesmí prozradit los před odhalením ani přepnout cíl během zvuku. */
export function shooterCompactTarget(score: ShooterScore, clock: ShooterClock): number | undefined {
  if (clock.phase === 'drawing' && clock.drawStage !== 'reveal' && clock.remainingMs > SHOOTER_DRAW_REVEAL_MS) return undefined;
  return shooterWheelTarget(score, clock.phase);
}
export const shooterLengthText = (settings: ShooterScore['settings']) => settings.finish === 'race' ? 'První na 15 bodů' : `${settings.rounds} kol`;
export const shooterVariantText = (settings: ShooterScore['settings']) => shooterVariant(settings) === 'classic' ? 'Klasický' : 'Nový cíl po šipce';
export const shooterTimeText = (settings: ShooterScore['settings']) => !settings.seconds ? 'Bez časového limitu'
  : `${settings.seconds === 'random' ? `Náhodný čas ${settings.randomTimeVersion === 3 ? '3–10' : shooterRandomSeconds(settings).join(' / ')} s` : `${settings.seconds} s na šipku`}${settings.timeFromFirstDart ? ' · od první šipky' : ''}`;
export function shooterRulesText(settings: ShooterScore['settings']): string {
  const classic = shooterVariant(settings) === 'classic';
  const bull = classic || settings.targetVersion === 2;
  const scoring = shooterMultipliers(settings)
    ? `Single / double / triple cíle dávají 1 / 2 / 3 body.${bull ? ' Při cíli BULL dává vnější střed 2 a vnitřní 4 body.' : ''}`
    : `Single, double i triple správného čísla${bull ? ' a oba středy při cíli BULL' : ''} platí za 1 bod.`;
  return classic
    ? `Jeden společný cíl na celé kolo všech hráčů, tři šipky na hráče. Losují se čísla 1–20 a BULL. ${scoring}`
    : `Losují se čísla 1–20${bull ? ' a BULL se stejnou šancí' : ''}. ${scoring} Po každé šipce se cíl změní, i při minutí. Hráči se střídají po třech pokusech.`;
}
