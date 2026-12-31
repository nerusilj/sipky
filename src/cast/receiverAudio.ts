import { createShooterWheelSamples } from '../caller/shooterWheelClip.ts';
import { TV_AUDIO_MAX_BASE64 } from './audioProtocol.ts';
import type { TvAudioChannel, TvAudioMessage, TvAudioRequest, TvAudioResult } from './audioProtocol.ts';
import { SharedAudioLoads } from './sharedAudioLoads.ts';

// Rozpočet aplikace pro dekódovanou cache, nikoli limit předepsaný Googlem.
export const TV_AUDIO_CACHE_BYTES = 8 * 1024 * 1024;
const CACHE_ENTRIES = 48;
interface Playing { id: string; cancel(): void }
interface CachedBuffer { buffer: AudioBuffer; bytes: number }

export class ReceiverAudio {
  private readonly reply: (message: TvAudioResult) => void;
  private context?: AudioContext;
  private disposed = false;
  private readonly playing = new Map<TvAudioChannel, Playing>();
  private readonly preparing = new Map<string, Playing>();
  private readonly loads = new SharedAudioLoads<AudioBuffer>();
  private readonly chunks = new Map<string, { parts: string[]; total: number; size: number }>();
  private readonly seen = new Set<string>();
  private readonly buffers = new Map<string, CachedBuffer>();
  private cacheBytes = 0;
  private wheel?: AudioBuffer;
  constructor(reply: (message: TvAudioResult) => void) { this.reply = reply; }

  private audioContext(): AudioContext {
    if (this.disposed) throw Error('Přijímač je ukončený.');
    // Jeden kontext pro všechny krátké hlášky i souběžné efekty. Frekvenci
    // volí zařízení; playback je požadavek na latenci, nikoli její záruka.
    return this.context ??= new AudioContext({ latencyHint: 'playback' });
  }

  prepare() {
    try {
      const context = this.audioContext();
      // Jednorázová příprava před animací Shooteru, nikoli při každém losu.
      if (!this.wheel) {
        const samples = createShooterWheelSamples(context.sampleRate);
        this.wheel = context.createBuffer(1, samples.length, context.sampleRate);
        this.wheel.getChannelData(0).set(samples);
      }
    } catch { /* Hra může zůstat bez audia. */ }
  }

