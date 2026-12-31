import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as turn } from 'node:timers/promises';
import { readTvAudioMessage, validTvAudioPath } from '../src/cast/audioProtocol.ts';
import type { TvAudioRequest, TvAudioResult } from '../src/cast/audioProtocol.ts';
import { ReceiverAudio, TV_AUDIO_CACHE_BYTES } from '../src/cast/receiverAudio.ts';
import { playTelevisionAudio, prepareTelevisionAudio, setTelevisionAudioOutput, televisionSoundSource } from '../src/caller/televisionAudio.ts';
import { createAudioBlob, releaseAudioBlob, getAudioBlob } from '../src/caller/audioBlob.ts';
import { SHOOTER_TIME_WAV_BASE64 } from '../src/caller/shooterTimeEmbedded.ts';
import { caller } from '../src/caller/caller.ts';
import { isSoundEnabled, isCallerEnabled, setSoundEnabled, setCallerEnabled, isTelevisionSoundEnabled, setTelevisionSoundEnabled, getCallerVoice, setCallerVoice } from '../src/settings.ts';
import { playerSpeech } from '../src/caller/playerSpeech.ts';
import { trimSpeechWav } from '../src/caller/trimSpeechWav.mjs';

const previous = { sound: isSoundEnabled(), caller: isCallerEnabled(), television: isTelevisionSoundEnabled() };
const originals = new Map(['Audio', 'AudioContext', 'document'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
const originalFetch = globalThis.fetch;
class AudioStub {
  static all: AudioStub[] = [];
  onended?: () => void; onpause?: () => void; ended = false;
  paused = false;
  readonly url: string;
  constructor(url: string) { this.url = url; AudioStub.all.push(this); }
  play() { return Promise.resolve(); }
  pause() { this.paused = true; this.onpause?.(); }
  finish() { this.ended = true; this.onended?.(); }
}
const receivers = new Set<ReceiverAudio>();
function prepare() {
  setSoundEnabled(true); setCallerEnabled(true); AudioStub.all = [];
  Object.defineProperty(globalThis, 'Audio', { configurable: true, value: AudioStub });
}
afterEach(() => {
  for (const audio of receivers) audio.dispose(); receivers.clear();
  caller.stop(); setTelevisionAudioOutput();
  setSoundEnabled(previous.sound); setCallerEnabled(previous.caller); setTelevisionSoundEnabled(previous.television); globalThis.fetch = originalFetch;
  for (const [key, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor); else Reflect.deleteProperty(globalThis, key);
  }
});

test('TV zvuk: přijme pouze známé nahrávky, omezené WAV díly a známé zvukové kanály', () => {
  for (const path of ['/sounds/cs/eliska/score/0.wav', '/sounds/cs/martin/score/180.wav', '/sounds/cs/martin/target/bull.wav', '/sounds/game/shooter-hit.wav']) assert.ok(validTvAudioPath(path));
  for (const path of ['https://example.com/a.wav', '/sounds/../secret', '/sounds/cs/eliska/score/01.wav', '/sounds/cs/eliska/score/181.wav']) assert.equal(validTvAudioPath(path), false);
  const message = { v: 1, type: 'audio', id: 'test-1', channel: 'caller', source: { kind: 'file', path: '/sounds/cs/eliska/score/8.wav' } };
  assert.ok(readTvAudioMessage(message));
  for (const patch of [{ id: '../bad' }, { channel: 'unknown' }, { durationMs: null }, { durationMs: 20000 }, { source: { kind: 'file', path: 'https://other/a.wav' } }, { source: { kind: 'wav', data: 'AAAA' } }]) assert.equal(readTvAudioMessage({ ...message, ...patch }), undefined);
  assert.ok(readTvAudioMessage({ v: 1, type: 'audio-data', id: 'test-1', index: 0, total: 1, data: 'AAAA' }));
  assert.equal(readTvAudioMessage({ v: 1, type: 'audio-data', id: 'test-1', index: 0, total: 1, data: 'A'.repeat(24001) }), undefined);
});

test('Hlasatel v TV: počítač mlčí a dokončení čeká na TV; starý receiver přejde na místní audio', async () => {
  prepare(); let request: TvAudioRequest | undefined, finish!: (handled: boolean) => void;
  setTelevisionAudioOutput({ play: async value => { request = value; return new Promise(resolve => { finish = resolve; }); }, cancel: () => finish?.(true) });
  let completed = false;
  const announced = caller.enqueueShooterTarget(8).then(() => { completed = true; });
  await turn(); assert.equal(AudioStub.all.length, 0); assert.equal(completed, false);
  assert.deepEqual(request?.source, { kind: 'file', path: '/sounds/cs/eliska/score/8.wav' });
  finish(true); await announced; assert.equal(completed, true);
  setTelevisionAudioOutput({ play: async () => false, cancel: () => {} });
  const fallback = caller.enqueueShooterTarget(12); await turn();
  assert.equal(AudioStub.all.length, 1); AudioStub.all[0].finish(); await fallback;
});

test('Ztišení přeruší TV hlasatele, pozdní potvrzení jej znovu nepřehraje; po odpojení hraje PC', async () => {
  prepare(); const cancelled: string[] = []; let finish!: (handled: boolean) => void;
  setTelevisionAudioOutput({ play: () => new Promise(resolve => { finish = resolve; }), cancel: id => { cancelled.push(id); finish?.(true); } });
  const announced = caller.enqueueShooterTarget(20); await turn(); setSoundEnabled(false); await announced;
  assert.equal(cancelled.length, 1); assert.equal(AudioStub.all.length, 0);
  finish(true); await turn(); assert.equal(AudioStub.all.length, 0);
  setTelevisionAudioOutput(); setSoundEnabled(true);
  const local = caller.enqueueShooterTarget(1); await turn();
  assert.equal(AudioStub.all.length, 1); AudioStub.all[0].finish(); await local;
});

test('Dynamická jména odcházejí jako WAV, nikoli lokální blob URL; zrušená příprava nic neodešle', async () => {
  const bytes = new Uint8Array(44); bytes.set([82,73,70,70], 0); bytes.set([87,65,86,69], 8);
  const url = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
  const requests: TvAudioRequest[] = [];
  setTelevisionAudioOutput({ play: async request => { requests.push(request); return true; }, cancel: () => {} });
  try {
    const playback = playTelevisionAudio({ kind: 'local', url }, 'caller')!;
    assert.ok(await playback.finished); assert.equal(requests[0].source.kind, 'wav');
    assert.ok(!JSON.stringify(requests).includes('blob:'));
    const cancelled = playTelevisionAudio({ kind: 'local', url }, 'caller')!; cancelled.cancel();
    await cancelled.finished; assert.equal(requests.length, 1);
  } finally { URL.revokeObjectURL(url); }
});

test('TV zvuk v zabalené aplikaci nepotřebuje fetch data: / blob: pro nové signály ani jména', async () => {
  setTelevisionSoundEnabled(true);
  globalThis.fetch = async () => { throw Error('CSP blokuje fetch'); };
  const requests: TvAudioRequest[] = [];
  setTelevisionAudioOutput({ play: async request => { requests.push(request); return true; }, cancel: () => {} });
  for (const [path, data] of Object.entries(SHOOTER_TIME_WAV_BASE64)) {
    const source = televisionSoundSource(path, 'blob:unused');
    assert.deepEqual(source, { kind: 'wav', data });
    assert.ok(await playTelevisionAudio(source, 'caller')!.finished);
  }
  const bytes = new Uint8Array(44); bytes.set([82,73,70,70],0); bytes.set([87,65,86,69],8);
  const url = createAudioBlob(bytes);
  try {
    assert.ok(await playTelevisionAudio({ kind:'local', url }, 'caller')!.finished);
    const last = requests.at(-1)!;
    assert.equal(last.source.kind,'wav');
    assert.ok(!JSON.stringify(last).includes('blob:'));
  } finally { releaseAudioBlob(url); }
  assert.equal(getAudioBlob(url),undefined);
  assert.equal(requests.length,3);
});

test('TV zkrátí pouze nuly dynamického jména; místní master, časovaný klip a jiné kanály zachová', async () => {
  setTelevisionSoundEnabled(true);
  const bytes = Buffer.alloc(1244);
  bytes.write('RIFF', 0); bytes.writeUInt32LE(bytes.length - 8, 4); bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16); bytes.writeUInt16LE(1, 20); bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(1000, 24); bytes.writeUInt32LE(2000, 28); bytes.writeUInt16LE(2, 32); bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36); bytes.writeUInt32LE(1200, 40); bytes.writeInt16LE(1000, 44 + 300 * 2);
  const original = Buffer.from(bytes), url = createAudioBlob(bytes), requests: TvAudioRequest[] = [];
  setTelevisionAudioOutput({ play: async value => { requests.push(value); return true; }, cancel() {} });
  try {
    await playTelevisionAudio({ kind: 'local', url }, 'caller')!.finished;
    await playTelevisionAudio({ kind: 'local', url }, 'caller', 400)!.finished;
    await playTelevisionAudio({ kind: 'local', url }, 'checkout')!.finished;
    const data = (i: number) => { const source = requests[i].source; assert.equal(source.kind, 'wav'); return Buffer.from(source.kind === 'wav' ? source.data! : '', 'base64'); };
    assert.deepEqual(data(0), Buffer.from(trimSpeechWav(original))); assert.ok(data(0).length < original.length);
    assert.deepEqual(data(1), original); assert.deepEqual(data(2), original);
    assert.deepEqual(Buffer.from(await getAudioBlob(url)!.arrayBuffer()), original);
    assert.deepEqual(bytes, original);
  } finally { releaseAudioBlob(url); }
});

