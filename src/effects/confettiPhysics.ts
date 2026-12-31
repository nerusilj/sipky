export interface ConfettiPiece {
  x: number; y: number; vx: number; vy: number; velocity: number; decay: number; gravity: number; drift: number;
  wobble: number; wobbleSpeed: number; tilt: number; tick: number; ticks: number; color: string; scalar: number; round: boolean;
}

// Stabilní kompaktování na místě místo nového pole každým snímkem.
// Dva fyzikální kroky při 30Hz kreslení zachovají pohyb i délku 60Hz oslavy.
export function stepConfetti(pieces: ConfettiPiece[], height: number, steps: number) {
  for (let step = 0; step < steps; step++) {
    let write = 0;
    for (let read = 0; read < pieces.length; read++) {
      const p = pieces[read];
      if (p.tick >= p.ticks || p.y >= height + 60) continue;
      p.x += p.vx * p.velocity + p.drift; p.y += p.vy * p.velocity + p.gravity;
      p.velocity *= p.decay; p.wobble += p.wobbleSpeed; p.tilt += 0.1; p.tick++;
      pieces[write++] = p;
    }
    pieces.length = write;
  }
}
