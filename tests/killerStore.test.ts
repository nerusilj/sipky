import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { setImmediate as turn } from 'node:timers/promises';
import * as store from '../src/game/killerStore.ts';
import { DEFAULT_KILLER_SETTINGS } from '../src/game/killer.ts';
import { makeDart } from '../src/game/x01.ts';
import type { Dart } from '../src/game/x01.ts';
import { setSoundEnabled } from '../src/settings.ts';
import { caller } from '../src/caller/caller.ts';
import { BOT_PLAYERS } from '../src/game/bots.ts';
import { endAnyGame, feedActiveGame, hasAnyGame, isAnyGameRunning, resetGameBoardInputs } from '../src/game/activeGame.ts';

const players = ['Náhled A', 'Náhled B'].map((name, i) => ({ id: String(i), name, color: '#ffffff' }));
const S = (n: number) => makeDart(n, 1), D = (n: number) => makeDart(n, 2);
const frame = (darts: Dart[] = [], event = 'throwDetected') => ({ type: 'state', data: { connected: true, running: true, event, throws: darts.map(d => ({ segmentNumber: d.number, multiplier: d.multiplier, segmentName: d.name })) } });
function start() { endAnyGame(); setSoundEnabled(false); feedActiveGame(frame()); store.startKiller(DEFAULT_KILLER_SETTINGS, players, 95); }
async function physical(darts: Dart[]) { feedActiveGame(frame(darts)); feedActiveGame(frame([], 'takeoutFinished')); await wait(1150); }

test('Killer store: manuální aktivace, oprava libovolné šipky, zachování dalších a Zpět ruší potvrzení', async () => {
  start();
  try {
    const [own, rival] = store.getKillerSnapshot().state!.numbers as number[];
    [D(own), S(rival), S(rival)].forEach(store.enterKillerDart);
    assert.deepEqual(store.getKillerSnapshot().state?.lives, [3, 1]);
    store.replaceKillerDart(0, S(own));
    assert.deepEqual(store.getKillerSnapshot().state?.lives, [3, 3]);
    assert.deepEqual(store.getKillerSnapshot().game?.current.map(d => d.name), [`S${own}`, `S${rival}`, `S${rival}`]);
    store.replaceKillerDart(0, D(own)); store.nextKillerPlayer(); store.undoKillerDart(); await wait(1150);
    assert.equal(store.getKillerSnapshot().state?.current, 0); assert.equal(store.getKillerSnapshot().state?.history.length, 0);
    assert.deepEqual(store.getKillerSnapshot().state?.lives, [3, 2]); assert.equal(store.getKillerSnapshot().game?.current.length, 2);
  } finally { endAnyGame(); }
});

test('Killer store Autodarts: vítězný zásah lze opravit před vytažením; ruční oprava přežije snapshot', async () => {
  start();
  try {
    const [own, rival] = store.getKillerSnapshot().state!.numbers as number[];
    await physical([D(own), S(rival), S(rival)]); await physical([S(rival)]);
    feedActiveGame(frame([S(rival)])); assert.equal(store.getKillerSnapshot().state?.visitResult.checkout, true);
    await wait(550); assert.equal(store.getKillerSnapshot().state?.winner, undefined);
    feedActiveGame(frame([S(own)], 'dartCorrected')); assert.equal(store.getKillerSnapshot().state?.visitResult.checkout, false);
    store.replaceKillerDart(0, D(rival)); feedActiveGame(frame([S(own)]));
    assert.equal(store.getKillerSnapshot().state?.visitResult.checkout, true);
    feedActiveGame(frame([], 'takeoutInProgress')); assert.equal(store.getKillerSnapshot().state?.winner, undefined);
    feedActiveGame(frame([], 'takeoutFinished')); await wait(1150);
    assert.equal(store.getKillerSnapshot().state?.winner, 0); assert.equal(store.getKillerSnapshot().state?.history.length, 3);
    assert.equal(isAnyGameRunning(), false); feedActiveGame(frame());
    assert.equal(store.getKillerSnapshot().state?.history.length, 3);
    store.undoKillerDart(); assert.equal(store.getKillerSnapshot().state?.winner, undefined); assert.equal(store.getKillerSnapshot().state?.lives[1], 1);
    assert.equal(isAnyGameRunning(), true);
  } finally { endAnyGame(); }
});

test('Killer store: ruční vítězství se potvrdí samo; odveta má nový los a otočí začínajícího hráče', async () => {
  start();
  try {
    const [own, rival] = store.getKillerSnapshot().state!.numbers as number[];
    [D(own), S(rival), S(rival)].forEach(store.enterKillerDart); store.nextKillerPlayer(); await wait(1150);
    store.nextKillerPlayer(); await wait(1150); store.enterKillerDart(S(rival));
    assert.equal(store.getKillerSnapshot().completing, 'showing'); await wait(1150);
    assert.equal(store.getKillerSnapshot().state?.winner, 0);
    store.rematchKiller(); assert.equal(store.getKillerSnapshot().state?.winner, undefined);
    assert.equal(store.getKillerSnapshot().state?.players[0].id, players[1].id); assert.notEqual(store.getKillerSnapshot().game?.seed, 95);
    assert.deepEqual(store.getKillerSnapshot().state?.lives, [3, 3]); assert.deepEqual(store.getKillerSnapshot().state?.legsWon, [0, 0]);
  } finally { endAnyGame(); }
});

