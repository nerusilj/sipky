import test, { afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as turn } from 'node:timers/promises';
import { createShooterWheelSamples } from '../src/caller/shooterWheelClip.ts';
import { shooterWheelSound } from '../src/caller/shooterWheelSound.ts';
import { caller } from '../src/caller/caller.ts';
import * as store from '../src/game/shooterStore.ts';
import { DEFAULT_SHOOTER_SETTINGS } from '../src/game/shooter.ts';
import { SHOOTER_DRAW_MS, SHOOTER_DRAW_SPIN_MS } from '../src/game/shooterDraw.ts';
import { isSoundEnabled, isCallerEnabled, setSoundEnabled, setCallerEnabled } from '../src/settings.ts';

const originalContext = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext');
const soundBefore = isSoundEnabled(), callerBefore = isCallerEnabled();
let now = 0;
class Source {
  buffer?: { duration: number };
  onended: (() => void) | null = null;
  started?: [number, number]; stopped = false; disconnected = false;
  connect() {}
  disconnect() { this.disconnected = true; }
  start(at: number, offset: number) { this.started = [at, offset]; }
  stop() { this.stopped = true; }
}
class Context {
  static all: Context[] = [];
  state = 'running'; currentTime = 4; sampleRate = 44100; destination = {};
  sources: Source[] = [];
  resume = async () => { this.state = 'running'; };
  constructor() { Context.all.push(this); }
  createBuffer(_channels: number, length: number, rate: number) {
    const data = new Float32Array(length);
    return { duration: length / rate, getChannelData: () => data };
  }
  createBufferSource() { const source = new Source(); this.sources.push(source); return source; }
}
function prepare() {
  setCallerEnabled(false); setSoundEnabled(true); now = 0;
  Object.defineProperty(globalThis, 'AudioContext', { configurable: true, value: Context });
  mock.method(performance, 'now', () => now);
}
afterEach(() => {
  store.endShooter(); shooterWheelSound.stop(); mock.restoreAll();
  for (const context of Context.all) context.state = 'closed';
  Context.all = [];
  setSoundEnabled(soundBefore); setCallerEnabled(callerBefore);
  if (originalContext) Object.defineProperty(globalThis, 'AudioContext', originalContext);
  else Reflect.deleteProperty(globalThis, 'AudioContext');
});

test('Kolo: mono klip neklipuje a závěrečné klapnutí je až na hranici odhalení', () => {
  for (const rate of [22050, 44100, 48000]) {
    const samples = createShooterWheelSamples(rate);
    assert.ok(samples.every(value => Number.isFinite(value) && Math.abs(value) < 1));
    assert.ok(samples.slice(0, rate / 4).some(value => Math.abs(value) > .05));
    const spinSeconds = SHOOTER_DRAW_SPIN_MS / 1000;
    assert.ok(samples.slice(rate * (spinSeconds - .08), rate * spinSeconds).every(value => value === 0));
    assert.ok(samples.slice(rate * SHOOTER_DRAW_SPIN_MS / 1000).some(value => Math.abs(value) > .15));
    assert.ok(samples.length / rate < SHOOTER_DRAW_MS / 1000);
  }
});

test('Kolo: při ztišení ani nevytvoří audio, vypnutí přeruší právě hraný klip', () => {
  prepare(); setSoundEnabled(false); shooterWheelSound.start();
  assert.equal(Context.all.length, 0);
  setSoundEnabled(true); shooterWheelSound.start();
  const context = Context.all[0], source = context.sources[0];
  assert.deepEqual(source.started, [4, 0]);
  setSoundEnabled(false);
  assert.ok(source.stopped && source.disconnected);
  setSoundEnabled(true);
  assert.equal(context.sources.length, 1);
});

test('Kolo: opožděné povolení audia zachová synchronizaci, pauza zneplatní čekající přehrání', async () => {
  prepare(); shooterWheelSound.start(); shooterWheelSound.stop();
  const context = Context.all[0];
  context.state = 'suspended';
  let release!: () => void;
  context.resume = () => new Promise(resolve => { release = () => { context.state = 'running'; resolve(); }; });
  shooterWheelSound.start(); now = 650; release(); await turn();
  assert.deepEqual(context.sources.at(-1)?.started, [4, .65]);
  context.state = 'suspended';
  shooterWheelSound.start(); shooterWheelSound.stop();
  const count = context.sources.length;
  release(); await turn();
  assert.equal(context.sources.length, count);
  assert.ok(context.sources.at(-1)?.stopped);
});

