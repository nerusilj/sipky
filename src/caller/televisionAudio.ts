import type { TvAudioRequest, TvAudioSource } from '../cast/audioProtocol.ts';
import { TV_AUDIO_MAX_BASE64, validTvAudioPath } from '../cast/audioProtocol.ts';
import { isTelevisionSoundEnabled, subscribeTelevisionSoundEnabled } from '../settings.ts';
import { getAudioBlob } from './audioBlob.ts';
import { SHOOTER_TIME_WAV_BASE64 } from './shooterTimeEmbedded.ts';

export interface TelevisionPlayback { finished: Promise<boolean>; cancel(): void }
interface Output { play(request: TvAudioRequest): Promise<boolean>; cancel(id: string): void }
let output: Output | undefined;
const active = new Set<TelevisionPlayback>();
export function setTelevisionAudioOutput(next?: Output): void {
  for (const playback of [...active]) playback.cancel();
  output = next;
}
export function playTelevisionAudio(source: TvAudioSource | { kind: 'local'; url: string }, channel: TvAudioRequest['channel'], durationMs?: number): TelevisionPlayback | undefined {
  const destination = output;
  if (!destination || !isTelevisionSoundEnabled()) return;
  const id = crypto.randomUUID();
  let cancelled = false;
  const playback: TelevisionPlayback = {
    cancel() { if (cancelled) return; cancelled = true; active.delete(playback); destination.cancel(id); },
    finished: Promise.resolve(false),
  };
  active.add(playback);
  playback.finished = (async () => {
    try {
      let prepared: TvAudioSource;
      if (source.kind === 'local') {
        const blob = getAudioBlob(source.url);
        const bytes = new Uint8Array(blob ? await blob.arrayBuffer() : await (await fetch(source.url)).arrayBuffer());
        if (bytes.length > 2_097_152) return false;
        let text = '';
        for (let offset = 0; offset < bytes.length; offset += 16384) text += String.fromCharCode(...bytes.subarray(offset, offset + 16384));
        const data = btoa(text);
        if (data.length > TV_AUDIO_MAX_BASE64) return false;
        prepared = { kind: 'wav', data };
      } else prepared = source;
      if (cancelled) return true;
      return await destination.play({ id, channel, source: prepared, durationMs });
    } catch { return cancelled; }
    finally { active.delete(playback); }
  })();
  return playback;
}
export function televisionSoundSource(path: string, localUrl: string): TvAudioSource | { kind: 'local'; url: string } {
  const embedded = SHOOTER_TIME_WAV_BASE64[path];
  if (embedded) return { kind: 'wav', data: embedded };
  return validTvAudioPath(path) ? { kind: 'file', path } : { kind: 'local', url: localUrl };
}
subscribeTelevisionSoundEnabled(enabled => { if (!enabled) for (const playback of [...active]) playback.cancel(); });
