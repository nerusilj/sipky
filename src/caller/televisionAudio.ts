import type { TvAudioRequest, TvAudioSource } from '../cast/audioProtocol.ts';
import { TV_AUDIO_MAX_BASE64, validTvAudioPath } from '../cast/audioProtocol.ts';
import { isTelevisionSoundEnabled, subscribeTelevisionSoundEnabled } from '../settings.ts';
import { getAudioBlob } from './audioBlob.ts';
import { SHOOTER_TIME_WAV_BASE64 } from './shooterTimeEmbedded.ts';
import { trimSpeechWav } from './trimSpeechWav.mjs';
import {useSyncExternalStore} from 'react';

export interface TelevisionPlayback { finished: Promise<boolean>; cancel(): void }
interface Output { play(request: TvAudioRequest): Promise<boolean>; prepare?(request: TvAudioRequest): Promise<boolean>; cancel(id: string): void }
let output: Output | undefined;
let audioStatus:{connected:boolean;last?:'preparing'|'handled'|'fallback'|'cancelled';at?:string}={connected:false};
const statusListeners=new Set<()=>void>();
let latestId:string|undefined;
function audioChanged(patch:Partial<typeof audioStatus>){audioStatus={...audioStatus,...patch};statusListeners.forEach(fn=>fn());}
export function useTelevisionAudioStatus(){return useSyncExternalStore(fn=>{statusListeners.add(fn);return()=>{statusListeners.delete(fn);};},()=>audioStatus);}
const active = new Set<TelevisionPlayback>();
const preparedBlobs = new WeakMap<Blob, Map<boolean, Promise<TvAudioSource>>>();
export const supportsTelevisionPreload = () => !!output?.prepare;

async function prepareSource(source: TvAudioSource | { kind: 'local'; url: string }, trim: boolean): Promise<TvAudioSource> {
  if (source.kind !== 'local') return source;
  const blob = getAudioBlob(source.url);
  let variants = blob && preparedBlobs.get(blob);
  if (variants?.has(trim)) return variants.get(trim)!;
  const work = (async (): Promise<TvAudioSource> => {
    const original = new Uint8Array(blob ? await blob.arrayBuffer() : await (await fetch(source.url)).arrayBuffer());
    if (original.length > 2_097_152) throw Error('Nahrávka je příliš velká.');
    const bytes = trim ? trimSpeechWav(original) : original;
    let text = '';
    for (let offset = 0; offset < bytes.length; offset += 16384) text += String.fromCharCode(...bytes.subarray(offset, offset + 16384));
    const data = btoa(text);
    if (data.length > TV_AUDIO_MAX_BASE64) throw Error('Nahrávka je příliš velká.');
    return { kind: 'wav', data };
  })();
  if (blob) {
    if (!variants) { variants = new Map(); preparedBlobs.set(blob, variants); }
    variants.set(trim, work);
    void work.catch(() => { if (variants!.get(trim) === work) variants!.delete(trim); });
  }
  return work;
}
export function setTelevisionAudioOutput(next?: Output): void {
  for (const playback of [...active]) playback.cancel();
  output = next;
  latestId=undefined;audioChanged({connected:!!next,last:undefined,at:undefined});
}
export function playTelevisionAudio(source: TvAudioSource | { kind: 'local'; url: string }, channel: TvAudioRequest['channel'], durationMs?: number): TelevisionPlayback | undefined {
  return routeAudio(source, channel, durationMs, false);
}
export function prepareTelevisionAudio(source: TvAudioSource | { kind: 'local'; url: string }): TelevisionPlayback | undefined {
  return routeAudio(source, 'caller', undefined, true);
}
function routeAudio(source: TvAudioSource | { kind: 'local'; url: string }, channel: TvAudioRequest['channel'], durationMs: number | undefined, preload: boolean): TelevisionPlayback | undefined {
  const destination = output;
  if (!destination || !isTelevisionSoundEnabled() || preload && !destination.prepare) return;
  const id = crypto.randomUUID();
  if (!preload) { latestId=id;audioChanged({last:'preparing',at:new Date().toISOString()}); }
  let cancelled = false;
  let resolveCancel!: (handled: boolean) => void;
  const cancellation = new Promise<boolean>(resolve => { resolveCancel = resolve; });
  const playback: TelevisionPlayback = {
    cancel() { if (cancelled) return; cancelled = true; active.delete(playback); resolveCancel(true); destination.cancel(id); },
    finished: Promise.resolve(false),
  };
  active.add(playback);
  playback.finished = Promise.race([(async () => {
    try {
      if (cancelled) return true;
      const prepared = await prepareSource(source, channel === 'caller' && durationMs === undefined);
      if (cancelled) return true;
      return await (preload ? destination.prepare! : destination.play)({ id, channel, source: prepared, durationMs });
    } catch { return cancelled; }
    finally { active.delete(playback); }
  })(), cancellation]);
  if (!preload) void playback.finished.then(handled=>{if(latestId===id)audioChanged({last:cancelled?'cancelled':handled?'handled':'fallback',at:new Date().toISOString()});});
  return playback;
}
export function televisionSoundSource(path: string, localUrl: string): TvAudioSource | { kind: 'local'; url: string } {
  const embedded = SHOOTER_TIME_WAV_BASE64[path];
  if (embedded) return { kind: 'wav', data: embedded };
  return validTvAudioPath(path) ? { kind: 'file', path } : { kind: 'local', url: localUrl };
}
subscribeTelevisionSoundEnabled(enabled => { if (!enabled) for (const playback of [...active]) playback.cancel(); });
