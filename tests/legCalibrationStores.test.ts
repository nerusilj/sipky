import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as turn } from 'node:timers/promises';
import { legCalibration, LEG_CALIBRATION_TIMEOUT_MS } from '../src/game/legCalibration.ts';
import * as x01 from '../src/game/gameStore.ts';
import * as cricket from '../src/game/cricketStore.ts';
import * as killer from '../src/game/killerStore.ts';
import * as shooter from '../src/game/shooterStore.ts';
import { endAnyGame, feedActiveGame } from '../src/game/activeGame.ts';
import { makeDart } from '../src/game/x01.ts';
import type { Dart } from '../src/game/x01.ts';
import { DEFAULT_KILLER_SETTINGS } from '../src/game/killer.ts';
import { DEFAULT_SHOOTER_SETTINGS } from '../src/game/shooter.ts';
import { isLegAutoCalibrationEnabled, setLegAutoCalibrationEnabled, setSoundEnabled } from '../src/settings.ts';

const players = ['A', 'B'].map(id => ({ id, name: id, color: '#ffffff' }));
let preparationCommands: string[]=[];
const frame = (darts: Dart[] = [], status = 'Throw') => ({ type: 'state', data: { status, connected: true, running: true,
  throws: darts.map(d => ({ segmentNumber: d.number, multiplier: d.multiplier, segmentName: d.name })) } });
function feed(darts: Dart[] = [], status = 'Throw') { const payload = frame(darts, status); feedActiveGame(payload); legCalibration.observe(payload); }
function setup() {
  endAnyGame(); setSoundEnabled(false); setLegAutoCalibrationEnabled(true);
  let calls = 0;
  preparationCommands=[];
  legCalibration.configure(true, async action => {
    preparationCommands.push(action);
    if(action==='reset')queueMicrotask(()=>feed());
    else calls++;
  });
  legCalibration.syncConnection(true, false); feed();
  return () => calls;
}
function cleanup() { endAnyGame(); setLegAutoCalibrationEnabled(false); }
async function calibrated() { await turn(); feed([], 'Calibrating'); feed(); await turn(); assert.equal(legCalibration.get(), undefined); }

test('volba je výchozí vypnutá a ukládá se pro další spuštění', () => {
  assert.equal(isLegAutoCalibrationEnabled(), false);
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { setItem: (key: string, value: string) => values.set(key, value) } });
  try {
    setLegAutoCalibrationEnabled(true); assert.equal(values.get('sipky.legAutoCalibrationEnabled'), 'true');
    setLegAutoCalibrationEnabled(false); assert.equal(values.get('sipky.legAutoCalibrationEnabled'), 'false');
  } finally { if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor); else Reflect.deleteProperty(globalThis, 'localStorage'); }
});

const modes = [
  { mode: 'x01', start: () => x01.startGame({ startScore: 101, doubleOut: false, legsToWin: 2 }, players),
    end: x01.endGame, rematch: x01.rematch, hit: x01.enterDart, next: x01.nextPlayer, undo: x01.undoDart, get: x01.getGameSnapshot },
  { mode: 'cricket', start: () => cricket.startCricket({ legsToWin: 2 }, players),
    end: cricket.endCricket, rematch: cricket.rematchCricket, hit: cricket.enterCricketDart, next: cricket.nextCricketPlayer, undo: cricket.undoCricketDart, get: cricket.getCricketSnapshot },
  { mode: 'killer', start: () => killer.startKiller({ ...DEFAULT_KILLER_SETTINGS, legsToWin: 2 }, players, 95),
    end: killer.endKiller, rematch: killer.rematchKiller, hit: killer.enterKillerDart, next: killer.nextKillerPlayer, undo: killer.undoKillerDart, get: killer.getKillerSnapshot },
  { mode: 'shooter', start: () => shooter.startShooter({ ...DEFAULT_SHOOTER_SETTINGS, roulette: false }, players, 95),
    end: shooter.endShooter, rematch: shooter.rematchShooter, hit: shooter.enterShooterDart, next: shooter.nextShooterPlayer, undo: shooter.undoShooterDart, get: shooter.getShooterSnapshot },
];
for (const mode of modes) test(`${mode.mode}: start i odveta čekají, během kalibrace se nezapisuje fyzická ani ruční šipka`, async () => {
  const calls = setup();
  try {
    mode.start(); await turn(); assert.equal(calls(), 1); assert.equal(legCalibration.get()?.mode, mode.mode);
    assert.deepEqual(preparationCommands,['reset','calibrate']);
    mode.hit(makeDart(20, 1)); mode.next(); mode.undo(); feed([makeDart(20, 1)]);
    assert.equal(mode.get().game?.current.length, 0); assert.equal(mode.get().game?.visits.length, 0);
    await calibrated(); feed([makeDart(20, 1)]); assert.equal(mode.get().game?.current.length, 1);
    mode.rematch(); await turn(); assert.equal(calls(), 1); assert.equal(legCalibration.get()?.phase, 'waiting-empty');
    feed(); await turn(); assert.equal(calls(), 2);assert.deepEqual(preparationCommands,['reset','calibrate','reset','calibrate']); await calibrated();
    mode.end(); assert.equal(legCalibration.get(), undefined);
  } finally { cleanup(); }
});