test('Samostatný vypínač TV zruší její zvuk, zachová hlavní zvuk a hlasatele a další hlášení hraje z PC', async () => {
  prepare(); setTelevisionSoundEnabled(true);
  let finish!: (handled: boolean) => void; let cancelled = 0, requests = 0;
  setTelevisionAudioOutput({ play: () => { requests++; return new Promise(resolve => { finish = resolve; }); }, cancel: () => { cancelled++; finish?.(true); } });
  const television = caller.enqueueShooterTarget(8); await turn();
  setTelevisionSoundEnabled(false); await television;
  assert.equal(cancelled, 1); assert.ok(isSoundEnabled()); assert.ok(isCallerEnabled());
  const local = caller.enqueueShooterTarget(12); await turn();
  assert.equal(requests, 1); assert.equal(AudioStub.all.length, 1); AudioStub.all[0].finish(); await local;
  setTelevisionSoundEnabled(true);
  const restored = caller.enqueueShooterTarget(20); await turn();
  assert.equal(requests, 2); finish(true); await restored;
});

interface TestBuffer { duration: number; length: number; numberOfChannels: number }
const buffer = (length = 1300, channels = 1): TestBuffer => ({ duration: length / 1000, length, numberOfChannels: channels });
class BufferSource {
  buffer?: TestBuffer; onended: (() => void) | null = null; stopped = false; disconnected = false;
  starts: number[][] = []; scheduledStops: number[] = [];
  connect() {} disconnect() { this.disconnected = true; }
  start(...args: number[]) { if (Context.failStart) throw Error('start failed'); this.starts.push(args); }
  stop(when?: number) { if (when === undefined) this.stopped = true; else this.scheduledStops.push(when); }
  finish() { this.onended?.(); }
}
class Context {
  static all: Context[] = [];
  static decodeNext?: (bytes: ArrayBuffer) => Promise<TestBuffer>;
  static resumeNext?: () => Promise<void>;
  static defaultLength = 1300;
  static failStart = false;
  state = 'running'; sampleRate = 44100; currentTime = 0; destination = {};
  sources: BufferSource[] = []; decoded: ArrayBuffer[] = [];
  options?: AudioContextOptions;
  bufferCreates = 0; closeCalls = 0;
  constructor(options?: AudioContextOptions) { this.options = options; Context.all.push(this); }
  async resume() { const next = Context.resumeNext; Context.resumeNext = undefined; if (next) await next(); this.state = 'running'; }
  async close() { this.closeCalls++; this.state = 'closed'; }
  async decodeAudioData(bytes: ArrayBuffer) {
    this.decoded.push(bytes.slice(0));
    const next = Context.decodeNext; Context.decodeNext = undefined;
    return next ? await next(bytes) : buffer(Context.defaultLength);
  }
  createBuffer(_channels: number, length: number, rate: number) { this.bufferCreates++; return { duration: length / rate, getChannelData: () => new Float32Array(length) }; }
  createBufferSource() { const node = new BufferSource(); this.sources.push(node); return node; }
}
function receiver() {
  Context.all = []; Context.decodeNext = undefined; Context.resumeNext = undefined; Context.failStart = false; Context.defaultLength = 1300;
  AudioStub.all = [];
  Object.defineProperty(globalThis, 'Audio', { configurable: true, value: class { constructor() { throw Error('TV must use Web Audio'); } } });
  Object.defineProperty(globalThis, 'AudioContext', { configurable: true, value: Context });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { baseURI: 'https://example.test/sipky/receiver.html' } });
  const results: TvAudioResult[] = [];
  const audio = new ReceiverAudio(result => results.push(result)); receivers.add(audio);
  return { audio, results };
}
const file = (id: string, score?: number) => ({ v: 1 as const, type: 'audio' as const, id, channel: 'caller' as const, source: { kind: 'file' as const, path: score === undefined ? '/sounds/cs/eliska/target/bull.wav' : `/sounds/cs/eliska/score/${score}.wav` } });
function wav() { const bytes = new Uint8Array(44); bytes.set([82,73,70,70]); bytes.set([87,65,86,69],8); return bytes.buffer; }
function sendWav(audio: ReceiverAudio, id: string, bytes = wav()) {
  audio.receive({ v: 1, type: 'audio-data', id, index: 0, total: 1, data: Buffer.from(bytes).toString('base64') });
  audio.receive({ v: 1, type: 'audio', id, channel: 'caller', source: { kind: 'wav' } });
}

