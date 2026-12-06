import type { ShooterState } from './shooter.ts';
import { shooterRandomSeconds, shooterVariant } from './shooter.ts';

export function shooterScore(state: ShooterState) {
  const { settings, players, round, current, points, hitCounts, attempts, dartsThrown, visit, targets, timeLimits, hits, target, visitResult, finished, winners } = state;
  return { settings, players, round, current, points, hitCounts, attempts, dartsThrown, visit, targets, timeLimits, hits, target, visitResult, finished, winners };
}
export type ShooterScore = ReturnType<typeof shooterScore>;
export const shooterLengthText = (settings: ShooterScore['settings']) => settings.finish === 'race' ? 'První na 15 bodů' : `${settings.rounds} kol`;
export const shooterVariantText = (settings: ShooterScore['settings']) => shooterVariant(settings) === 'classic' ? 'Klasický' : 'Nový cíl po šipce';
export const shooterTimeText = (settings: ShooterScore['settings']) => settings.seconds === 'random' ? `Náhodný čas ${shooterRandomSeconds(settings).join(' / ')} s` : settings.seconds ? `${settings.seconds} s na šipku` : 'Bez časového limitu';
export const shooterRulesText = (settings: ShooterScore['settings']) => shooterVariant(settings) === 'classic'
  ? 'Jeden společný cíl na celé kolo všech hráčů, tři šipky na hráče. Losují se čísla 1–20 a BULL. Single / double / triple cíle dávají 1 / 2 / 3 body. Při cíli BULL dává vnější střed 2 a vnitřní 4 body.'
  : 'Losují se čísla 1–20. Single, double i triple správného čísla platí za 1 bod. Po každé šipce se cíl změní, i při minutí. Hráči se střídají po třech pokusech.';
