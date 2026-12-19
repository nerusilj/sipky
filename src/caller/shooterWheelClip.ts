import { SHOOTER_DRAW_SPIN_MS } from '../game/shooterDraw.ts';

// Suchá mechanická západka: husté cvakání zpomaluje stejnou kubickou křivkou jako výběr.
// Poslední klapnutí je přesně na hranici spin / reveal, bez prodloužení losu.
export function createShooterWheelSamples(sampleRate: number): Float32Array {
  const samples = new Float32Array(Math.ceil(sampleRate * (SHOOTER_DRAW_SPIN_MS / 1000 + .09)));
  let noise = 731;
  function tap(time: number, final = false) {
    const start = Math.round(time * sampleRate), length = Math.ceil(sampleRate * (final ? .08 : .025));
    let low = 0;
    for (let i = 0; i < length && start + i < samples.length; i++) {
      noise = (Math.imul(noise, 1664525) + 1013904223) >>> 0;
      const white = noise / 0x80000000 - 1;
      low += .32 * (white - low);
      const t = i / sampleRate;
      const attack = Math.min(1, t / .0007);
      const body = Math.sin(2 * Math.PI * (final ? 570 : 1750) * t);
      samples[start + i] += attack * Math.exp(-t / (final ? .012 : .0035))
        * ((white - low) * .55 + body * .45) * (final ? .65 : .26);
    }
  }
  const spinSeconds = SHOOTER_DRAW_SPIN_MS / 1000;
  for (let i = 0; i < 60; i++) tap(spinSeconds * (1 - Math.cbrt(1 - i / 60)));
  tap(spinSeconds, true);
  return samples;
}
