import test, { afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as turn } from 'node:timers/promises';
import { existsSync } from 'node:fs';
import * as store from '../src/game/shooterStore.ts';
import { DEFAULT_SHOOTER_SETTINGS, shooterRoundTarget } from '../src/game/shooter.ts';
import type { ShooterSettings } from '../src/game/shooter.ts';
import { SHOOTER_DRAW_MS, SHOOTER_DRAW_SPIN_MS } from '../src/game/shooterDraw.ts';
import { makeDart } from '../src/game/x01.ts';
import { caller, shooterTargetSoundUrl } from '../src/caller/caller.ts';
import { getCallerVoice, isCallerEnabled, isSoundEnabled, setCallerEnabled, setCallerVoice, setSoundEnabled } from '../src/settings.ts';
import { shooterDisplay, readCastMessage } from '../src/cast/protocol.ts';

const originalAudio = Object.getOwnPropertyDescriptor(globalThis, 'Audio');
const previous = { voice: getCallerVoice(), caller: isCallerEnabled(), sound: isSoundEnabled() };
const players = ['Anna', 'Petr'].map(name => ({ id: name, name, color: '#fff' }));
const dartSettings = { ...DEFAULT_SHOOTER_SETTINGS, variant: 'dart', seconds: 'random' } as const;
const view = store.getShooterSnapshot;
let now = 0;
class AudioStub {
  static all: AudioStub[] = [];
  onended?: () => void; onpause?: () => void; onerror?: () => void;
  ended = false; paused = false;
  url: string;
  constructor(url: string) { this.url = url; AudioStub.all.push(this); }
  play() { return Promise.resolve(); }
  pause() { this.paused = true; if (!this.ended) this.onpause?.(); }
  finish() { this.ended = true; this.onended?.(); }
}
function advance(ms: number) { now += ms; store.tickShooterClock(); }
async function prepare(settings: ShooterSettings = dartSettings, seed = 765, bot = false) {
  store.endShooter(); AudioStub.all = []; now = 0;
  Object.defineProperty(globalThis, 'Audio', { configurable: true, value: AudioStub });
  setCallerVoice('eliska'); setCallerEnabled(true); setSoundEnabled(true);
  mock.method(performance, 'now', () => now);
  mock.method(caller, 'enqueuePlayer', async () => {});
  mock.method(caller, 'enqueueTurnSound', async () => {});
  store.setShooterBoardConnected(false);
  store.startShooter(settings, bot ? [{ ...players[0], bot: 'hard' }, players[1]] : players, seed);
  await turn();
}
async function finishTarget() { AudioStub.all.at(-1)!.finish(); await turn(); }
afterEach(() => {
  store.endShooter(); caller.stop(); mock.restoreAll(); mock.timers.reset();
  setCallerVoice(previous.voice); setCallerEnabled(previous.caller); setSoundEnabled(previous.sound);
  if (originalAudio) Object.defineProperty(globalThis, 'Audio', originalAudio);
  else Reflect.deleteProperty(globalThis, 'Audio');
});

test('Cíle 1–20 mají nahrávky obou hlasů, BULL má vlastní hlášení a nikdy nezazní dvacet pět', () => {
  for (const voice of ['eliska', 'martin'] as const) {
    for (let target = 1; target <= 20; target++) {
      const url = shooterTargetSoundUrl(target, voice);
      assert.ok(existsSync(new URL(`../public${url}`, import.meta.url)));
      assert.equal(url, `/sounds/cs/${voice}/score/${target}.wav`);
    }
    assert.equal(shooterTargetSoundUrl(25, voice), `/sounds/cs/${voice}/target/bull.wav`);
    assert.ok(existsSync(new URL(`../public${shooterTargetSoundUrl(25, voice)}`, import.meta.url)));
  }
  for (const invalid of [0, -1, 21, 50, 1.5, NaN]) assert.throws(() => shooterTargetSoundUrl(invalid, 'eliska'));
  assert.throws(() => shooterTargetSoundUrl(20, '../voice' as never));
});

test('Cíl zazní až po zastavení a klapnutí; první hod počká a po dalších cílech běží celý odpočet', async () => {
  await prepare();
  advance(SHOOTER_DRAW_SPIN_MS); assert.equal(AudioStub.all.length, 0);
  advance(SHOOTER_DRAW_MS - SHOOTER_DRAW_SPIN_MS);
  assert.equal(AudioStub.all[0].url, shooterTargetSoundUrl(view().state!.target!, 'eliska'));
  assert.deepEqual(view().clock, { phase: 'drawing', drawStage: 'reveal', remainingMs: 0 });
  const game = shooterDisplay(view().state!, view().clock);
  assert.ok(readCastMessage({ v: 1, seq: 1, type: 'state', snapshot: { venue: 'Test', autodartsEnabled: true, boardVisible: true, game } }));
  advance(3000); store.enterShooterDart(makeDart(view().state!.target!, 1));
  assert.equal(view().game!.current.length, 0);
  await finishTarget(); assert.equal(view().clock.phase, 'off');
  store.enterShooterDart(makeDart(view().state!.target!, 1)); await turn();
  advance(SHOOTER_DRAW_MS); advance(2500);
  assert.equal(view().clock.phase, 'drawing'); assert.equal(view().game!.current.length, 1);
  await finishTarget();
  assert.equal(view().clock.phase, 'running');
  assert.equal(view().clock.remainingMs, view().state!.timeLimits[1] * 1000);
});

