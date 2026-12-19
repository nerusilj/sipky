export const SHOOTER_TIME_PIP_MS = 110;
export const SHOOTER_GONG_MS = 900;

// Vlastní časové znamení: čistý 1kHz tón s měkkými hranami, bez závěrečného dlouhého pípnutí.
export function createShooterTimePipSamples(rate: number): Float32Array {
  return Float32Array.from({ length: Math.round(rate * SHOOTER_TIME_PIP_MS / 1000) }, (_, i) => {
    const t = i / rate, remaining = (Math.round(rate * SHOOTER_TIME_PIP_MS / 1000) - 1 - i) / rate;
    return .2 * Math.min(1, t / .006, remaining / .012) * Math.sin(2 * Math.PI * 1000 * t);
  });
}

// Krátký kovový gong: neharmonické rezonance, jemný úder a přirozené doznění.
export function createShooterGongSamples(rate: number): Float32Array {
  const length = Math.round(rate * SHOOTER_GONG_MS / 1000);
  const modes = [[180, .28, .23], [274, .19, .2], [416, .13, .17], [625, .085, .14], [877, .045, .11]];
  return Float32Array.from({ length }, (_, i) => {
    const t = i / rate;
    const tone = modes.reduce((sum, [frequency, gain, decay]) => sum + gain * Math.exp(-t / decay) * Math.sin(2 * Math.PI * frequency * t), 0);
    return tone * Math.min(1, t / .004) * Math.min(1, (length - 1 - i) / (rate * .1));
  });
}
