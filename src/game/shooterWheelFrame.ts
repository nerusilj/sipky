import type { ShooterClock } from './shooterStore.ts';
import { SHOOTER_DRAW_REVEAL_MS } from './shooterDraw.ts';

export interface ShooterWheelFrame {
  clock: ShooterClock;
  seconds: number;
  target: number | undefined;
  rotateBoard?: boolean;
  rotationKey?: number;
  timerKey?: string;
}

// Rotace i prstenec běží vlastní animací. Časové snímky potřebují React
// jen při změně viditelného stavu, včetně odhalení a poslední čtvrtiny času.
export function sameShooterWheelFrame(before: ShooterWheelFrame, after: ShooterWheelFrame): boolean {
  if (before.target !== after.target || before.seconds !== after.seconds
    || before.rotateBoard !== after.rotateBoard || before.rotationKey !== after.rotationKey || before.timerKey !== after.timerKey) return false;
  const a = before.clock, b = after.clock;
  if (a.phase !== b.phase || a.drawStage !== b.drawStage
    || a.shotFeedback?.id !== b.shotFeedback?.id || a.shotFeedback?.at !== b.shotFeedback?.at || a.shotFeedback?.hit !== b.shotFeedback?.hit) return false;
  if (b.phase === 'drawing') return (a.remainingMs > SHOOTER_DRAW_REVEAL_MS) === (b.remainingMs > SHOOTER_DRAW_REVEAL_MS);
  if (b.phase === 'running') return Math.ceil(a.remainingMs / 1000) === Math.ceil(b.remainingMs / 1000)
    && (a.remainingMs <= after.seconds * 250) === (b.remainingMs <= after.seconds * 250);
  return a.remainingMs === b.remainingMs;
}
