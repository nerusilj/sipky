import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setImmediate as turn } from 'node:timers/promises';
import { TURN_SOUNDS } from '../src/caller/turnSounds.ts';

const storage = new Map<string, string>([['sipky.soundEnabled', 'false']]);
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => storage.set(key, value),
} });
class AudioStub {
  static instances: AudioStub[] = [];
  onended?: () => void; onpause?: () => void; onerror?: () => void;
  ended = false;
  paused = false;
  readonly url: string;
  constructor(url: string) { this.url = url; AudioStub.instances.push(this); }
  play() { return Promise.resolve(); }
  pause() { this.paused = true; this.onpause?.(); }
  finish() { this.ended = true; this.onended?.(); }
}
Object.defineProperty(globalThis, 'Audio', { configurable: true, value: AudioStub });
const { caller } = await import('../src/caller/caller.ts');
const { celebrate } = await import('../src/effects/confetti.ts');
const { isSoundEnabled, setSoundEnabled, isCallerEnabled, getCallerVoice, isEffectActive } = await import('../src/settings.ts');
const { setCallerEnabled, setCallerVoice, setEffectsEnabled } = await import('../src/settings.ts');
const { reactToVisit } = await import('../src/reactions.ts');
const { dismissEffect, getActiveEffect } = await import('../src/effects/effects.ts');

test('nový tón Shooteru trvá přesně jako skutečné MIMO a přirozeně dohasne, plná výherní fanfára zůstane celá', async () => {
  const wav = readFileSync(new URL('../public/sounds/game/miss.wav', import.meta.url));
  let dataSize = 0;
  for (let offset = 12; offset + 8 <= wav.length;) {
    const size = wav.readUInt32LE(offset + 4);
    if (wav.toString('ascii', offset, offset + 4) === 'data') { dataSize = size; break; }
    offset += 8 + size + size % 2;
  }
  assert.ok(dataSize > 0);
  assert.equal(TURN_SOUNDS.shooterHit.durationMs, dataSize / wav.readUInt32LE(28) * 1000);
  const hitWav = readFileSync(new URL('../public/sounds/game/shooter-hit.wav', import.meta.url));
  assert.equal(hitWav.readUInt32LE(40) / hitWav.readUInt32LE(28) * 1000, TURN_SOUNDS.shooterHit.durationMs);
  assert.ok(hitWav.subarray(-4410).every(byte => byte === 0), 'tón dozněl před koncem souboru, nevzniká useknutí');
  const originalSound = isSoundEnabled();
  try {
    mock.timers.enable({ apis: ['setTimeout'] }); setSoundEnabled(true);
    let finished = false;
    const hit = caller.enqueueTurnSound('shooterHit').then(() => { finished = true; });
    await turn();
    const audio = AudioStub.instances.at(-1)!;
    assert.equal(audio.url, '/sounds/game/shooter-hit.wav');
    mock.timers.tick(849); await turn();
    assert.equal(finished, false); assert.equal(audio.paused, false);
    mock.timers.tick(1); await hit;
    assert.equal(finished, true); assert.equal(audio.paused, true);
    const win = caller.enqueueTurnSound('checkout'); await turn();
    const full = AudioStub.instances.at(-1)!;
    mock.timers.tick(850); await turn(); assert.equal(full.paused, false);
    full.finish(); await win;
  } finally { caller.stop(); mock.timers.reset(); setSoundEnabled(originalSound); AudioStub.instances = []; }
});

