import test, { afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as turn } from 'node:timers/promises';
import * as store from '../src/game/shooterStore.ts';
import { DEFAULT_SHOOTER_SETTINGS } from '../src/game/shooter.ts';
import type { ShooterSettings } from '../src/game/shooter.ts';
import { SHOOTER_DRAW_MS } from '../src/game/shooterDraw.ts';
import { makeDart } from '../src/game/x01.ts';
import type { Dart } from '../src/game/x01.ts';
import { caller } from '../src/caller/caller.ts';
import { isCallerEnabled, isSoundEnabled, setCallerEnabled, setSoundEnabled } from '../src/settings.ts';
import { readCastMessage, shooterDisplay } from '../src/cast/protocol.ts';

const players = ['Anna', 'Petr'].map(name => ({ id: name, name, color: '#fff' }));
const settings = { ...DEFAULT_SHOOTER_SETTINGS, variant: 'dart', seconds: 'random' } as const;
const frame = (darts: Dart[] = []) => ({ type: 'state', data: { connected: true, running: true, throws: darts.map(d => ({ segmentNumber: d.number, multiplier: d.multiplier, segmentName: d.name })) } });
const view = store.getShooterSnapshot;
let now = 0;
let restore = () => {};
function advance(ms: number) { now += ms; store.tickShooterClock(); }
function start(rules: ShooterSettings = settings, bot = false) {
  store.endShooter();
  const sound = isSoundEnabled(), callerEnabled = isCallerEnabled();
  restore = () => { setSoundEnabled(sound); setCallerEnabled(callerEnabled); };
  setCallerEnabled(false); setSoundEnabled(true); now = 0;
  mock.method(performance, 'now', () => now);
  store.setShooterBoardConnected(true); store.feedShooterFromBoard(frame());
  store.startShooter(rules, bot ? [{ ...players[0], bot: 'hard' }, players[1]] : players, 765);
  advance(SHOOTER_DRAW_MS);
}
function pendingSound() {
  let release!: () => void;
  const playing = new Promise<void>(resolve => { release = resolve; });
  const sound = mock.method(caller, 'enqueueTurnSound', () => playing);
  return { release, sound };
}
afterEach(() => { store.endShooter(); mock.restoreAll(); mock.timers.reset(); restore(); });

test('Shooter: zásah i MIMO musí doznít před novým losem a celým odpočtem', async () => {
  for (const hit of [true, false]) {
    start();
    const { release, sound } = pendingSound();
    store.enterShooterDart(makeDart(hit ? view().state!.target! : 0, hit ? 1 : 0));
    assert.equal(sound.mock.calls[0].arguments[0], hit ? 'shooterHit' : 'miss');
    assert.equal(view().clock.phase, 'feedback');
    advance(30000);
    assert.equal(view().game?.current.length, 1);
    assert.equal(view().clock.phase, 'feedback');
    release(); await turn();
    assert.equal(view().clock.phase, 'drawing');
    assert.equal(view().clock.remainingMs, SHOOTER_DRAW_MS);
    advance(SHOOTER_DRAW_MS); assert.equal(view().clock.phase, 'running');
    assert.equal(view().clock.remainingMs, view().state!.timeLimits[1] * 1000);
    sound.mock.restore(); store.endShooter(); mock.restoreAll(); restore();
  }
});

test('Shooter Klasický: celý limit další šipky začne teprve po zvuku', async () => {
  start({ ...settings, variant: 'classic', seconds: 10 });
  const { release } = pendingSound();
  store.feedShooterFromBoard(frame([makeDart(view().state!.target!, 1)]));
  advance(60000); assert.equal(view().clock.phase, 'feedback');
  release(); await turn();
  assert.equal(view().clock.phase, 'running'); assert.equal(view().clock.remainingMs, 10000);
  advance(9999); assert.equal(view().game?.current.length, 1);
  advance(1); assert.equal(view().game?.current[1].timeout, true);
});

