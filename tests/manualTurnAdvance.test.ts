import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as turn } from 'node:timers/promises';
import * as x01 from '../src/game/gameStore.ts';
import * as cricket from '../src/game/cricketStore.ts';
import * as killer from '../src/game/killerStore.ts';
import * as shooter from '../src/game/shooterStore.ts';
import { DEFAULT_KILLER_SETTINGS } from '../src/game/killer.ts';
import { DEFAULT_SHOOTER_SETTINGS } from '../src/game/shooter.ts';
import { makeDart } from '../src/game/x01.ts';
import { endAnyGame } from '../src/game/activeGame.ts';
import { setSoundEnabled, setEffectsEnabled } from '../src/settings.ts';

const players = ['Anna', 'Petr'].map((name, i) => ({ id: String(i), name, color: '#ffffff' }));
const S = (n: number) => makeDart(n, 1);
const frame = (numbers: number[] = [], event = 'throwDetected') => ({ type: 'state', data: {
  connected: true, running: true, event,
  throws: numbers.map(n => ({ segmentNumber: n, multiplier: 1, segmentName: `S${n}` })),
} });
const modes = [
  { name: 'X01', start: () => x01.startGame({ startScore: 301, doubleOut: true, legsToWin: 1 }, players),
    view: x01.getGameSnapshot, enter: x01.enterDart, replace: x01.replaceCurrentDart, feed: x01.feedGameFromBoard, undo: x01.undoDart },
  { name: 'Cricket', start: () => cricket.startCricket({ legsToWin: 1 }, players),
    view: cricket.getCricketSnapshot, enter: cricket.enterCricketDart, replace: cricket.replaceCricketDart, feed: cricket.feedCricketFromBoard, undo: cricket.undoCricketDart },
  { name: 'Killer', start: () => killer.startKiller(DEFAULT_KILLER_SETTINGS, players, 95),
    view: killer.getKillerSnapshot, enter: killer.enterKillerDart, replace: killer.replaceKillerDart, feed: killer.feedKillerFromBoard, undo: killer.undoKillerDart },
  { name: 'Shooter', start: () => shooter.startShooter({ ...DEFAULT_SHOOTER_SETTINGS, roulette: false }, players, 765),
    view: shooter.getShooterSnapshot, enter: shooter.enterShooterDart, replace: shooter.replaceShooterDart, feed: shooter.feedShooterFromBoard, undo: shooter.undoShooterDart },
];

for (const mode of modes) {
  test(`${mode.name}: ruční tah předá hráče až po třetí šipce, bez tlačítka Další`, async t => {
    endAnyGame(); setSoundEnabled(false); setEffectsEnabled(false); mode.feed(frame()); mode.start();
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const finish = async () => { t.mock.timers.tick(450); await turn(); t.mock.timers.tick(1100); await turn(); };
    try {
      mode.enter(S(12)); mode.enter(S(13)); await finish();
      assert.equal(mode.view().state?.current, 0);
      assert.equal(mode.view().state?.history.length, 0);
      mode.enter(S(14)); await finish();
      assert.equal(mode.view().state?.current, 1);
      assert.equal(mode.view().state?.history.length, 1);
      assert.deepEqual(mode.view().state?.history[0].darts.map(d => d.name), ['S12', 'S13', 'S14']);
    } finally { endAnyGame(); t.mock.timers.reset(); }
  });

  test(`${mode.name}: oprava hotového fyzického tahu předá hráče a staré šipky se nepřevezmou`, async t => {
    endAnyGame(); setSoundEnabled(false); setEffectsEnabled(false); mode.feed(frame()); mode.start();
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const finish = async () => { t.mock.timers.tick(450); await turn(); t.mock.timers.tick(1100); await turn(); };
    try {
      mode.feed(frame([12, 13, 14])); await finish();
      assert.equal(mode.view().state?.current, 0, 'čistý Autodarts stále čeká na vytažení');
      mode.replace(0, S(20));
      mode.feed(frame([12, 13, 14])); mode.feed(frame([12], 'takeoutInProgress'));
      await finish();
      assert.equal(mode.view().state?.current, 1);
      assert.deepEqual(mode.view().state?.history[0].darts.map(d => d.name), ['S20', 'S13', 'S14']);
      assert.equal(mode.view().game?.current.length, 0);
      mode.feed(frame([12, 13, 14]));
      assert.equal(mode.view().game?.current.length, 0);
      mode.feed(frame()); mode.feed(frame());
      assert.equal(mode.view().state?.history.length, 1, 'vytažení už zapsaný tah nepotvrdí podruhé');
      mode.feed(frame([18]));
      assert.deepEqual(mode.view().game?.current.map(d => d.name), ['S18']);
    } finally { endAnyGame(); t.mock.timers.reset(); }
  });

  test(`${mode.name}: oprava rozehraného tahu zachová další fyzické hody a automaticky dokončí třetí`, async t => {
    endAnyGame(); setSoundEnabled(false); setEffectsEnabled(false); mode.feed(frame()); mode.start();
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const finish = async () => { t.mock.timers.tick(450); await turn(); t.mock.timers.tick(1100); await turn(); };
    try {
      mode.feed(frame([12, 13])); mode.replace(0, S(20)); await finish();
      assert.equal(mode.view().state?.current, 0);
      assert.deepEqual(mode.view().game?.current.map(d => d.name), ['S20', 'S13']);
      mode.feed(frame([12, 13, 14])); await finish();
      assert.equal(mode.view().state?.current, 1);
      assert.deepEqual(mode.view().state?.history[0].darts.map(d => d.name), ['S20', 'S13', 'S14']);
    } finally { endAnyGame(); t.mock.timers.reset(); }
  });

  test(`${mode.name}: Zpět zruší automatické dokončení a opravený třetí hod ho znovu spustí`, async t => {
    endAnyGame(); setSoundEnabled(false); setEffectsEnabled(false); mode.feed(frame()); mode.start();
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const finish = async () => { t.mock.timers.tick(450); await turn(); t.mock.timers.tick(1100); await turn(); };
    try {
      [12, 13, 14].forEach(n => mode.enter(S(n))); mode.undo(); await finish();
      assert.equal(mode.view().state?.current, 0);
      assert.equal(mode.view().state?.history.length, 0);
      assert.equal(mode.view().game?.current.length, 2);
      mode.enter(S(20)); await finish();
      assert.equal(mode.view().state?.current, 1);
      assert.deepEqual(mode.view().state?.history[0].darts.map(d => d.name), ['S12', 'S13', 'S20']);
    } finally { endAnyGame(); t.mock.timers.reset(); }
  });
}
