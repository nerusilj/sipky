import type { ShooterState } from './shooter.ts';
import { shooterRandomSeconds, shooterVariant } from './shooter.ts';
import type { ShooterClock } from './shooterStore.ts';

export function shooterScore(state: ShooterState) {
  const { settings, players, round, current, points, hitCounts, attempts, dartsThrown, visit, targets, timeLimits, hits, target, visitResult, finished, winners } = state;
  return { settings, players, round, current, points, hitCounts, attempts, dartsThrown, visit, targets, timeLimits, hits, target, visitResult, finished, winners };
}
export type ShooterScore = ReturnType<typeof shooterScore>;
// Během zvuku / po třetí šipce držíme právě dohraný cíl, ne cíl budoucí šipky.
export function shooterWheelTarget(score: ShooterScore, phase: ShooterClock['phase']): number | undefined {
  if (phase === 'announcing') return undefined;
  return phase === 'feedback' || score.visitResult.closed || score.finished
    ? score.targets[Math.max(0, score.visit.length - 1)] : score.target;
}
export const shooterLengthText = (settings: ShooterScore['settings']) => settings.finish === 'race' ? 'První na 15 bodů' : `${settings.rounds} kol`;
export const shooterVariantText = (settings: ShooterScore['settings']) => shooterVariant(settings) === 'classic' ? 'Klasický' : 'Nový cíl po šipce';
export const shooterTimeText = (settings: ShooterScore['settings']) => !settings.seconds ? 'Bez časového limitu'
  : `${settings.seconds === 'random' ? `Náhodný čas ${settings.randomTimeVersion === 3 ? '3–10' : shooterRandomSeconds(settings).join(' / ')} s` : `${settings.seconds} s na šipku`}${settings.timeFromFirstDart ? ' · od první šipky' : ''}`;
export const shooterRulesText = (settings: ShooterScore['settings']) => shooterVariant(settings) === 'classic'
  ? 'Jeden společný cíl na celé kolo všech hráčů, tři šipky na hráče. Losují se čísla 1–20 a BULL. Single / double / triple cíle dávají 1 / 2 / 3 body. Při cíli BULL dává vnější střed 2 a vnitřní 4 body.'
  : `${settings.targetVersion === 2 ? 'Losují se čísla 1–20 a BULL se stejnou šancí. Single, double i triple správného čísla a oba středy při cíli BULL platí za 1 bod.' : 'Losují se čísla 1–20. Single, double i triple správného čísla platí za 1 bod.'} Po každé šipce se cíl změní, i při minutí. Hráči se střídají po třech pokusech.`;