test('Receiver potvrdí začátek a teprve skutečný konec audia; opakovaná zpráva nezopakuje zvuk', async () => {
  const { audio, results } = receiver(); let requested = '';
  globalThis.fetch = async input => { requested = String(input); return new Response(wav()); };
  audio.receive(file('bull-1')); await turn();
  assert.equal(requested, 'https://example.test/sipky/sounds/cs/eliska/target/bull.wav');
  assert.deepEqual(results.map(r => r.state), ['started']);
  assert.equal(Context.all.length, 1); assert.equal(AudioStub.all.length, 0);
  const source = Context.all[0].sources[0]; source.finish();
  assert.ok(source.stopped && source.disconnected); assert.equal(source.onended, null);
  assert.deepEqual(results.map(r => r.state), ['started', 'ended']);
  audio.receive(file('bull-1')); await turn(); assert.equal(Context.all[0].sources.length, 1);
});

test('Receiver zruší i čekající stažení a souběžné zvuky při odpojení; staré načtení nezazní', async () => {
  const { audio, results } = receiver(); let release!: (response: Response) => void; let signal: AbortSignal | undefined;
  globalThis.fetch = (_input, options) => { signal = options?.signal as AbortSignal; return new Promise(resolve => { release = resolve; }); };
  audio.receive(file('slow')); audio.receive({ v: 1, type: 'audio-cancel', id: 'slow' });
  assert.ok(signal?.aborted); release(new Response(wav())); await turn();
  assert.deepEqual(results.map(r => r.state), ['cancelled']); assert.equal(Context.all[0].decoded.length, 0);
  audio.receive({ v: 1, type: 'audio', id: 'wheel', channel: 'wheel', source: { kind: 'wheel', offsetMs: 0 } }); await turn();
  assert.equal(results.at(-1)?.state, 'started'); audio.stop();
  assert.equal(results.at(-1)?.state, 'cancelled'); assert.ok(Context.all[0].sources[0].disconnected);
});

