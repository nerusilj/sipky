import { createShooterWheelSamples } from '../caller/shooterWheelClip.ts';
import { TV_AUDIO_MAX_BASE64 } from './audioProtocol.ts';
import type { TvAudioChannel, TvAudioMessage, TvAudioResult } from './audioProtocol.ts';

interface Playing { id: string; cancel(): void }
export class ReceiverAudio {
  private readonly reply: (message: TvAudioResult) => void;
  private context?: AudioContext;
  private readonly playing = new Map<TvAudioChannel, Playing>();
  private readonly chunks = new Map<string, { parts: string[]; total: number; size: number }>();
  private readonly seen = new Set<string>();
  private readonly files = new Map<string, AudioBuffer>();
  private wheel?: AudioBuffer;
  constructor(reply: (message: TvAudioResult) => void) { this.reply = reply; }
  prepare() {
    try {
      // Na TV žádáme souvislé přehrávání i za cenu větší latence místo
      // výchozího interactive režimu s nejnižším zpožděním.
      this.context ??= new AudioContext({ latencyHint: 'playback' });
      // Stejné cvakání připravíme jednou při připojení. Výroba vzorků
      // u každého losu by zatěžovala hlavní vlákno při rozběhu animace.
      if (!this.wheel) {
        const samples = createShooterWheelSamples(this.context.sampleRate);
        this.wheel = this.context.createBuffer(1, samples.length, this.context.sampleRate);
        this.wheel.getChannelData(0).set(samples);
      }
    } catch { /* Hra může zůstat bez audia. */ }
  }
  stop() { for (const item of [...this.playing.values()]) item.cancel(); this.chunks.clear(); this.seen.clear(); }
  receive(message: TvAudioMessage): void {
    if (message.type === 'audio-cancel') {
      this.chunks.delete(message.id);
      for (const item of this.playing.values()) if (item.id === message.id) item.cancel();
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
    this.seen.add(message.id);
    if (this.seen.size > 256) this.seen.delete(this.seen.values().next().value!);
    this.playing.get(message.channel)?.cancel();
    let node: AudioBufferSourceNode | undefined;
    const abort = new AbortController();
    let finished = false;
    const finish = (state: TvAudioResult['state']) => {
      if (finished) return; finished = true; abort.abort();
      if (node) { node.onended = null; try { node.stop(); } catch { /* Dohráno. */ } node.disconnect(); }
      if (this.playing.get(message.channel)?.id === message.id) this.playing.delete(message.channel);
      this.reply({ v: 1, type: 'audio-result', id: message.id, state });
    };
    this.playing.set(message.channel, { id: message.id, cancel: () => finish('cancelled') });
    const receivedAt = performance.now();
    void (async () => {
      try {
        this.prepare(); const context = this.context;
        if (!context) throw Error('Audio není dostupné.');
        let buffer: AudioBuffer;
        if (message.source.kind === 'wheel') {
          if (!this.wheel) throw Error('Zvuk losování není dostupný.');
          buffer = this.wheel;
        } else if (message.source.kind === 'file' && this.files.has(message.source.path)) buffer = this.files.get(message.source.path)!;
        else {
          let bytes: ArrayBuffer;
          if (message.source.kind === 'file') {
            const response = await fetch(new URL(`.${message.source.path}`, document.baseURI), { signal: abort.signal });
            if (!response.ok) throw Error('Nahrávka chybí.'); bytes = await response.arrayBuffer();
          } else {
            const upload = this.chunks.get(message.id); this.chunks.delete(message.id);
            if (!upload || upload.parts.length !== upload.total) throw Error('Neúplná nahrávka.');
            bytes = Uint8Array.from(atob(upload.parts.join('')), c => c.charCodeAt(0)).buffer;
          }
          const header = new Uint8Array(bytes);
          if (bytes.byteLength > 2_097_152 || header.length < 44 || String.fromCharCode(...header.subarray(0, 4)) !== 'RIFF'
            || String.fromCharCode(...header.subarray(8, 12)) !== 'WAVE') throw Error('Neplatná nahrávka.');
          buffer = await context.decodeAudioData(bytes);
          if (message.source.kind === 'file') { if (this.files.size >= 48) this.files.delete(this.files.keys().next().value!); this.files.set(message.source.path, buffer); }
        }
        if (context.state !== 'running') await context.resume();
        if (finished) return;
        if (context.state !== 'running') throw Error('Přehrávání blokované.');
        const offset = message.source.kind === 'wheel' ? (message.source.offsetMs + performance.now() - receivedAt) / 1000 : 0;
        if (offset >= buffer.duration) { finish('ended'); return; }
        node = context.createBufferSource(); node.buffer = buffer; node.connect(context.destination);
        node.onended = () => finish('ended');
        node.start(context.currentTime, offset);
        if (message.durationMs !== undefined) node.stop(context.currentTime + Math.min(message.durationMs / 1000, buffer.duration - offset));
        this.reply({ v: 1, type: 'audio-result', id: message.id, state: 'started' });
      } catch { if (!finished) finish('failed'); }
    })();
  }
}
