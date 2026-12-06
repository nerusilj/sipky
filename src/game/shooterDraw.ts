import { BOARD_NUMBERS } from './dartboardGeometry.ts';

export const SHOOTER_DRAW_SPIN_MS = 1200;
export const SHOOTER_DRAW_REVEAL_MS = 400;
export const SHOOTER_DRAW_MS = SHOOTER_DRAW_SPIN_MS + SHOOTER_DRAW_REVEAL_MS;
export const SHOOTER_WHEEL_TARGETS = BOARD_NUMBERS;

// Los je hotový v herním stavu. Animace pouze dopraví správný výsek pod pevnou šipku nahoře.
export function shooterWheelAngle(values: readonly number[], selected: number, progress: number, reverse = false): number {
  const index = Math.max(0, values.indexOf(selected));
  const offset = index * 360 / values.length;
  const travel = reverse ? -1080 - offset : 1080 + (360 - offset) % 360;
  const eased = 1 - Math.pow(1 - Math.max(0, Math.min(1, progress)), 3);
  return travel * eased || 0;
}
export function shooterWheelValue(values: readonly number[], angle: number): number {
  const index = Math.round(-angle / (360 / values.length));
  return values[(index % values.length + values.length) % values.length];
}