test('Čas první šipky začne až po celém hlášení cíle a má plnou délku', async () => {
  await prepare({ ...dartSettings, timeFromFirstDart: true });
  advance(SHOOTER_DRAW_MS); assert.equal(view().clock.phase, 'drawing');
  advance(60000); assert.equal(view().game!.current.length, 0);
  await finishTarget(); assert.equal(view().clock.phase, 'running');
  assert.equal(view().clock.remainingMs, view().state!.timeLimits[0] * 1000);
});

test('Klasický oznámí společný cíl jen jednou za kolo, BULL správným mužským hlasem', async () => {
  const seed = Array.from({ length: 1000 }, (_, i) => i).find(i => shooterRoundTarget(i, 0) === 25)!;
  await prepare(DEFAULT_SHOOTER_SETTINGS, seed); setCallerVoice('martin');
  advance(SHOOTER_DRAW_MS);
  assert.equal(AudioStub.all[0].url, '/sounds/cs/martin/target/bull.wav');
  await finishTarget();
  for (let dart = 0; dart < 6; dart++) { store.enterShooterDart(makeDart(0, 0)); await turn(); }
  assert.equal(view().state!.round, 2);
  assert.equal(AudioStub.all.length, 1);
  advance(SHOOTER_DRAW_MS); assert.equal(AudioStub.all.length, 2);
});

test('Pauza a Zpět přeruší hlášení cíle a jeho pozdní dokončení nespustí hod ani čas', async () => {
  for (const action of [store.pauseShooter, store.undoShooterDart]) {
    await prepare(); advance(SHOOTER_DRAW_MS);
    const audio = AudioStub.all[0]; action(); assert.ok(audio.paused);
    audio.finish(); await turn(); advance(5000);
    assert.notEqual(view().clock.phase, 'running'); assert.notEqual(view().clock.phase, 'drawing');
    assert.equal(view().game!.current.length, 0);
    store.endShooter(); mock.restoreAll();
  }
});

test('Vypnutí Hlasatele nebo zvuku ukončí cílové hlášení, další los nezdržuje; změna hlasu ruší starý', async () => {
  for (const disable of [() => setCallerEnabled(false), () => setSoundEnabled(false), () => setCallerVoice('martin')]) {
    await prepare(); advance(SHOOTER_DRAW_MS);
    const audio = AudioStub.all[0]; disable(); await turn();
    assert.ok(audio.paused); assert.equal(view().clock.phase, 'off');
    store.enterShooterDart(makeDart(0, 0)); await turn(); advance(SHOOTER_DRAW_MS);
    if (!isCallerEnabled() || !isSoundEnabled()) {
      assert.equal(AudioStub.all.length, 1); assert.equal(view().clock.phase, 'running');
    } else assert.match(AudioStub.all.at(-1)!.url, /\/martin\//);
    store.endShooter(); mock.restoreAll();
  }
});

test('Konec a nový zápas zruší staré cílové hlášení bez odemčení nového losu', async () => {
  await prepare(); advance(SHOOTER_DRAW_MS);
  const old = AudioStub.all[0]; store.endShooter();
  store.startShooter(dartSettings, players, 42); await turn();
  old.finish(); await turn();
  assert.equal(view().game!.seed, 42); assert.equal(view().clock.phase, 'drawing');
  assert.equal(view().clock.remainingMs, SHOOTER_DRAW_MS);
});

test('Bot čeká na celé hlášení cíle a potom má své běžné tempo hodu', async () => {
  mock.timers.enable({ apis: ['setTimeout'] }); await prepare(dartSettings, 765, true);
  advance(SHOOTER_DRAW_MS); mock.timers.tick(2000);
  assert.equal(view().game!.current.length, 0);
  await finishTarget(); mock.timers.tick(899);
  assert.equal(view().game!.current.length, 0);
  mock.timers.tick(1); assert.equal(view().game!.current.length, 1);
});

test('Chyba cílového audia nezablokuje hru', async () => {
  await prepare(); mock.method(caller, 'enqueueShooterTarget', () => Promise.reject(new Error('Audio chybí')));
  advance(SHOOTER_DRAW_MS); await turn();
  assert.equal(view().clock.phase, 'off');
});