test('Receiver sestaví WAV jména z dílů, neúplný přenos odmítne a uvolní', async () => {
  const { audio, results } = receiver(); const data = Buffer.from(wav()).toString('base64');
  audio.receive({ v: 1, type: 'audio-data', id: 'name', index: 0, total: 2, data: data.slice(0, 20) });
  audio.receive({ v: 1, type: 'audio-data', id: 'name', index: 1, total: 2, data: data.slice(20) });
  audio.receive({ v: 1, type: 'audio', id: 'name', channel: 'caller', source: { kind: 'wav' } }); await turn();
  assert.equal(results.at(-1)?.state, 'started'); Context.all[0].sources[0].finish();
  audio.receive({ v: 1, type: 'audio', id: 'missing', channel: 'caller', source: { kind: 'wav' } }); await turn();
  assert.equal(results.at(-1)?.state, 'failed');
});

test('Receiver připraví cvakání před losem a sdílí vzorky mezi losy i po odpojení', async () => {
  const { audio, results } = receiver(); audio.prepare(); const context = Context.all[0];
  assert.deepEqual(context.options, { latencyHint: 'playback' });
  for (let i = 0; i < 30; i++) audio.prepare();
  assert.equal(Context.all.length, 1); assert.equal(context.bufferCreates, 1);
  const send = (id: string) => audio.receive({ v: 1, type: 'audio', id, channel: 'wheel', source: { kind: 'wheel', offsetMs: 0 } });
  send('first-wheel'); await turn(); const first = context.sources[0];
  send('second-wheel'); await turn(); assert.ok(first.stopped && first.disconnected);
  assert.equal(context.sources[1].buffer, first.buffer);
  audio.stop(); send('reconnected-wheel'); await turn();
  assert.equal(Context.all.length, 1); assert.equal(context.closeCalls, 0);
  assert.equal(context.sources[2].buffer, first.buffer);
  assert.equal(results.filter(r => r.state === 'started').length, 3);
});