test('Shooter: i los pro dalšího hráče po třetí ruční šipce čeká na zvuk', async () => {
  start({ ...settings, seconds: 0 });
  const { release, sound } = pendingSound();
  store.enterShooterDart(makeDart(view().state!.target!, 1)); release(); await turn();
  advance(SHOOTER_DRAW_MS);
  store.enterShooterDart(makeDart(view().state!.target!, 1)); await turn();
  advance(SHOOTER_DRAW_MS);
  sound.mock.restore(); const last = pendingSound();
  store.enterShooterDart(makeDart(view().state!.target!, 1));
  assert.equal(view().state?.current, 0); assert.equal(view().clock.phase, 'feedback');
  advance(10000); assert.equal(view().state?.current, 0);
  last.release(); await turn();
  assert.equal(view().state?.current, 1); assert.equal(view().clock.phase, 'drawing');
});

test('Shooter: pauza a Zpět během zvuku zabrání pozdějšímu samovolnému losu', async () => {
  for (const action of [store.pauseShooter, store.undoShooterDart]) {
    start(); const { release, sound } = pendingSound();
    store.enterShooterDart(makeDart(view().state!.target!, 1)); action();
    release(); await turn(); advance(30000);
    assert.ok(['paused', 'manual'].includes(view().clock.phase));
    store.resumeShooterClock();
    assert.equal(view().clock.phase, action === store.undoShooterDart ? 'off' : 'drawing');
    sound.mock.restore(); store.endShooter(); mock.restoreAll(); restore();
  }
});

test('Shooter: konec a nový zápas zneplatní staré dokončení zvuku', async () => {
  start(); const { release } = pendingSound();
  store.enterShooterDart(makeDart(view().state!.target!, 1)); store.endShooter();
  store.startShooter(settings, players, 42);
  release(); await turn();
  assert.equal(view().game?.seed, 42); assert.equal(view().game?.current.length, 0);
  assert.equal(view().clock.phase, 'drawing');
  assert.equal(view().clock.remainingMs, SHOOTER_DRAW_MS);
});

test('Shooter: nový ruční ani fyzický hod během zvuku nepřeskočí další los', async () => {
  start({ ...settings, seconds: 0 }); const { release } = pendingSound();
  const first = makeDart(view().state!.target!, 1);
  store.feedShooterFromBoard(frame([first]));
  store.enterShooterDart(makeDart(view().state!.target!, 1));
  store.feedShooterFromBoard(frame([first, makeDart(view().state!.target!, 1)]));
  assert.equal(view().game?.current.length, 1);
  release(); await turn();
  assert.equal(view().clock.phase, 'blocked');
  store.feedShooterFromBoard(frame()); assert.equal(view().clock.phase, 'paused'); store.resumeShooterClock();
  assert.equal(view().clock.phase, 'drawing');
});

test('Shooter TV: přenese čekání na zvuk bez předčasného losování', () => {
  start(); pendingSound(); store.enterShooterDart(makeDart(view().state!.target!, 1));
  const game = shooterDisplay(view().state!, view().clock);
  const message = (clock = game.clock) => ({ v: 1, seq: 1, type: 'state', snapshot: { venue: 'Test', autodartsEnabled: true, boardVisible: true, game: { ...game, clock } } });
  assert.ok(readCastMessage(message()));
  assert.equal(readCastMessage(message({ phase: 'feedback', remainingMs: 1 })), undefined);
});

test('Shooter: selhání zvuku nezablokuje další los, ztišená hra nečeká', async () => {
  start();
  const sound = mock.method(caller, 'enqueueTurnSound', () => Promise.reject(new Error('Audio nedostupné')));
  store.enterShooterDart(makeDart(view().state!.target!, 1));
  await turn(); assert.equal(view().clock.phase, 'drawing');
  sound.mock.restore();
  setSoundEnabled(false); advance(SHOOTER_DRAW_MS);
  store.enterShooterDart(makeDart(view().state!.target!, 1));
  assert.equal(view().clock.phase, 'drawing');
});

test('Shooter bot: během zvuku nehází ani nelosuje, po zvuku pokračuje', async () => {
  mock.timers.enable({ apis: ['setTimeout'] }); start(settings, true);
  const { release } = pendingSound();
  await turn(); mock.timers.tick(901);
  assert.equal(view().game?.current.length, 1); assert.equal(view().clock.phase, 'feedback');
  mock.timers.tick(20000);
  assert.equal(view().game?.current.length, 1); assert.equal(view().clock.phase, 'feedback');
  release(); await turn();
  assert.equal(view().clock.phase, 'drawing'); assert.equal(view().clock.remainingMs, SHOOTER_DRAW_MS);
});
