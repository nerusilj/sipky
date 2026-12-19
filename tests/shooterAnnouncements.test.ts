import test, { afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as turn } from 'node:timers/promises';
import * as store from '../src/game/shooterStore.ts';
import { DEFAULT_SHOOTER_SETTINGS } from '../src/game/shooter.ts';
import { SHOOTER_DRAW_MS } from '../src/game/shooterDraw.ts';
import { makeDart } from '../src/game/x01.ts';
import { caller } from '../src/caller/caller.ts';
import { playerSpeech } from '../src/caller/playerSpeech.ts';
import { isCallerEnabled, isSoundEnabled, setCallerEnabled, setSoundEnabled, setLegAutoCalibrationEnabled } from '../src/settings.ts';
import { legCalibration } from '../src/game/legCalibration.ts';
import { readCastMessage, shooterDisplay } from '../src/cast/protocol.ts';

const players = ['Anna', 'Petr'].map(name => ({ id: name, name, color: '#fff' }));
const settings = { ...DEFAULT_SHOOTER_SETTINGS, variant: 'dart', seconds: 'random' } as const;
const soundBefore = isSoundEnabled(), callerBefore = isCallerEnabled();
const originalAudio = Object.getOwnPropertyDescriptor(globalThis, 'Audio');
class AudioStub {
  static all: AudioStub[] = [];
  onended?: () => void; onpause?: () => void; onerror?: () => void;
  ended = false;
  url: string;
  constructor(url: string) { this.url = url; AudioStub.all.push(this); }
  play() { return Promise.resolve(); }
  pause() { if (!this.ended) this.onpause?.(); }
  finish() { this.ended = true; this.onended?.(); }
}
let now = 0;
function prepare() {
  store.endShooter(); AudioStub.all = []; now = 0;
  Object.defineProperty(globalThis, 'Audio', { configurable: true, value: AudioStub });
  setCallerEnabled(true); setSoundEnabled(true);
  store.setShooterBoardConnected(true);
  store.feedShooterFromBoard({ type: 'state', data: { connected: true, running: true, status: 'Throw', throws: [] } });
  mock.method(performance, 'now', () => now);
}
function advance(ms: number) { now += ms; store.tickShooterClock(); }
async function finishAnnouncements() {
  AudioStub.all.at(-1)!.finish(); await turn();
  assert.equal(view().clock.phase, 'announcing');
  assert.equal(AudioStub.all.at(-1)?.url, 'blob:test-name');
  AudioStub.all.at(-1)!.finish(); await turn();
}
const view = store.getShooterSnapshot;
afterEach(() => {
  store.endShooter(); caller.stop(); mock.restoreAll(); mock.timers.reset();
  setLegAutoCalibrationEnabled(false); setSoundEnabled(soundBefore); setCallerEnabled(callerBefore);
  if (originalAudio) Object.defineProperty(globalThis, 'Audio', originalAudio);
  else Reflect.deleteProperty(globalThis, 'Audio');
});

test('Shooter: celé Hra začíná a pak celé jméno doznějí před prvním losem', async () => {
  prepare(); mock.method(playerSpeech, 'prepare', async () => 'blob:test-name');
  store.startShooter(settings, players, 765);
  assert.match(AudioStub.all[0].url, /gameon\.wav$/);
  assert.equal(view().clock.phase, 'announcing');
  advance(60000); store.enterShooterDart(makeDart(view().state!.target!, 1));
  assert.equal(view().game?.current.length, 0); assert.equal(view().clock.phase, 'announcing');
  AudioStub.all[0].finish(); await turn();
  assert.equal(AudioStub.all[1].url, 'blob:test-name');
  advance(60000); assert.equal(view().clock.phase, 'announcing');
  AudioStub.all[1].finish(); await turn();
  assert.equal(view().clock.phase, 'drawing'); assert.equal(view().clock.remainingMs, SHOOTER_DRAW_MS);
  advance(SHOOTER_DRAW_MS);
  assert.equal(view().clock.phase, 'drawing');
  assert.match(AudioStub.all.at(-1)!.url, /\/score\/\d+\.wav$/);
  AudioStub.all.at(-1)!.finish(); await turn();
  assert.equal(view().clock.phase, 'off');
});

