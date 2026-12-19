import { invoke } from '@tauri-apps/api/core';
import { SHOOTER_HIT_WAV_BASE64 } from './shooterHitClip.ts';
import { SHOOTER_BULL_WAV_BASE64 } from './shooterBullClips.ts';
import { SHOOTER_TIME_WAV_BASE64 } from './shooterTimeEmbedded.ts';
import { createAudioBlob, releaseAudioBlob } from './audioBlob.ts';

// Stejný binární IPC přenos jako u jmen; bez interního webového protokolu.
export async function loadAudioSource(url: string, desktop: boolean): Promise<{ url: string; release: () => void }> {
  // Small frontend clip bundled with the app, also usable by the current dev binary.
  const bull = /^\/sounds\/cs\/(eliska|martin)\/target\/bull\.wav$/.exec(url);
  const embedded = url === '/sounds/game/shooter-hit.wav' ? SHOOTER_HIT_WAV_BASE64
    : bull ? SHOOTER_BULL_WAV_BASE64[bull[1] as keyof typeof SHOOTER_BULL_WAV_BASE64] : SHOOTER_TIME_WAV_BASE64[url];
  if (desktop && embedded) {
    const bytes = Uint8Array.from(atob(embedded), char => char.charCodeAt(0));
    const source = createAudioBlob(bytes);
    return { url: source, release: () => releaseAudioBlob(source) };
  }
  if (!desktop || !url.startsWith('/sounds/')) return { url, release: () => {} };
  const bytes = await invoke<ArrayBuffer>('static_audio', { url });
  const header = new Uint8Array(bytes, 0, Math.min(bytes.byteLength, 12));
  if (header.length < 12 || String.fromCharCode(...header.slice(0, 4)) !== 'RIFF'
      || String.fromCharCode(...header.slice(8, 12)) !== 'WAVE') throw new Error(`Chybí WAV: ${url}`);
  const source = createAudioBlob(bytes);
  return { url: source, release: () => releaseAudioBlob(source) };
}