test('Kolo: audio povolené až po dohrání losu nezazní dodatečně', async () => {
  prepare(); shooterWheelSound.start(); shooterWheelSound.stop();
  const context = Context.all[0]; context.state = 'suspended';
  let release!: () => void;
  context.resume = () => new Promise(resolve => { release = () => { context.state = 'running'; resolve(); }; });
  shooterWheelSound.start(); now = 5000; release(); await turn();
  assert.equal(context.sources.length, 1);
});

test('Kolo: chybějící nebo odmítnuté audio nevyhodí chybu ani nezačne opožděně hrát', async () => {
  prepare(); Reflect.deleteProperty(globalThis, 'AudioContext');
  assert.doesNotThrow(() => shooterWheelSound.start());
  Object.defineProperty(globalThis, 'AudioContext', { configurable: true, value: Context });
  shooterWheelSound.start(); shooterWheelSound.stop();
  const context = Context.all[0]; context.state = 'suspended';
  context.resume = async () => { throw new Error('Autoplay blocked'); };
  shooterWheelSound.start(); await turn();
  assert.equal(context.sources.length, 1);
});

test('Shooter: cvakání čeká na celé hlášení, jeden los je spustí jednou a pauza ho ukončí', async () => {
  prepare(); setCallerEnabled(true);
  let release!: () => void;
  mock.method(caller, 'enqueuePlayer', () => new Promise<void>(resolve => { release = resolve; }));
  const starts = mock.method(shooterWheelSound, 'start', () => {});
  const stops = mock.method(shooterWheelSound, 'stop', () => {});
  store.startShooter(DEFAULT_SHOOTER_SETTINGS, [{ id: 'Anna', name: 'Anna', color: '#fff' }], 765);
  assert.equal(store.getShooterSnapshot().clock.phase, 'announcing');
  assert.equal(starts.mock.calls.length, 0);
  now = 6000; release(); await turn();
  assert.equal(store.getShooterSnapshot().clock.phase, 'drawing');
  assert.equal(starts.mock.calls.length, 1);
  assert.equal(starts.mock.calls[0].arguments[0], now);
  now += SHOOTER_DRAW_SPIN_MS; store.tickShooterClock();
  assert.equal(store.getShooterSnapshot().clock.drawStage, 'reveal');
  assert.equal(starts.mock.calls.length, 1);
  const stopped = stops.mock.calls.length;
  store.pauseShooter(); assert.ok(stops.mock.calls.length > stopped);
  store.endShooter(); release(); await turn();
  assert.equal(starts.mock.calls.length, 1);
});

test('Shooter: bez losování není cvakání, konec roztočeného zápasu zastaví zvuk', () => {
  prepare();
  const starts = mock.method(shooterWheelSound, 'start', () => {});
  const stops = mock.method(shooterWheelSound, 'stop', () => {});
  const players = [{ id: 'Anna', name: 'Anna', color: '#fff' }];
  store.startShooter({ ...DEFAULT_SHOOTER_SETTINGS, roulette: false }, players, 765);
  assert.equal(starts.mock.calls.length, 0);
  store.startShooter(DEFAULT_SHOOTER_SETTINGS, players, 765);
  assert.equal(starts.mock.calls.length, 1);
  const stopped = stops.mock.calls.length;
  store.endShooter(); assert.ok(stops.mock.calls.length > stopped);
  now += 10000; store.tickShooterClock();
  assert.equal(starts.mock.calls.length, 1);
});

test('Shooter: pomalá první inicializace audia neukrojí začátek zvuku ani čas losu', () => {
  prepare();
  class SlowContext extends Context { constructor() { super(); now += 350; } }
  Object.defineProperty(globalThis, 'AudioContext', { configurable: true, value: SlowContext });
  store.startShooter(DEFAULT_SHOOTER_SETTINGS, [{ id: 'Anna', name: 'Anna', color: '#fff' }], 765);
  assert.equal(now, 350);
  assert.equal(store.getShooterSnapshot().clock.remainingMs, SHOOTER_DRAW_MS);
  assert.deepEqual(Context.all[0].sources[0].started, [4, 0]);
});