test('Killer store hodem: automatické potvrzení ručně i terčem, kolize se opakuje a Zpět obnoví výběr', async () => {
  start(); store.endKiller(); store.startKiller({ ...DEFAULT_KILLER_SETTINGS, assignment: 'throw' }, players);
  try {
    store.enterKillerDart(S(12)); await wait(1150);
    assert.equal(store.getKillerSnapshot().state?.current, 1);
    await physical([D(12)]); assert.equal(store.getKillerSnapshot().state?.current, 1);
    assert.equal(store.getKillerSnapshot().state?.history.at(-1)?.selectionError, 'taken');
    await physical([S(8)]); assert.equal(store.getKillerSnapshot().state?.phase, 'playing');
    assert.deepEqual(store.getKillerSnapshot().state?.numbers, [12, 8]);
    store.undoKillerDart(); assert.equal(store.getKillerSnapshot().state?.phase, 'selecting');
    assert.deepEqual(store.getKillerSnapshot().state?.numbers, [12, null]); assert.equal(store.getKillerSnapshot().state?.current, 1);
  } finally { endAnyGame(); }
});

test('Killer store: rychlé navazující zprávy se neztratí, restart spojení a staré šipky neovlivní další tah', async () => {
  start();
  try {
    const [own, rival] = store.getKillerSnapshot().state!.numbers as number[];
    feedActiveGame(frame([D(own)])); feedActiveGame(frame([], 'takeoutFinished'));
    feedActiveGame(frame([D(rival)])); feedActiveGame(frame([D(rival)])); await wait(1150);
    assert.equal(store.getKillerSnapshot().state?.current, 1); assert.equal(store.getKillerSnapshot().state?.killers[1], true);
    assert.equal(store.getKillerSnapshot().state?.history.length, 1);
    feedActiveGame({ type: 'state', data: { running: false, numThrows: 0 } }); assert.match(store.getKillerSnapshot().boardNotice!, /není připravený/);
    assert.equal(store.getKillerSnapshot().state?.history.length, 1);
    resetGameBoardInputs(true); feedActiveGame(frame([S(own)]));
    assert.equal(store.getKillerSnapshot().state?.lives[0], 3);
    store.endKiller(); store.startKiller(DEFAULT_KILLER_SETTINGS, players); feedActiveGame(frame([S(own)]));
    assert.equal(store.getKillerSnapshot().game?.current.length, 0);
    feedActiveGame(frame()); feedActiveGame(frame([S(own)])); assert.equal(store.getKillerSnapshot().game?.current.length, 1);
    assert.equal(hasAnyGame(), true); endAnyGame(); assert.equal(hasAnyGame(), false); assert.equal(isAnyGameRunning(), false);
  } finally { endAnyGame(); }
});

test('Killer bot store: automatické hody, zákaz cizího vstupu, pauza po Zpět a konec hry ruší timer', async t => {
  endAnyGame(); setSoundEnabled(false); feedActiveGame(frame());
  const random = Math.random; Math.random = () => 0;
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const tick = async (ms = 1000) => { t.mock.timers.tick(ms); await turn(); };
  try {
    store.startKiller(DEFAULT_KILLER_SETTINGS, [BOT_PLAYERS[2], players[0]], 53); await turn();
    const own = store.getKillerSnapshot().state!.numbers[0]!;
    store.enterKillerDart(S(1)); feedActiveGame(frame([S(1)]));
    assert.equal(store.getKillerSnapshot().game?.current.length, 0);
    await tick(900); assert.equal(store.getKillerSnapshot().game?.current[0].name, `D${own}`);
    store.replaceKillerDart(0, S(1)); assert.equal(store.getKillerSnapshot().game?.current[0].name, `D${own}`);
    store.undoKillerDart(); assert.equal(store.getKillerSnapshot().botPaused, true); await tick(5000);
    assert.equal(store.getKillerSnapshot().game?.current.length, 0);
    store.nextKillerPlayer(); await tick(900); assert.equal(store.getKillerSnapshot().game?.current.length, 1);
    await tick(); await tick(); assert.equal(store.getKillerSnapshot().game?.current.length, 3);
    for (let i = 0; i < 5; i++) await tick();
    assert.equal(store.getKillerSnapshot().state?.current, 1); assert.equal(store.getKillerSnapshot().state?.lives[1], 1);
    endAnyGame(); await tick(10000); assert.equal(store.hasKiller(), false);
  } finally { endAnyGame(); Math.random = random; t.mock.timers.reset(); caller.stop(); }
});
