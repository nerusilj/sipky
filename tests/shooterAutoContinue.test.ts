import test, { afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as turn } from 'node:timers/promises';
import * as store from '../src/game/shooterStore.ts';
import { DEFAULT_SHOOTER_SETTINGS, shooterShotSeconds } from '../src/game/shooter.ts';
import type { ShooterSettings } from '../src/game/shooter.ts';
import { SHOOTER_DRAW_MS } from '../src/game/shooterDraw.ts';
import { makeDart } from '../src/game/x01.ts';
import type { Dart } from '../src/game/x01.ts';
import { isAutodartsEnabled, isSoundEnabled, setAutodartsEnabled, setSoundEnabled } from '../src/settings.ts';
import { caller } from '../src/caller/caller.ts';

const previous = { autodarts: isAutodartsEnabled(), sound: isSoundEnabled() };
const players = ['Anna', 'Petr'].map(name => ({ id: name, name, color: '#fff' }));
const frame = (darts: Dart[] = []) => ({ type: 'state', data: { connected: true, running: true, throws: darts.map(d => ({ segmentNumber: d.number, multiplier: d.multiplier, segmentName: d.name })) } });
const view = store.getShooterSnapshot;
let now = 0;
function start(rules: ShooterSettings = { ...DEFAULT_SHOOTER_SETTINGS, variant: 'dart', seconds: 10 }, physical = false) {
  store.endShooter(); setSoundEnabled(false); setAutodartsEnabled(physical); now = 0;
  mock.method(performance, 'now', () => now);
  store.setShooterBoardConnected(physical); store.feedShooterFromBoard(frame()); store.startShooter(rules, players, 765);
}
function advance(ms: number) { now += ms; store.tickShooterClock(); }
function ready() { if (view().clock.phase === 'drawing') advance(SHOOTER_DRAW_MS); }
afterEach(() => { store.endShooter(); store.setShooterBoardConnected(false); mock.timers.reset(); mock.restoreAll(); setSoundEnabled(previous.sound); setAutodartsEnabled(previous.autodarts); });

test('Automatický návrat z dialogu: první šipka zůstává bez limitu, další dostanou celý čas', () => {
  for (const variant of ['classic', 'dart'] as const) for (const seconds of [0, 10, 'random'] as const) {
    start({ ...DEFAULT_SHOOTER_SETTINGS, variant, seconds }); ready();
    const target = view().state!.target;
    store.pauseShooter(); advance(60000);
    store.continueShooterAutomatically();
    assert.equal(view().clock.phase, 'off'); assert.equal(view().state!.target, target);
    store.enterShooterDart(makeDart(target!, 1)); ready();
    store.pauseShooter(); advance(60000); store.continueShooterAutomatically();
    assert.equal(view().clock.phase, seconds ? 'running' : 'off');
    if (seconds) assert.equal(view().clock.remainingMs, shooterShotSeconds(view().state!) * 1000);
    store.endShooter(); mock.restoreAll();
  }
});

test('Bez tlačítka: ruční timeout pokračuje novým losem a třetí timeout předá dalšího hráče', () => {
  start(); ready(); store.enterShooterDart(makeDart(view().state!.target!, 1)); ready();
  advance(10000); assert.equal(view().clock.phase, 'timeout');
  assert.equal(view().game!.current[1].timeout, true);
  store.continueShooterAutomatically(); assert.equal(view().clock.phase, 'drawing');
  ready(); advance(10000); assert.equal(view().game!.current[2].timeout, true);
  store.continueShooterAutomatically();
  assert.equal(view().state!.history.length, 1); assert.equal(view().state!.current, 1);
  ready(); assert.equal(view().clock.phase, 'off');
});

test('Fyzický timeout nepřevezme pozdní šipku a automaticky pokračuje až po vyprázdnění', () => {
  start(undefined, true); ready();
  const first = makeDart(view().state!.target!, 1); store.feedShooterFromBoard(frame([first])); ready();
  advance(10000); store.continueShooterAutomatically();
  assert.equal(view().clock.phase, 'timeout');
  store.feedShooterFromBoard(frame([first, makeDart(view().state!.target!, 1)]));
  store.continueShooterAutomatically(); assert.equal(view().game!.current.length, 2);
  assert.equal(view().state!.points[0], 1); assert.equal(view().clock.phase, 'timeout');
  store.feedShooterFromBoard(frame()); store.continueShooterAutomatically();
  assert.equal(view().clock.phase, 'drawing'); ready();
  store.feedShooterFromBoard(frame([makeDart(view().state!.target!, 1)]));
  assert.equal(view().state!.points[0], 2); assert.equal(view().state!.current, 0);
  store.feedShooterFromBoard(frame()); store.continueShooterAutomatically();
  assert.equal(view().state!.current, 1);
});

test('Oprava drží los zastavený do uzavření opravy a pak zachová body i fyzické snímky', () => {
  start(undefined, true); ready(); const first = makeDart(view().state!.target!, 1);
  store.feedShooterFromBoard(frame([first])); ready();
  const target = view().state!.target;
  store.pauseShooter(); store.replaceShooterDart(0, makeDart(0, 0));
  assert.notEqual(view().clock.phase, 'drawing'); advance(20000);
  assert.equal(view().game!.current.length, 1);
  store.continueShooterAutomatically(); ready();
  assert.equal(view().state!.target, target);
  store.feedShooterFromBoard(frame([first])); assert.equal(view().state!.points[0], 0);
  store.feedShooterFromBoard(frame([first, makeDart(target!, 1)]));
  assert.equal(target, 25); // Druhý cíl je vnější BULL za 2 body.
  assert.equal(view().state!.points[0], 2); assert.equal(view().game!.current.length, 2);
});