  stop() { for (const item of [...this.playing.values(), ...this.preparing.values()]) item.cancel(); this.chunks.clear(); this.seen.clear(); }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();
    this.loads.dispose();
    this.buffers.clear(); this.cacheBytes = 0; this.wheel = undefined;
    // Relace odesílače kontext pouze sdílí; zavře se až s celým receiverem.
    if (this.context) void this.context.close().catch(() => { /* Už zavřený kontext. */ });
  }

  receive(message: TvAudioMessage): void {
    if (this.disposed) return;
    if (message.type === 'audio-cancel') {
      this.chunks.delete(message.id);
      for (const item of this.playing.values()) if (item.id === message.id) item.cancel();
      this.preparing.get(message.id)?.cancel();
      return;
    }
    if (message.type === 'audio-data') {
      if (!this.chunks.has(message.id)) {
        if (message.index !== 0 || this.chunks.size >= 4) return;
        this.chunks.set(message.id, { parts: [], total: message.total, size: 0 });
      }
      const upload = this.chunks.get(message.id)!;
      if (message.index !== upload.parts.length || upload.total !== message.total) { this.chunks.delete(message.id); return; }
      upload.size += message.data.length;
      if (upload.size > TV_AUDIO_MAX_BASE64) { this.chunks.delete(message.id); return; }
      upload.parts.push(message.data);
      return;
    }
    if (this.seen.has(message.id)) return;
    if (message.source.kind === 'cached' && !this.buffers.has(`wav:${message.source.key}`)) {
      this.reply({ v: 1, type: 'audio-result', id: message.id, state: 'missing' }); return;
    }
    const preload = message.type === 'audio-prepare';
    if (preload && this.preparing.size >= 8) { this.reply({ v: 1, type: 'audio-result', id: message.id, state: 'failed' }); return; }
    this.seen.add(message.id);
    if (this.seen.size > 256) this.seen.delete(this.seen.values().next().value!);
    if (!preload) this.playing.get(message.channel)?.cancel();
    let node: AudioBufferSourceNode | undefined;
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    const abort = new AbortController();
    let finished = false;
    let cacheKey: string | undefined;
    const finish = (state: TvAudioResult['state']) => {
      if (finished) return;
      finished = true; abort.abort(); clearTimeout(watchdog);
      if (node) {
        node.onended = null;
        try { node.stop(); } catch { /* Dohráno. */ }
        node.disconnect(); node = undefined;
      }
      if (this.playing.get(message.channel)?.id === message.id) this.playing.delete(message.channel);
      this.preparing.delete(message.id);
      this.reply({ v: 1, type: 'audio-result', id: message.id, state, ...(state === 'ready' ? { cached: !!cacheKey && this.buffers.has(cacheKey) } : {}) });
    };
    const item = { id: message.id, cancel: () => finish('cancelled') };
    if (preload) this.preparing.set(message.id, item); else this.playing.set(message.channel, item);
    watchdog = setTimeout(() => finish('failed'), 15000);
    const receivedAt = performance.now();
    void (async () => {
      try {
        const context = this.audioContext();
        let buffer: AudioBuffer;
        if (message.source.kind === 'wheel') {
          this.prepare();
          if (!this.wheel) throw Error('Zvuk losování není dostupný.');
          buffer = this.wheel;
        } else {
          const loaded = this.loadBuffer(message, context, abort.signal, preload); cacheKey = loaded.key;
          buffer = await loaded.buffer;
        }
        if (finished) return;
        if (preload) { finish('ready'); return; }
        if (context.state !== 'running') await context.resume();
        if (finished) return;
        if (context.state !== 'running') throw Error('Přehrávání blokované.');
        const offset = message.source.kind === 'wheel' ? (message.source.offsetMs + performance.now() - receivedAt) / 1000 : 0;
        if (offset >= buffer.duration) { finish('ended'); return; }
        const duration = Math.min(message.durationMs === undefined ? buffer.duration : message.durationMs / 1000, buffer.duration - offset);
        // Buffer se sdílí; lehký jednorázový source vzniká pro každé přehrání.
        node = context.createBufferSource(); node.buffer = buffer; node.connect(context.destination);
        node.onended = () => finish('ended');
        const startedAt = context.currentTime;
        node.start(startedAt, offset);
        if (message.durationMs !== undefined) node.stop(startedAt + duration);
        clearTimeout(watchdog);
        // Hlídač jen ukončí poruchu. Délku klipu řídí zvukové hodiny, ne JS timer.
        watchdog = setTimeout(() => finish('failed'), (duration + 5) * 1000);
        this.reply({ v: 1, type: 'audio-result', id: message.id, state: 'started', ...(cacheKey ? { cached: this.buffers.has(cacheKey) } : {}) });
      } catch { if (!finished) finish('failed'); }
    })();
  }

  private loadBuffer(message: TvAudioRequest, context: AudioContext, signal: AbortSignal, background: boolean): { key: string; buffer: Promise<AudioBuffer> } {
    const source = message.source;
    if (source.kind === 'wheel') throw Error('Neplatná nahrávka.');
    let data: string | undefined;
    if (source.kind === 'wav') {
      const upload = this.chunks.get(message.id); this.chunks.delete(message.id);
      if (!upload || upload.parts.length !== upload.total) throw Error('Neúplná nahrávka.');
      data = upload.parts.join('');
    }
    const key = source.kind === 'file' ? `file:${source.path}` : `wav:${source.key ?? data}`;
    const cached = this.buffers.get(key);
    if (cached) {
      this.buffers.delete(key); this.buffers.set(key, cached);
      return { key, buffer: Promise.resolve(cached.buffer) };
    }
    if (source.kind === 'cached') throw Error('Nahrávka již není v cache.');
    return { key, buffer: this.loads.get(key, sharedSignal => this.decodeBuffer(key, source, data, context, sharedSignal), signal, background) };
  }

  private async decodeBuffer(key: string, source: Exclude<TvAudioRequest['source'], { kind: 'wheel' | 'cached' }>, data: string | undefined, context: AudioContext, signal: AbortSignal): Promise<AudioBuffer> {
    let bytes: ArrayBuffer;
    if (source.kind === 'file') {
      const response = await fetch(new URL(`.${source.path}`, document.baseURI), { signal });
      if (!response.ok) throw Error('Nahrávka chybí.');
      bytes = await response.arrayBuffer();
    } else {
      const binary = atob(data!);
      const decoded = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) decoded[i] = binary.charCodeAt(i);
      bytes = decoded.buffer;
    }
    if (signal.aborted) throw Error('Zrušené načítání.');
    const header = new Uint8Array(bytes);
    if (bytes.byteLength > 2_097_152 || header.length < 44 || String.fromCharCode(...header.subarray(0, 4)) !== 'RIFF'
      || String.fromCharCode(...header.subarray(8, 12)) !== 'WAVE') throw Error('Neplatná nahrávka.');
    const buffer = await context.decodeAudioData(bytes);
    if (signal.aborted) throw Error('Zrušené dekódování.');
    // Jiný kanál mohl stejný soubor mezitím dokončit. Jeho buffer sdílíme
    // a paměť stejného klíče nezapočítáme podruhé.
    const shared = this.buffers.get(key);
    if (shared) {
      this.buffers.delete(key); this.buffers.set(key, shared);
      return shared.buffer;
    }
    // Float32 PCM + konzervativní cena klíče, včetně dynamického WAV.
    // Původní bajty / blob se vedle dekódovaného zvuku dál neuchovávají.
    const size = buffer.length * buffer.numberOfChannels * Float32Array.BYTES_PER_ELEMENT + key.length * 2;
    if (size <= TV_AUDIO_CACHE_BYTES) {
      while (this.buffers.size >= CACHE_ENTRIES || this.cacheBytes + size > TV_AUDIO_CACHE_BYTES) {
        const oldest = this.buffers.keys().next().value!;
        this.cacheBytes -= this.buffers.get(oldest)!.bytes; this.buffers.delete(oldest);
      }
      this.buffers.set(key, { buffer, bytes: size }); this.cacheBytes += size;
    }
    return buffer;
  }
}
