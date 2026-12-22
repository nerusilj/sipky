import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as turn } from 'node:timers/promises';
import { readTvAudioMessage, validTvAudioPath } from '../src/cast/audioProtocol.ts';
import type { TvAudioRequest, TvAudioResult } from '../src/cast/audioProtocol.ts';
import { ReceiverAudio } from '../src/cast/receiverAudio.ts';
import { playTelevisionAudio, setTelevisionAudioOutput, televisionSoundSource } from '../src/caller/televisionAudio.ts';
import { createAudioBlob, releaseAudioBlob, getAudioBlob } from '../src/caller/audioBlob.ts';
import { SHOOTER_TIME_WAV_BASE64 } from '../src/caller/shooterTimeEmbedded.ts';
import { caller } from '../src/caller/caller.ts';
import { isSoundEnabled, isCallerEnabled, setSoundEnabled, setCallerEnabled, isTelevisionSoundEnabled, setTelevisionSoundEnabled, getCallerVoice, setCallerVoice } from '../src/settings.ts';
import { playerSpeech } from '../src/caller/playerSpeech.ts';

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
function prepare() {
  setSoundEnabled(true); setCallerEnabled(true); AudioStub.all = [];
  Object.defineProperty(globalThis, 'Audio', { configurable: true, value: AudioStub });
}
afterEach(() => {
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

class BufferSource {
  buffer?: { duration: number }; onended: (() => void) | null = null; stopped = false;
  connect() {} disconnect() {}
  start() {} stop() { this.stopped = true; }
  finish() { this.onended?.(); }
}
class Context {
  static all: Context[] = [];
  state = 'running'; sampleRate = 44100; currentTime = 0; destination = {};
  sources: BufferSource[] = [];
  options?: AudioContextOptions;
  bufferCreates = 0;
  constructor(options?: AudioContextOptions) { this.options=options;Context.all.push(this); }
  async resume() { this.state = 'running'; }
  async decodeAudioData(_bytes: ArrayBuffer) { return { duration: 1.3 }; }
  createBuffer(_channels: number, length: number, rate: number) { this.bufferCreates++;return { duration: length / rate, getChannelData: () => new Float32Array(length) }; }
  createBufferSource() { const node = new BufferSource(); this.sources.push(node); return node; }
}
function receiver() {
  Context.all = [];
  Object.defineProperty(globalThis, 'AudioContext', { configurable: true, value: Context });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { baseURI: 'https://example.test/sipky/receiver.html' } });
  const results: TvAudioResult[] = [];
  return { audio: new ReceiverAudio(result => results.push(result)), results };
}
const file = (id: string) => ({ v: 1 as const, type: 'audio' as const, id, channel: 'caller' as const, source: { kind: 'file' as const, path: '/sounds/cs/eliska/target/bull.wav' } });
function wav() { const bytes = new Uint8Array(44); bytes.set([82,73,70,70]); bytes.set([87,65,86,69],8); return bytes.buffer; }

test('Receiver potvrdí začátek a teprve skutečný konec audia; opakovaná zpráva nezopakuje zvuk', async () => {
  const { audio, results } = receiver(); let requested = '';
  globalThis.fetch = async input => { requested = String(input); return new Response(wav()); };
  audio.receive(file('bull-1')); await turn();
  assert.equal(requested, 'https://example.test/sipky/sounds/cs/eliska/target/bull.wav');
  assert.deepEqual(results.map(r => r.state), ['started']);
  Context.all[0].sources[0].finish(); assert.deepEqual(results.map(r => r.state), ['started', 'ended']);
  audio.receive(file('bull-1')); await turn(); assert.equal(Context.all[0].sources.length, 1);
  audio.stop();
});

test('Receiver zruší i čekající stažení a souběžné zvuky při odpojení; staré načtení nezazní', async () => {
  const { audio, results } = receiver(); let release!: (response: Response) => void;
  globalThis.fetch = () => new Promise(resolve => { release = resolve; });
  audio.receive(file('slow')); audio.receive({ v: 1, type: 'audio-cancel', id: 'slow' });
  release(new Response(wav())); await turn();
  assert.deepEqual(results.map(r => r.state), ['cancelled']); assert.equal(Context.all[0].sources.length, 0);
  audio.receive({ v: 1, type: 'audio', id: 'wheel', channel: 'wheel', source: { kind: 'wheel', offsetMs: 0 } }); await turn();
  assert.equal(results.at(-1)?.state, 'started'); audio.stop();
  assert.equal(results.at(-1)?.state, 'cancelled'); assert.ok(Context.all[0].sources[0].stopped);
});

test('Receiver sestaví WAV jména z dílů, neúplný přenos odmítne a uvolní', async () => {
  const { audio, results } = receiver();
  const data = Buffer.from(wav()).toString('base64');
  audio.receive({ v: 1, type: 'audio-data', id: 'name', index: 0, total: 2, data: data.slice(0, 20) });
  audio.receive({ v: 1, type: 'audio-data', id: 'name', index: 1, total: 2, data: data.slice(20) });
  audio.receive({ v: 1, type: 'audio', id: 'name', channel: 'caller', source: { kind: 'wav' } }); await turn();
  assert.equal(results.at(-1)?.state, 'started'); Context.all[0].sources[0].finish();
  audio.receive({ v: 1, type: 'audio', id: 'missing', channel: 'caller', source: { kind: 'wav' } }); await turn();
  assert.equal(results.at(-1)?.state, 'failed'); audio.stop();
});

test('Receiver připraví cvakání před losem a sdílí vzorky mezi losy i po odpojení', async () => {
  const { audio, results } = receiver();
  audio.prepare();
  const context = Context.all[0];
  assert.deepEqual(context.options,{latencyHint:'playback'},'stejný souvislý režim platí také pro hlasy X01');
  for(let i=0;i<30;i++)audio.prepare();
  assert.equal(Context.all.length,1,'stavové snímky nezakládají další kontexty');
  assert.equal(context.bufferCreates,1,'cvakání vznikne jednou, nikoli při každém snímku');
  const send = (id: string) => audio.receive({ v: 1, type: 'audio', id, channel: 'wheel', source: { kind: 'wheel', offsetMs: 0 } });
  send('first-wheel'); await turn();
  const first = context.sources[0];
  send('second-wheel'); await turn();
  assert.ok(first.stopped, 'starý los se zruší');
  assert.equal(context.sources[1].buffer, first.buffer, 'nový los nevyrábí nový zvukový buffer');
  audio.stop();
  send('reconnected-wheel'); await turn();
  assert.equal(Context.all.length, 1);
  assert.equal(context.sources[2].buffer, first.buffer);
  assert.equal(results.filter(r => r.state === 'started').length, 3);
  audio.stop();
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
