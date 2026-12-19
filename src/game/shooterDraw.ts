import { BOARD_NUMBERS } from './dartboardGeometry.ts';

export const SHOOTER_DRAW_SPIN_MS = 3200;
export const SHOOTER_DRAW_REVEAL_MS = 400;
export const SHOOTER_DRAW_MS = SHOOTER_DRAW_SPIN_MS + SHOOTER_DRAW_REVEAL_MS;
export const SHOOTER_WHEEL_TARGETS = BOARD_NUMBERS;

// Los je hotový v herním stavu. Úhel řídí pouze světelnou ruletu.
export function shooterWheelAngle(values: readonly number[], selected: number, progress: number, reverse = false, startAngle = 0, boardEndAngle = 0): number {
  const index = Math.max(0, values.indexOf(selected));
  const offset = index * 360 / values.length + boardEndAngle;
  const normalize = (angle: number) => (angle % 360 + 360) % 360;
  const travel = reverse ? -1080 - normalize(startAngle + offset) : 1080 + normalize(-offset - startAngle);
  const eased = 1 - Math.pow(1 - Math.max(0, Math.min(1, progress)), 3);
  return startAngle + (travel * eased || 0);
}
export function shooterWheelValue(values: readonly number[], angle: number): number {
  const index = Math.round(-angle / (360 / values.length));
  return values[(index % values.length + values.length) % values.length];
}

// Vizuální los odvozený z veřejného stavu: host i TV skončí ve stejné poloze,
// aniž by receiver dostal seed hry a mohl zjistit budoucí cíle.
export function shooterBoardAngle(key: number, progress: number, startAngle = 0): number {
  let mixed = Math.imul(key ^ 0x9e3779b9, 0x21f0aaad);
  mixed = Math.imul(mixed ^ mixed >>> 15, 0x735a2d97);
  const random = (mixed ^ mixed >>> 15) >>> 0;
  // Meč obíhá po směru hodinových ručiček, terč vždy proti němu.
  const direction = -1;
  const destination = (random >>> 1) % 360;
  const offset = ((destination - startAngle) * direction % 360 + 360) % 360;
  const travel = direction * (720 + (random >>> 10) % 2 * 360 + offset);
  const eased = 1 - Math.pow(1 - Math.max(0, Math.min(1, progress)), 3);
  return startAngle + travel * eased;
}