test('Předčasný fyzický hod zůstává blokovaný a po vytažení se znovu losuje automaticky', () => {
  start(undefined, true); store.feedShooterFromBoard(frame([makeDart(view().state!.target!, 1)]));
  store.continueShooterAutomatically(); assert.equal(view().game!.current.length, 0);
  assert.notEqual(view().clock.phase, 'drawing');
  store.feedShooterFromBoard(frame()); store.continueShooterAutomatically();
  assert.equal(view().clock.phase, 'drawing'); ready();
  store.feedShooterFromBoard(frame([makeDart(view().state!.target!, 1)]));
  assert.equal(view().game!.current.length, 1); assert.equal(view().state!.points[0], 1);
});

test('Zpět a návrat ke hře obnoví první šipku bez limitu a nic neobnoví po konci hry', () => {
  start(); ready(); store.enterShooterDart(makeDart(view().state!.target!, 1));
  store.undoShooterDart(); assert.equal(view().game!.current.length, 0);
  store.continueShooterAutomatically(); ready(); assert.equal(view().clock.phase, 'off');
  store.endShooter(); store.continueShooterAutomatically(); assert.equal(view().state, undefined);
});

test('Bot po zavření dialogu pokračuje automaticky a počká na obnovený los', async () => {
  start(); store.endShooter(); mock.timers.enable({ apis: ['setTimeout'] });
  store.startShooter(DEFAULT_SHOOTER_SETTINGS, [{ ...players[0], bot: 'hard' }, players[1]], 765);
  store.pauseShooter(); advance(10000); assert.equal(view().botPaused, true);
  store.continueShooterAutomatically(); assert.equal(view().botPaused, false); assert.equal(view().clock.phase, 'drawing');
  assert.equal(view().game!.current.length, 0); advance(SHOOTER_DRAW_MS); await turn();
  mock.timers.tick(901); assert.equal(view().game!.current.length, 1);
});

test('Zpět bota se neobnoví automatickým efektem ani návratem z dialogu; pouze výslovným pokračováním', async () => {
  for(const variant of ['classic','dart'] as const)for(const roulette of [false,true]){
    start();store.endShooter();mock.timers.enable({apis:['setTimeout']});
    store.startShooter({...DEFAULT_SHOOTER_SETTINGS,variant,roulette,seconds:3},[{...players[0],bot:'easy'},players[1]],42);
    ready();await turn();mock.timers.tick(901);await turn();
    assert.equal(view().game!.current.length,1);
    store.undoShooterDart();store.continueShooterAutomatically();
    store.pauseShooter();store.continueShooterAutomatically();advance(20000);mock.timers.tick(5000);await turn();
    assert.equal(view().botPaused,true);assert.equal(view().game!.current.length,0);
    store.nextShooterPlayer();ready();await turn();mock.timers.tick(901);await turn();
    assert.equal(view().botPaused,false);assert.equal(view().game!.current.length,1);
    store.endShooter();mock.timers.reset();
  }
});

test('vytažení třetí fyzické šipky pod dialogem neodstartuje čas ani bota', async () => {
  for (const variant of ['classic', 'dart'] as const) for (const nextBot of [false, true]) {
    start({ ...DEFAULT_SHOOTER_SETTINGS, variant, seconds: 3, timeFromFirstDart: true }, true);
    if (nextBot) {
      store.endShooter(); store.startShooter({ ...DEFAULT_SHOOTER_SETTINGS, variant, seconds: 3, timeFromFirstDart: true }, [players[0], { ...players[1], bot: 'hard' }], 765);
    }
    ready();
    const darts: Dart[] = [];
    for (let i = 0; i < 3; i++) {
      darts.push(makeDart(view().state!.target!, 1)); store.feedShooterFromBoard(frame(darts)); ready();
    }
    store.pauseShooter(); store.feedShooterFromBoard(frame()); advance(60000);
    assert.equal(view().state!.history.length, 0); assert.equal(view().state!.current, 0);
    assert.equal(view().game!.current.some(d => d.timeout), false); assert.equal(view().clock.phase, 'paused');
    store.continueShooterAutomatically(); ready();
    assert.equal(view().state!.history.length, 1); assert.equal(view().state!.current, 1);
    assert.equal(view().clock.phase, nextBot ? 'bot' : 'running');
    if (!nextBot) assert.equal(view().clock.remainingMs, 3000);
    store.endShooter(); mock.restoreAll();
  }
});

test('pauza během zvuku třetího hodu drží tah i po dohrání a vytažení', async () => {
  start({ ...DEFAULT_SHOOTER_SETTINGS, seconds: 3, timeFromFirstDart: true }, true); ready();
  const target = view().state!.target!, darts = Array.from({ length: 3 }, () => makeDart(target, 1));
  let release!: () => void;
  mock.method(caller, 'enqueueTurnSound', () => new Promise<void>(resolve => { release = resolve; }));
  mock.method(caller, 'enqueuePlayer', async () => {}); mock.method(caller, 'enqueueShooterTarget', async () => {});
  setSoundEnabled(true);
  // Každý fyzický snapshot odpovídá jedné nově přijaté šipce.
  for (let i = 1; i <= 3; i++) {
    store.feedShooterFromBoard(frame(darts.slice(0, i)));
    if (i < 3) { release(); await turn(); }
  }
  store.pauseShooter(); store.feedShooterFromBoard(frame()); release(); await turn(); advance(60000);
  assert.equal(view().state!.current, 0); assert.equal(view().state!.history.length, 0);
  assert.equal(view().clock.phase, 'paused');
  store.continueShooterAutomatically(); await turn();
  assert.equal(view().state!.current, 1); assert.equal(view().clock.phase, 'running');
  assert.equal(view().clock.remainingMs, 3000);
});