test('TV hlasy používají původní celé WAV, sdílený buffer a nový source pro každé přehrání', async () => {
  const { audio, results } = receiver(); let requests = 0;
  globalThis.fetch = async () => { requests++; return new Response(wav()); };
  for (const id of ['one', 'two']) { audio.receive(file(id)); await turn(); Context.all[0].sources.at(-1)!.finish(); }
  const context = Context.all[0];
  assert.equal(requests, 1); assert.equal(context.decoded.length, 1); assert.deepEqual(context.decoded[0], wav());
  assert.equal(context.sources[0].buffer, context.sources[1].buffer); assert.notEqual(context.sources[0], context.sources[1]);
  assert.equal(context.bufferCreates, 0, 'hlasatel nepřipravuje nepoužitý los');
  assert.deepEqual(results.map(r => r.state), ['started', 'ended', 'started', 'ended']);
});

test('Stejná dynamická jména a pípnutí se dekódují jednou; jiný obsah nevytáhne starý zvuk', async () => {
  const { audio } = receiver();
  sendWav(audio, 'first'); await turn(); Context.all[0].sources[0].finish();
  sendWav(audio, 'repeat'); await turn(); Context.all[0].sources[1].finish();
  assert.equal(Context.all[0].decoded.length, 1); assert.equal(Context.all[0].sources[0].buffer, Context.all[0].sources[1].buffer);
  const other = wav(); new Uint8Array(other)[43] = 1;
  sendWav(audio, 'other', other); await turn();
  assert.equal(Context.all[0].decoded.length, 2); assert.notEqual(Context.all[0].sources[1].buffer, Context.all[0].sources[2].buffer);
});

test('Rychlé nové hlášení zruší čekající dekódování, pozdní buffer nezazní ani nepřepíše cache', async () => {
  const { audio, results } = receiver(); let release!: (value: TestBuffer) => void;
  globalThis.fetch = async () => new Response(wav());
  Context.decodeNext = () => new Promise(resolve => { release = resolve; });
  audio.receive(file('old')); await turn(); assert.equal(results.length, 0);
  audio.receive(file('new')); await turn(); const current = Context.all[0].sources[0].buffer;
  release(buffer(2000)); await turn();
  assert.deepEqual(results.map(r => [r.id, r.state]), [['old', 'cancelled'], ['new', 'started']]);
  Context.all[0].sources[0].finish(); audio.receive(file('again')); await turn();
  assert.equal(Context.all[0].sources[1].buffer, current); assert.equal(Context.all[0].decoded.length, 2);
});

test('Chyba dekodéru, odmítnuté resume i chyba start skončí jednou a uklidí zdroj', async () => {
  const { audio, results } = receiver(); globalThis.fetch = async () => new Response(wav());
  Context.decodeNext = async () => { throw Error('decode failed'); };
  audio.receive(file('decode')); await turn();
  Context.all[0].state = 'suspended'; Context.resumeNext = async () => { throw Error('resume blocked'); };
  audio.receive(file('resume')); await turn();
  Context.all[0].state = 'running'; Context.failStart = true;
  audio.receive(file('start')); await turn();
  assert.deepEqual(results.map(r => r.state), ['failed', 'failed', 'failed']);
  assert.ok(Context.all[0].sources[0].disconnected); audio.stop(); assert.equal(results.length, 3);
});

test('Délku TV klipu řídí zvukové hodiny; JS timeout není náhradou skutečného konce', async t => {
  const { audio, results } = receiver(); globalThis.fetch = async () => new Response(wav());
  t.mock.timers.enable({ apis: ['setTimeout'] });
  audio.prepare(); const context = Context.all[0]; context.currentTime = 42;
  audio.receive({ ...file('short'), durationMs: 200 }); await turn();
  assert.deepEqual(context.sources[0].scheduledStops, [42.2]); t.mock.timers.tick(200);
  assert.deepEqual(results.map(r => r.state), ['started']); context.sources[0].finish();
  assert.equal(results.at(-1)?.state, 'ended');
  audio.receive({ ...file('cancel'), durationMs: 200 }); await turn();
  audio.receive(file('next')); await turn(); t.mock.timers.tick(200);
  assert.equal(results.at(-1)?.id, 'next'); assert.equal(results.at(-1)?.state, 'started'); audio.stop();
  Context.decodeNext = async () => buffer(20000);
  audio.receive({ ...file('maximum', 20), durationMs: 15000 }); await turn();
  assert.deepEqual(context.sources.at(-1)!.scheduledStops, [57]); t.mock.timers.tick(15000);
  assert.equal(results.at(-1)?.state, 'started'); context.sources.at(-1)!.finish();
  assert.equal(results.at(-1)?.state, 'ended');
});