test('X01: po fyzickém zavření kalibruje další leg, běžný tah ani konec zápasu ji nespustí', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); const calls = setup();
  const complete = async () => { t.mock.timers.tick(450); await turn(); t.mock.timers.tick(1000); await turn(); };
  const checkout = [makeDart(20, 3), makeDart(13, 3), makeDart(1, 2)];
  try {
    x01.startGame({ startScore: 101, doubleOut: false, legsToWin: 2 }, [players[0]]); await calibrated();
    feed(checkout); assert.equal(legCalibration.get(), undefined); feed(); await complete();
    assert.equal(x01.getGameSnapshot().state?.leg, 2); assert.equal(legCalibration.get()?.leg, 2); assert.equal(calls(), 2);
    await calibrated(); feed([makeDart(0, 0)]); feed(); await complete(); assert.equal(calls(), 2);
    feed(checkout); feed(); await complete();
    assert.equal(x01.getGameSnapshot().state?.winner, 0); assert.equal(legCalibration.get(), undefined); assert.equal(calls(), 2);
  } finally { cleanup(); }
});

test('Cricket: další leg kalibruje po dohození posledního čísla', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); const calls = setup();
  const visit = async (darts: Dart[]) => { feed(darts); feed(); t.mock.timers.tick(450); await turn(); t.mock.timers.tick(1000); await turn(); };
  try {
    cricket.startCricket({ legsToWin: 2, scoring: 'noScore' }, [players[0]]); await calibrated();
    await visit([20, 19, 18].map(n => makeDart(n, 3))); await visit([17, 16, 15].map(n => makeDart(n, 3)));
    assert.equal(calls(), 1);
    await visit([makeDart(25, 2), makeDart(25, 1)]);
    assert.equal(cricket.getCricketSnapshot().state?.leg, 2); assert.equal(legCalibration.get()?.leg, 2); assert.equal(calls(), 2);
  } finally { cleanup(); }
});

test('Killer: vyřazení posledního soupeře spustí přípravu dalšího legu', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); const calls = setup();
  const visit = async (darts: Dart[]) => { feed(darts); feed(); t.mock.timers.tick(450); await turn(); t.mock.timers.tick(1000); await turn(); };
  try {
    killer.startKiller({ ...DEFAULT_KILLER_SETTINGS, legsToWin: 2 }, players, 95); await calibrated();
    const [own, rival] = killer.getKillerSnapshot().state!.numbers as number[];
    await visit([makeDart(own, 2), makeDart(rival, 1), makeDart(rival, 1)]);
    killer.nextKillerPlayer(); t.mock.timers.tick(450); await turn(); t.mock.timers.tick(1000); await turn();
    await visit([makeDart(rival, 1)]);
    assert.equal(killer.getKillerSnapshot().state?.leg, 2); assert.equal(legCalibration.get()?.leg, 2); assert.equal(calls(), 2);
  } finally { cleanup(); }
});

test('X01: po rozhozu kalibruje až po potvrzení výsledku a pokračování do dalšího legu', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const calls = setup();
  const complete = async () => { t.mock.timers.tick(450); await turn(); t.mock.timers.tick(1000); await turn(); };
  try {
    modes[0].start(); await calibrated();
    assert.equal(x01.finishLegByBullOff(), true); assert.equal(calls(), 1);
    for (const dart of [makeDart(25, 2), makeDart(25, 1)]) { x01.enterDart(dart); x01.nextPlayer(); await complete(); }
    assert.equal(x01.getGameSnapshot().bullOffResultOpen, true); assert.equal(legCalibration.get(), undefined);
    x01.continueAfterBullOff(); await turn();
    assert.equal(x01.getGameSnapshot().state?.leg, 2); assert.equal(legCalibration.get()?.leg, 2); assert.equal(calls(), 2);
  } finally { cleanup(); }
});

test('boti i časomíra Shooteru čekají také při timeoutu a po zrušení hry nic nedoběhne', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); setup();
  try {
    shooter.setShooterBoardConnected(true);
    shooter.startShooter({ ...DEFAULT_SHOOTER_SETTINGS, seconds: 10 }, players, 95);
    shooter.resumeShooterClock(); assert.equal(shooter.getShooterSnapshot().clock.phase, 'blocked');
    t.mock.timers.tick(LEG_CALIBRATION_TIMEOUT_MS); await turn(); assert.equal(shooter.getShooterSnapshot().game?.current.length, 0);
    shooter.endShooter();
    x01.startGame({ startScore: 101, doubleOut: false, legsToWin: 2 }, [{ ...players[0], bot: 'easy' }]);
    t.mock.timers.tick(5000); await turn(); assert.equal(x01.getGameSnapshot().game?.current.length, 0);
    await calibrated(); t.mock.timers.tick(900); await turn(); assert.equal(x01.getGameSnapshot().game?.current.length, 1);
    x01.endGame(); t.mock.timers.tick(5000); await turn(); assert.equal(legCalibration.get(), undefined);
  } finally { cleanup(); shooter.setShooterBoardConnected(false); }
});