test('Radkovina zobrazí animaci a ohlásí pouze součet 29 oběma hlasy; Ambrožovka má dál vlastní hlášku', async () => {
  const voiceBefore = getCallerVoice(), callerBefore = isCallerEnabled(), soundBefore = isSoundEnabled();
  const audioBefore = AudioStub.instances.slice(), effectsBefore = isEffectActive('ambrozovina');
  const visit = (numbers: number[]) => ({ kind: 'visit' as const, total: numbers.reduce((a, b) => a + b, 0),
    darts: numbers.map(number => ({ name: `S${number}`, number, multiplier: 1, score: number })) });
  try {
    setSoundEnabled(true); setCallerEnabled(true); setEffectsEnabled(true);
    for (const voice of ['eliska', 'martin'] as const) {
      setCallerVoice(voice);
      const before = AudioStub.instances.length;
      const speaking = reactToVisit(visit([7, 19, 3]));
      assert.equal(getActiveEffect()?.id, 'radkovina');
      assert.deepEqual(AudioStub.instances.slice(before).map(audio => audio.url), [`/sounds/cs/${voice}/score/29.wav`]);
      AudioStub.instances.at(-1)!.finish();
      await speaking;
      assert.equal(AudioStub.instances.length, before + 1, 'po součtu nenásleduje vlastní hláška');
      dismissEffect();
    }
    setCallerEnabled(false);
    const beforeMuted = AudioStub.instances.length;
    await reactToVisit(visit([19, 3, 7]));
    assert.equal(getActiveEffect()?.id, 'radkovina');
    assert.equal(AudioStub.instances.length, beforeMuted);
    dismissEffect();

    setCallerEnabled(true);
    const beforeAmbroz = AudioStub.instances.length;
    const ambroz = reactToVisit(visit([1, 20, 5]));
    assert.equal(getActiveEffect()?.id, 'ambrozovina');
    assert.deepEqual(AudioStub.instances.slice(beforeAmbroz).map(audio => audio.url), ['/sounds/cs/martin/fun/ambrozovina.wav']);
    AudioStub.instances.at(-1)!.finish();
    await ambroz;
    assert.equal(AudioStub.instances.length, beforeAmbroz + 1);
  } finally {
    dismissEffect(); caller.stop(); setCallerVoice(voiceBefore); setCallerEnabled(callerBefore); setSoundEnabled(soundBefore);
    setEffectsEnabled(effectsBefore); AudioStub.instances = audioBefore;
  }
});

test('ztišení se načte z nastavení, umlčí všechny nahrávky a zachová nastavení hlasatele a efektů', async () => {
  assert.equal(isSoundEnabled(), false);
  const preferences = [isCallerEnabled(), getCallerVoice(), isEffectActive('ambrozovina')];
  const visit = { kind: 'visit' as const, darts: [], total: 60 };
  await caller.handle(visit, true);
  await caller.enqueuePhrase('ambrozovina');
  await caller.enqueueTurnSound('bust');
  await caller.enqueueTurnSound('miss');
  celebrate();
  await caller.play(180);
  await caller.playPhrase('ambrozovina');
  await caller.enqueuePlayer('Radek', () => true);
  assert.equal(AudioStub.instances.length, 0);
  assert.equal(caller.get().log[0].total, 60);

  setSoundEnabled(true);
  const active = caller.handle(visit, true);
  const queued = caller.enqueuePhrase('ambrozovina');
  assert.equal(AudioStub.instances.length, 1);
  celebrate();
  assert.equal(AudioStub.instances.length, 2);
  assert.equal(AudioStub.instances[1].url, '/sounds/game/applause.wav');
  assert.equal(AudioStub.instances[0].paused, false, 'fanfára nepřeruší hlášení skóre');
  setSoundEnabled(false);
  assert.equal(AudioStub.instances[0].paused, true);
  assert.equal(AudioStub.instances[1].paused, true);
  await Promise.all([active, queued]);
  assert.equal(AudioStub.instances.length, 2);
  assert.equal(caller.get().playing, undefined);
  assert.equal(storage.get('sipky.soundEnabled'), 'false');
  assert.deepEqual([isCallerEnabled(), getCallerVoice(), isEffectActive('ambrozovina')], preferences);

  setSoundEnabled(true);
  const resumed = caller.handle(visit, true);
  assert.equal(AudioStub.instances.length, 3);
  AudioStub.instances[2].finish();
  await resumed;
  assert.equal(storage.get('sipky.soundEnabled'), 'true');
});

test('vypnutí zvuku při načítání desktopového WAV zabrání opožděnému přehrání', async () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const originalTauri = Object.getOwnPropertyDescriptor(globalThis, 'isTauri');
  const before = AudioStub.instances.length;
  let complete!: (response: ArrayBuffer) => void;
  try {
    Object.defineProperty(globalThis, 'isTauri', { configurable: true, value: true });
    Object.defineProperty(globalThis, 'window', { configurable: true, value: { __TAURI_INTERNALS__: { invoke: () => new Promise(resolve => { complete = resolve; }) } } });
    setSoundEnabled(true);
    const playing = caller.play(180);
    setSoundEnabled(false);
    complete(new Uint8Array([82,73,70,70,4,0,0,0,87,65,86,69]).buffer);
    await playing;
    assert.equal(AudioStub.instances.length, before);
    assert.equal(caller.get().playing, undefined);
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else Reflect.deleteProperty(globalThis, 'window');
    if (originalTauri) Object.defineProperty(globalThis, 'isTauri', originalTauri);
    else Reflect.deleteProperty(globalThis, 'isTauri');
  }
});