test('Zaseknuté resume i chybějící ended časem selže; pozdní dokončení nic neobnoví', async t => {
  const { audio, results } = receiver(); globalThis.fetch = async () => new Response(wav()); let release!: () => void;
  t.mock.timers.enable({ apis: ['setTimeout'] }); audio.prepare(); Context.all[0].state = 'suspended';
  Context.resumeNext = () => new Promise(resolve => { release = resolve; });
  audio.receive(file('stuck')); await turn(); t.mock.timers.tick(15000); release(); await turn();
  assert.deepEqual(results.map(r => r.state), ['failed']); assert.equal(Context.all[0].sources.length, 0);
  audio.receive(file('no-ended')); await turn(); t.mock.timers.tick(6300);
  assert.deepEqual(results.map(r => r.state), ['failed', 'started', 'failed']);
  assert.ok(Context.all[0].sources[0].disconnected); Context.all[0].sources[0].finish(); assert.equal(results.length, 3);
});

test('Hlas, fanfára a los sdílejí jeden kontext; zrušení hlasu nezasáhne ostatní kanály', async () => {
  const { audio, results } = receiver(); globalThis.fetch = async () => new Response(wav());
  audio.receive(file('voice')); audio.receive({ ...file('checkout'), channel: 'checkout' });
  audio.receive({ v: 1, type: 'audio', id: 'draw', channel: 'wheel', source: { kind: 'wheel', offsetMs: 0 } }); await turn();
  assert.equal(Context.all.length, 1); assert.equal(Context.all[0].sources.length, 3);
  assert.equal(results.filter(r => r.state === 'started').length, 3);
  audio.receive({ v: 1, type: 'audio-cancel', id: 'voice' });
  assert.equal(Context.all[0].sources.filter(source => source.stopped).length, 1);
  audio.stop(); assert.equal(results.filter(r => r.state === 'cancelled').length, 3);
  assert.ok(Context.all[0].sources.every(source => source.disconnected));
});

test('Neplatný nebo příliš velký WAV nedojde do dekodéru ani nevytvoří zdroj', async () => {
  const { audio, results } = receiver(); globalThis.fetch = async () => new Response(new ArrayBuffer(44));
  audio.receive(file('invalid')); await turn();
  const huge = new Uint8Array(2_097_153); huge.set(new Uint8Array(wav()));
  globalThis.fetch = async () => new Response(huge); audio.receive(file('huge')); await turn();
  assert.deepEqual(results.map(r => r.state), ['failed', 'failed']);
  assert.equal(Context.all[0].decoded.length, 0); assert.equal(Context.all[0].sources.length, 0);
});

test('TV cache má nejvýše 48 položek a zachová skutečně nedávno používané zvuky', async () => {
  const { audio } = receiver(); let requests = 0;
  globalThis.fetch = async () => { requests++; return new Response(wav()); };
  const play = async (id: string, score: number) => { audio.receive(file(id, score)); await turn(); Context.all[0].sources.at(-1)!.finish(); };
  for (let score = 0; score < 48; score++) await play(`score-${score}`, score);
  await play('refresh-zero', 0); assert.equal(requests, 48);
  await play('new', 48); await play('hot-zero', 0); assert.equal(requests, 49);
  await play('evicted-one', 1); assert.equal(requests, 50);
});

test('TV cache omezuje skutečné PCM bajty, nadměrný jednotlivý zvuk neuchovává', async () => {
  const { audio } = receiver(); let requests = 0; Context.defaultLength = 3 * 1024 * 1024 / 4;
  globalThis.fetch = async () => { requests++; return new Response(wav()); };
  const play = async (id: string, score: number) => { audio.receive(file(id, score)); await turn(); Context.all[0].sources.at(-1)!.finish(); };
  await play('a', 1); await play('b', 2); await play('c', 3);
  await play('hot-b', 2); await play('hot-c', 3); assert.equal(requests, 3, 'dvě 3MiB nahrávky se vejdou');
  await play('old-a', 1); assert.equal(requests, 4, 'třetí 3MiB nahrávka vytlačila nejstarší');
  Context.defaultLength = TV_AUDIO_CACHE_BYTES / 4;
  await play('huge-a', 4); await play('huge-b', 4); assert.equal(requests, 6, '8MiB PCM plus klíč překračuje rozpočet cache');
});

test('Souběžné dekódování stejného souboru sdílí uložený buffer a nezapočte paměť dvakrát', async () => {
  const { audio } = receiver(); let requests = 0; Context.defaultLength = 3 * 1024 * 1024 / 4;
  globalThis.fetch = async () => { requests++; return new Response(wav()); };
  audio.receive(file('voice', 1)); audio.receive({ ...file('checkout', 1), channel: 'checkout' }); await turn();
  assert.equal(Context.all[0].sources[0].buffer, Context.all[0].sources[1].buffer);
  audio.stop(); audio.receive(file('other', 2)); await turn(); audio.stop();
  audio.receive(file('cached', 1)); await turn(); assert.equal(requests, 2, 'stejný soubor se stáhne a dekóduje jen jednou, oba buffery se vejdou');
  assert.equal(Context.all[0].decoded.length, 2);
});

