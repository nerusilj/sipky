import test, { afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import * as store from '../src/game/shooterStore.ts';
import { DEFAULT_SHOOTER_SETTINGS, SHOOTER_SECONDS, createShooter, deriveShooter, shooterShotSeconds, validShooterSettings } from '../src/game/shooter.ts';
import type { ShooterSettings } from '../src/game/shooter.ts';
import { parseShooterSetup } from '../src/game/shooterSetup.ts';
import { SHOOTER_DRAW_MS } from '../src/game/shooterDraw.ts';
import { makeDart } from '../src/game/x01.ts';
import type { Dart } from '../src/game/x01.ts';
import { isAutodartsEnabled, isSoundEnabled, setAutodartsEnabled, setSoundEnabled } from '../src/settings.ts';
import { readCastMessage, shooterDisplay } from '../src/cast/protocol.ts';

const previous = { autodarts: isAutodartsEnabled(), sound: isSoundEnabled() };
const players = ['Anna', 'Petr'].map(name => ({ id: name, name, color: '#fff' }));
const view = store.getShooterSnapshot;
const frame = (darts: Dart[] = []) => ({ type: 'state', data: { connected: true, running: true, throws: darts.map(d => ({ segmentNumber: d.number, multiplier: d.multiplier, segmentName: d.name })) } });
let now = 0;
function start(settings: ShooterSettings, physical = false) {
  store.endShooter(); setSoundEnabled(false); setAutodartsEnabled(physical); now = 0;
  mock.method(performance, 'now', () => now);
  store.setShooterBoardConnected(physical); store.feedShooterFromBoard(frame()); store.startShooter(settings, players, 765);
}
function advance(ms: number) { now += ms; store.tickShooterClock(); }
function reveal() { if (view().clock.phase === 'drawing') advance(SHOOTER_DRAW_MS); }
afterEach(() => { store.endShooter(); store.setShooterBoardConnected(false); mock.restoreAll(); setSoundEnabled(previous.sound); setAutodartsEnabled(previous.autodarts); });

test('Čas od první šipky: obě varianty, všechny limity, všichni hráči i další kola', () => {
  for (const variant of ['classic', 'dart'] as const) for (const seconds of [0, ...SHOOTER_SECONDS, 15, 'random'] as const) for (const timeFromFirstDart of [false, true]) {
    start({ ...DEFAULT_SHOOTER_SETTINGS, variant, seconds, timeFromFirstDart });
    for (let visit = 0; visit < 4; visit++) {
      assert.equal(view().state!.current, visit % 2);
      assert.equal(view().state!.round, Math.floor(visit / 2) + 1);
      reveal();
      const state = view().state!;
      const firstSeconds = timeFromFirstDart ? state.timeLimits[0] : 0;
      assert.equal(view().clock.phase, firstSeconds ? 'running' : 'off');
      assert.equal(view().clock.remainingMs, firstSeconds * 1000);
      for (let dart = 0; dart < 3; dart++) {
        if (dart) {
          reveal(); assert.equal(view().clock.phase, seconds ? 'running' : 'off');
          assert.equal(view().clock.remainingMs, view().state!.timeLimits[dart] * 1000);
        }
        store.enterShooterDart(makeDart(view().state!.target!, 1));
      }
    }
    store.endShooter(); mock.restoreAll();
  }
});

test('Každý nový pevný limit vyprší přesně na hranici 3–10 sekund v obou variantách', () => {
  for (const variant of ['classic', 'dart'] as const) for (const seconds of SHOOTER_SECONDS) {
    start({...DEFAULT_SHOOTER_SETTINGS,variant,seconds,timeFromFirstDart:true}); reveal();
    advance(seconds*1000-1); assert.equal(view().game!.current.length,0);
    assert.equal(view().clock.remainingMs,1);
    advance(1); assert.equal(view().game!.current[0].timeout,true);
    store.endShooter(); mock.restoreAll();
  }
});

test('První časovaný hod funguje také bez ruletové animace', () => {
  for (const variant of ['classic', 'dart'] as const) {
    start({ ...DEFAULT_SHOOTER_SETTINGS, variant, seconds: 10, roulette: false, timeFromFirstDart: true });
    assert.equal(view().clock.phase, 'running'); assert.equal(view().clock.remainingMs, 10000);
    advance(9999); assert.equal(view().game!.current.length, 0);
    advance(1); assert.equal(view().game!.current[0].timeout, true);
    store.endShooter(); mock.restoreAll();
  }
});

test('Timeout první fyzické šipky nepřijme pozdní zásah a po vytažení pokračuje stejný tah', () => {
  for (const variant of ['classic', 'dart'] as const) {
    start({ ...DEFAULT_SHOOTER_SETTINGS, variant, seconds: 10, timeFromFirstDart: true }, true); reveal();
    assert.equal(view().clock.phase, 'running');
    const late = makeDart(view().state!.target!, 1);
    advance(10000); assert.equal(view().game!.current[0].timeout, true);
    store.feedShooterFromBoard(frame([late])); assert.equal(view().state!.points[0], 0); assert.equal(view().game!.current.length, 1);
    store.feedShooterFromBoard(frame()); store.continueShooterAutomatically(); reveal();
    assert.equal(view().state!.current, 0); assert.equal(view().game!.current.length, 1);
    assert.equal(view().clock.phase, 'running'); assert.equal(view().clock.remainingMs, 10000);
    store.endShooter(); mock.restoreAll();
  }
});

test('Pauza a Zpět na první šipku respektují nastavený začátek časování', () => {
  for (const variant of ['classic', 'dart'] as const) for (const timeFromFirstDart of [false, true]) {
    start({ ...DEFAULT_SHOOTER_SETTINGS, variant, seconds: 10, timeFromFirstDart }); reveal();
    const target = view().state!.target;
    store.pauseShooter(); advance(60000); store.continueShooterAutomatically();
    assert.equal(view().clock.phase, timeFromFirstDart ? 'running' : 'off');
    assert.equal(view().clock.remainingMs, timeFromFirstDart ? 10000 : 0);
    store.enterShooterDart(makeDart(target!, 1)); reveal(); store.undoShooterDart(); store.continueShooterAutomatically(); reveal();
    assert.equal(view().state!.target, target); assert.equal(view().game!.current.length, 0);
    assert.equal(view().clock.phase, timeFromFirstDart ? 'running' : 'off');
    assert.equal(view().clock.remainingMs, timeFromFirstDart ? 10000 : 0);
    store.endShooter(); mock.restoreAll();
  }
});

test('Volba se ukládá, staré záznamy ji mají vypnutou a TV odmítne rozporná pravidla', () => {
  const old = { finish: 'rounds', rounds: 10, seconds: 10 } as const;
  assert.equal(parseShooterSetup(JSON.stringify({ settings: old })).settings.timeFromFirstDart, false);
  assert.equal(shooterShotSeconds(deriveShooter(createShooter(old, players, 765))), 0);
  for (const timeFromFirstDart of [false, true]) {
    const settings = { ...DEFAULT_SHOOTER_SETTINGS, seconds: 10, timeFromFirstDart } as const;
    assert.equal(parseShooterSetup(JSON.stringify({ settings })).settings.timeFromFirstDart, timeFromFirstDart);
    assert.ok(validShooterSettings(settings));
    const state = deriveShooter(createShooter(settings, players, 765));
    assert.equal(shooterShotSeconds(state), timeFromFirstDart ? 10 : 0);
    const display = shooterDisplay(state, { phase: timeFromFirstDart ? 'running' : 'off', remainingMs: timeFromFirstDart ? 10000 : 0 });
    const message = (game: unknown) => ({ v: 1, seq: 1, type: 'state', snapshot: { venue: 'Test', autodartsEnabled: true, boardVisible: true, game } });
    assert.ok(readCastMessage(message(display)));
    assert.equal(readCastMessage(message({ ...display, score: { ...display.score, settings: { ...settings, timeFromFirstDart: !timeFromFirstDart } } })), undefined);
  }
  assert.equal(validShooterSettings({ ...old, timeFromFirstDart: 'yes' }), false);
});
