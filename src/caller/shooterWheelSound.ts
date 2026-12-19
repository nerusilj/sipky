import { isSoundEnabled, subscribeSoundEnabled } from '../settings.ts';
import { createShooterWheelSamples } from './shooterWheelClip.ts';
import { playTelevisionAudio } from './televisionAudio.ts';
import type { TelevisionPlayback } from './televisionAudio.ts';

let context: AudioContext | undefined;
let buffer: AudioBuffer | undefined;
let active: { source?: AudioBufferSourceNode; television?: TelevisionPlayback } | undefined;

// Vytvoření audia proběhne už při startu hry, před hlášením a začátkem času losu.
function prepare(): void {
  if (!isSoundEnabled() || typeof AudioContext === 'undefined') return;
  try {
    if (!context || context.state === 'closed') {
      context = new AudioContext();
      const samples = createShooterWheelSamples(context.sampleRate);
      buffer = context.createBuffer(1, samples.length, context.sampleRate);
      buffer.getChannelData(0).set(samples);
    }
  } catch { context = undefined; buffer = undefined; }
}

function stop(): void {
  active?.television?.cancel();
  const source = active?.source;
  active = undefined;
  if (!source) return;
  source.onended = null;
  try { source.stop(); } catch { /* Již dohrané. */ }
  source.disconnect();
}

function start(startedAt = performance.now()): void {
  stop();
  if (!isSoundEnabled() || typeof AudioContext === 'undefined') return;
  prepare();
  if (!isSoundEnabled() || !context || !buffer) return;
  const session: { source?: AudioBufferSourceNode; television?: TelevisionPlayback } = {};
  active = session;
  void (async () => {
    try {
      const television = playTelevisionAudio({ kind: 'wheel', offsetMs: Math.max(0, performance.now() - startedAt) }, 'wheel');
      if (television) { session.television = television; if (await television.finished || active !== session || !isSoundEnabled()) return; }
      const audio = context!, clip = buffer!;
      if (audio.state !== 'running') await audio.resume();
      if (active !== session || !isSoundEnabled()) return;
      const elapsed = Math.max(0, (performance.now() - startedAt) / 1000);
      if (audio.state !== 'running' || elapsed >= clip.duration) { active = undefined; return; }
      const source = audio.createBufferSource();
      session.source = source;
      source.buffer = clip;
      source.connect(audio.destination);
      source.onended = () => { source.disconnect(); if (active === session) active = undefined; };
      // Opožděné povolení audia nepřehrává začátek znovu a neposune závěrečné klapnutí.
      source.start(audio.currentTime, elapsed);
    } catch { if (active === session) stop(); /* Zvuk nikdy neblokuje hru. */ }
  })();
}

export const shooterWheelSound = { prepare, start, stop };
subscribeSoundEnabled(enabled => { if (!enabled) stop(); });