test('Ukončení receiveru zavře kontext jednou a pozdní dekódování už nic neobnoví', async () => {
  const { audio, results } = receiver(); let release!: (value: TestBuffer) => void;
  globalThis.fetch = async () => new Response(wav()); Context.decodeNext = () => new Promise(resolve => { release = resolve; });
  audio.receive(file('late')); await turn(); audio.dispose(); audio.dispose(); release(buffer()); await turn();
  assert.equal(Context.all[0].closeCalls, 1); assert.equal(Context.all[0].sources.length, 0);
  assert.deepEqual(results.map(r => r.state), ['cancelled']);
  audio.prepare(); audio.receive(file('ignored')); await turn(); assert.equal(Context.all.length, 1); assert.equal(results.length, 1);
});

test('Tichá příprava nesmí přerušit hlas, vytvořit source ani obnovit pozastavený kontext', async () => {
  const { audio, results } = receiver(); let requests = 0;
  globalThis.fetch = async () => { requests++; return new Response(wav()); };
  audio.receive(file('playing', 1)); await turn();
  const context = Context.all[0], source = context.sources[0]; context.state = 'suspended';
  audio.receive({ ...file('warm', 2), type: 'audio-prepare' }); await turn();
  assert.equal(context.state, 'suspended'); assert.equal(context.sources.length, 1); assert.equal(source.stopped, false);
  assert.deepEqual(results.at(-1), { v: 1, type: 'audio-result', id: 'warm', state: 'ready', cached: true });
  audio.receive(file('use-warm', 2)); await turn();
  assert.equal(requests, 2); assert.equal(context.decoded.length, 2); assert.equal(context.sources.length, 2);
  assert.equal(context.state, 'running'); assert.equal(source.stopped, true);
});

test('Zrušení tiché přípravy zachová společné načítání pro skutečné přehrání', async () => {
  const { audio, results } = receiver(); let release!: (response: Response) => void; let signal: AbortSignal | undefined; let requests = 0;
  globalThis.fetch = (_input, options) => { requests++; signal = options?.signal as AbortSignal; return new Promise(resolve => { release = resolve; }); };
  audio.receive({ ...file('warm'), type: 'audio-prepare' }); audio.receive(file('play'));
  audio.receive({ v: 1, type: 'audio-cancel', id: 'warm' }); assert.equal(signal?.aborted, false);
  release(new Response(wav())); await turn();
  assert.equal(requests, 1); assert.equal(Context.all[0].decoded.length, 1); assert.equal(Context.all[0].sources.length, 1);
  assert.deepEqual(results.map(r => [r.id, r.state]), [['warm', 'cancelled'], ['play', 'started']]);
});

test('Odkaz na dynamický WAV po vyřazení cache vyžádá plný přenos se stejným id právě jednou', async () => {
  const { audio, results } = receiver(), key = 'a'.repeat(64), data = Buffer.from(wav()).toString('base64');
  const reference = { v: 1 as const, type: 'audio' as const, id: 'name', channel: 'caller' as const, source: { kind: 'cached' as const, key } };
  audio.receive(reference); assert.equal(results.at(-1)?.state, 'missing'); assert.equal(Context.all.length, 0);
  audio.receive({ v: 1, type: 'audio-data', id: 'name', index: 0, total: 1, data });
  audio.receive({ ...reference, source: { kind: 'wav', key } }); await turn();
  assert.equal(results.at(-1)?.state, 'started'); assert.equal(results.at(-1)?.cached, true);
  audio.receive(reference); assert.equal(Context.all[0].sources.length, 1);
  Context.all[0].sources[0].finish(); audio.receive({ ...reference, id: 'again' }); await turn();
  assert.equal(Context.all[0].decoded.length, 1); assert.equal(Context.all[0].sources.length, 2);
  audio.stop(); globalThis.fetch = async () => new Response(wav());
  for (let score = 0; score < 48; score++) { audio.receive(file(`evict-${score}`, score)); await turn(); audio.stop(); }
  audio.receive({ ...reference, id: 'evicted' }); assert.equal(results.at(-1)?.state, 'missing');
});