test('Shooter: mezi úvodem a pomalu připravovaným jménem nesmí začít losování', async () => {
  prepare(); let ready!: (url: string) => void;
  const name = new Promise<string>(resolve => { ready = resolve; });
  mock.method(playerSpeech, 'prepare', () => name);
  store.startShooter(settings, players, 765);
  AudioStub.all[0].finish(); await turn(); advance(60000);
  assert.equal(AudioStub.all.length, 1); assert.equal(view().clock.phase, 'announcing');
  ready('blob:test-name'); await turn();
  assert.equal(AudioStub.all[1].url, 'blob:test-name'); assert.equal(view().clock.phase, 'announcing');
  AudioStub.all[1].finish(); await turn(); assert.equal(view().clock.phase, 'drawing');
});

test('Shooter: i jméno dalšího hráče dohraje před jeho losem, bez opakování úvodu', async () => {
  prepare(); mock.method(playerSpeech, 'prepare', async () => 'blob:test-name');
  mock.method(caller, 'enqueueTurnSound', async () => {});
  store.startShooter(settings, players, 765); await finishAnnouncements(); advance(SHOOTER_DRAW_MS);
  AudioStub.all.at(-1)!.finish(); await turn();
  for (let i = 0; i < 3; i++) {
    store.enterShooterDart(makeDart(view().state!.target!, 1)); await turn();
    if (i < 2) {
      advance(SHOOTER_DRAW_MS);
      AudioStub.all.at(-1)!.finish(); await turn();
    }
  }
  assert.equal(view().state?.current, 1); assert.equal(view().clock.phase, 'announcing');
  assert.equal(AudioStub.all.filter(audio => audio.url.endsWith('gameon.wav')).length, 1);
  advance(60000); assert.equal(view().clock.phase, 'announcing');
  AudioStub.all.at(-1)!.finish(); await turn();
  assert.equal(view().clock.phase, 'drawing'); assert.equal(view().clock.remainingMs, SHOOTER_DRAW_MS);
});

test('Shooter: pauza během úvodu zabrání samovolnému losu po konci jména', async () => {
  prepare(); mock.method(playerSpeech, 'prepare', async () => 'blob:test-name');
  store.startShooter(settings, players, 765); store.pauseShooter();
  await finishAnnouncements(); advance(60000);
  assert.equal(view().clock.phase, 'paused');
  store.resumeShooterClock(); assert.equal(view().clock.phase, 'drawing');
});

test('Shooter: dokončení starého hlášení jména nesmí odstartovat los nového zápasu', async () => {
  prepare(); let ready!: (url: string) => void;
  const name = new Promise<string>(resolve => { ready = resolve; });
  mock.method(playerSpeech, 'prepare', () => name);
  store.startShooter(settings, players, 765); AudioStub.all[0].finish(); await turn();
  store.endShooter(); store.startShooter(settings, players, 42);
  ready('blob:test-name'); await turn(); advance(60000);
  assert.equal(view().game?.seed, 42); assert.equal(view().clock.phase, 'announcing');
  await finishAnnouncements(); assert.equal(view().clock.phase, 'drawing');
});

test('Shooter: po uvolnění kalibrace proběhne nejdřív úvod a jméno, teprve potom los', async () => {
  prepare(); mock.method(playerSpeech, 'prepare', async () => 'blob:test-name');
  setLegAutoCalibrationEnabled(true); legCalibration.configure(true, async () => {}); legCalibration.syncConnection(true, false);
  store.startShooter(settings, players, 765);
  assert.equal(view().clock.phase, 'blocked'); assert.equal(AudioStub.all.length, 0);
  legCalibration.skip(); assert.equal(view().clock.phase, 'announcing');
  await finishAnnouncements(); assert.equal(view().clock.phase, 'drawing');
});

test('Shooter TV: čekání na hlášení je přenosné a vyžaduje nulový běžící čas', () => {
  prepare(); mock.method(playerSpeech, 'prepare', async () => 'blob:test-name'); store.startShooter(settings, players, 765);
  const game = shooterDisplay(view().state!, view().clock);
  const message = (remainingMs: number) => ({ v: 1, seq: 1, type: 'state', snapshot: { venue: 'Test', autodartsEnabled: true, boardVisible: true, game: { ...game, clock: { phase: 'announcing', remainingMs } } } });
  assert.ok(readCastMessage(message(0))); assert.equal(readCastMessage(message(1)), undefined);
});
