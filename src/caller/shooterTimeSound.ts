import { isSoundEnabled, subscribeSoundEnabled } from '../settings.ts';
import { createShooterTimePipSamples } from './shooterTimeClip.ts';
import { SHOOTER_TIME_WAV_BASE64 } from './shooterTimeEmbedded.ts';
import { playTelevisionAudio } from './televisionAudio.ts';
import type { TelevisionPlayback } from './televisionAudio.ts';

let lastDeadline: number | undefined, lastSecond: number | undefined;
let context: AudioContext | undefined, buffer: AudioBuffer | undefined;
let active: { source?: AudioBufferSourceNode; television?: TelevisionPlayback } | undefined;
function prepare() {
  if (!isSoundEnabled() || typeof AudioContext === 'undefined') return;
  try {
    if (!context || context.state === 'closed') {
      context = new AudioContext();
      const samples = createShooterTimePipSamples(context.sampleRate);
      buffer = context.createBuffer(1, samples.length, context.sampleRate);
      buffer.getChannelData(0).set(samples);
    }
    if (context.state !== 'running') void context.resume().catch(() => {});
  } catch { context = undefined; buffer = undefined; }
}
function cancelPulse() {
  const session = active; active = undefined;
  session?.television?.cancel();
  if (session?.source) {
    session.source.onended = null;
    try { session.source.stop(); } catch { /* Dohráno. */ }
    session.source.disconnect();
  }
}
function stop() { lastDeadline = undefined; lastSecond = undefined; cancelPulse(); }

async function pulse(deadline: number, second: number) {
  cancelPulse();
  const session: NonNullable<typeof active> = {}; active = session;
  const valid = () => active === session && isSoundEnabled() && lastDeadline === deadline
    && performance.now() < deadline && performance.now() - (deadline - second * 1000) <= 200;
  const finish = () => { if (active === session) cancelPulse(); };
  try {
    if (!valid()) { finish(); return; }
    // Nový WAV jde na TV daty; nepotřebuje nový Rust allowlist ani publikaci souboru receiveru.
    const television = playTelevisionAudio({ kind: 'wav', data: SHOOTER_TIME_WAV_BASE64['/sounds/game/shooter-time-pip.wav'] }, 'wheel');
    if (television) {
      session.television = television;
      if (await television.finished || !valid()) { finish(); return; }
    }
    prepare();
    const audio = context, clip = buffer;
    if (!audio || !clip) { finish(); return; }
    if (audio.state !== 'running') await audio.resume();
    if (!valid() || audio.state !== 'running') { finish(); return; }
    const source = audio.createBufferSource(); session.source = source; source.buffer = clip;
    source.connect(audio.destination); source.onended = finish;
    source.start(audio.currentTime);
  } catch { finish(); /* Nedostupný zvuk neovlivní čas ani hru. */ }
}

function update(deadline: number, now = performance.now()) {
  if (deadline !== lastDeadline) { cancelPulse(); lastDeadline = deadline; lastSecond = undefined; }
  const second = Math.ceil((deadline - now) / 1000);
  if (second === lastSecond) return;
  lastSecond = second;
  // Po zpoždění časovače nepřehráváme zmeškaná pípnutí zpětně ani v rychlém sledu.
  if (second >= 1 && second <= 3 && now - (deadline - second * 1000) <= 200 && isSoundEnabled()) void pulse(deadline, second);
}

export const shooterTimeSound = { prepare, update, stop };
subscribeSoundEnabled(enabled => { if (!enabled) cancelPulse(); });