test('Protokol přípravy a odkazů přijímá omezené klíče a zakazuje časovaný či wheel preload', () => {
  const message = { ...file('warm'), type: 'audio-prepare' }, key = 'ab'.repeat(32);
  assert.ok(readTvAudioMessage(message)); assert.ok(readTvAudioMessage({ ...message, source: { kind: 'cached', key } }));
  assert.ok(readTvAudioMessage({ ...message, source: { kind: 'wav', key } }));
  for (const patch of [{ durationMs: 200 }, { source: { kind: 'wheel', offsetMs: 0 } }, { source: { kind: 'cached', key: '../bad' } }, { source: { kind: 'wav', key: 'A'.repeat(64) } }]) assert.equal(readTvAudioMessage({ ...message, ...patch }), undefined);
});

test('Příprava a přehrání stejného lokálního blobu sdílejí převod; starý receiver se nepředehřívá', async t => {
  setTelevisionSoundEnabled(true);
  const url = createAudioBlob(new Uint8Array(wav())), blob = getAudioBlob(url)!;
  const original = blob.arrayBuffer.bind(blob); let reads = 0;
  t.mock.method(blob, 'arrayBuffer', () => { reads++; return original(); });
  const prepared: TvAudioRequest[] = [], played: TvAudioRequest[] = [];
  setTelevisionAudioOutput({ play: async value => { played.push(value); return true; }, prepare: async value => { prepared.push(value); return true; }, cancel() {} });
  try {
    await Promise.all([prepareTelevisionAudio({ kind: 'local', url })!.finished, playTelevisionAudio({ kind: 'local', url }, 'caller')!.finished]);
    assert.equal(reads, 1); assert.equal(prepared.length, 1); assert.equal(played.length, 1); assert.equal(prepared[0].source, played[0].source);
    await playTelevisionAudio({ kind: 'local', url }, 'caller', 200)!.finished; assert.equal(reads, 2, 'časovaný originál má vlastní variantu');
    setTelevisionAudioOutput({ play: async () => true, cancel() {} });
    assert.equal(prepareTelevisionAudio({ kind: 'local', url }), undefined);
  } finally { releaseAudioBlob(url); }
});
test('vypnutí hlasatele zruší aktivní a čekající skóre, ale nechá hrát herní efekt', async () => {
  prepare();
  const one = caller.handle({ kind: 'visit', darts: [], total: 60 }, true);
  const two = caller.handle({ kind: 'visit', darts: [], total: 100 }, true);
  const effect = caller.enqueueTurnSound('miss');
  await turn(); assert.equal(AudioStub.all.length, 1);
  setCallerEnabled(false); await Promise.all([one, two]); await turn();
  assert.equal(AudioStub.all[0].paused, true); assert.equal(AudioStub.all.length, 2);
  assert.equal(AudioStub.all[1].url, '/sounds/game/miss.wav');
  AudioStub.all[1].finish(); await effect;
});

test('změna hlasu zruší starou frontu a nové skóre použije nový hlas', async t => {
  prepare(); const voice = getCallerVoice(); t.after(() => setCallerVoice(voice));
  const old = caller.handle({ kind: 'visit', darts: [], total: 60 }, true);
  const queued = caller.handle({ kind: 'visit', darts: [], total: 100 }, true);
  await turn(); setCallerVoice(voice === 'eliska' ? 'martin' : 'eliska'); await Promise.all([old, queued]);
  const next = caller.handle({ kind: 'visit', darts: [], total: 80 }, true); await turn();
  assert.equal(AudioStub.all.length, 2); assert.equal(AudioStub.all[0].paused, true);
  assert.equal(AudioStub.all[1].url, `/sounds/cs/${getCallerVoice()}/score/80.wav`);
  AudioStub.all[1].finish(); await next;
});

test('zrušení TV hlasu nečeká na pozdní potvrzení a nepřejde na PC', async () => {
  prepare(); setTelevisionSoundEnabled(true);
  let finish!: (handled: boolean) => void; const cancellations: string[] = [];
  setTelevisionAudioOutput({ play: () => new Promise(resolve => { finish = resolve; }), cancel: id => { cancellations.push(id); } });
  const spoken = caller.handle({ kind: 'visit', darts: [], total: 60 }, true); await turn();
  setCallerEnabled(false); await spoken;
  assert.equal(cancellations.length, 1); assert.equal(AudioStub.all.length, 0);
  finish(false); await turn(); assert.equal(AudioStub.all.length, 0);
});

test('vypnutí hlasatele uvolní i čekání na syntézu jména bez pozdějšího přehrání', async t => {
  prepare(); let generated!: (url: string) => void;
  t.mock.method(playerSpeech, 'prepare', () => new Promise<string>(resolve => { generated = resolve; }));
  const announced = caller.enqueuePlayer('Anna', () => true); await turn();
  setCallerEnabled(false); await announced;
  generated('blob:old-name'); await turn(); assert.equal(AudioStub.all.length, 0);
});
