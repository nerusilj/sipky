import test, { afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as turn } from 'node:timers/promises';
import * as store from '../src/game/shooterStore.ts';
import { DEFAULT_SHOOTER_SETTINGS, SHOOTER_SECONDS, SHOOTER_RANDOM_SECONDS, createShooter, deriveShooter, setShooterVisit, commitShooterVisit, undoShooter, shooterShotSeconds, shooterVisitTimeLimits, validShooterSettings } from '../src/game/shooter.ts';
import type { ShooterSettings } from '../src/game/shooter.ts';
import { parseShooterSetup } from '../src/game/shooterSetup.ts';
import { makeDart } from '../src/game/x01.ts';
import type { Dart } from '../src/game/x01.ts';
import { readCastMessage, shooterDisplay } from '../src/cast/protocol.ts';
import { endAnyGame } from '../src/game/activeGame.ts';
import { setAutodartsEnabled, setSoundEnabled } from '../src/settings.ts';
import { SHOOTER_DRAW_MS, SHOOTER_DRAW_SPIN_MS, SHOOTER_DRAW_REVEAL_MS, SHOOTER_WHEEL_TARGETS, shooterWheelAngle, shooterWheelValue } from '../src/game/shooterDraw.ts';

const players = ['Anna', 'Petr'].map(name => ({ id: name, name, color: '#fff' }));
const settings = { ...DEFAULT_SHOOTER_SETTINGS, variant: 'dart', seconds: 'random' } as const;
const frame = (darts: Dart[] = []) => ({ type: 'state', data: { connected: true, running: true, event: 'throwDetected', throws: darts.map(d => ({ segmentNumber: d.number, multiplier: d.multiplier, segmentName: d.name })) } });
const view = store.getShooterSnapshot;
let now = 0;
function start(rules: ShooterSettings = settings) {
  endAnyGame(); setSoundEnabled(false); now = 0;
  mock.method(performance, 'now', () => now);
  store.setShooterBoardConnected(true); store.feedShooterFromBoard(frame()); store.startShooter(rules, players, 765);
}
function advance(ms: number) { now += ms; store.tickShooterClock(); }
function firstReady() { advance(SHOOTER_DRAW_MS); assert.equal(view().clock.phase, 'off'); }
afterEach(() => { endAnyGame(); store.setShooterBoardConnected(false); mock.timers.reset(); mock.restoreAll(); });

test('Obě varianty a všechny limity: první šipka každého tahu nemá čas, druhá a třetí mají celý limit', () => {
  for (const variant of ['classic', 'dart'] as const) for (const seconds of [...SHOOTER_SECONDS, 15, 'random'] as const) {
    start({ ...settings, variant, seconds });
    for (let visit = 0; visit < 4; visit++) {
      advance(SHOOTER_DRAW_MS);
      assert.equal(view().clock.phase, 'off');
      advance(120000);
      assert.equal(view().game?.current.length, 0);
      for (let dart = 0; dart < 3; dart++) {
        if (dart) {
          if (variant === 'dart') advance(SHOOTER_DRAW_MS);
          assert.equal(view().clock.phase, 'running');
          assert.equal(view().clock.remainingMs, view().state!.timeLimits[dart] * 1000);
        }
        store.enterShooterDart(makeDart(view().state!.target!, 1));
      }
      assert.equal(view().state?.history.length, visit + 1);
    }
  }
});

test('Náhodný čas: všechna povolená trvání, nezávislý stabilní los a kompatibilní sestavy', () => {
  assert.ok(validShooterSettings(settings));
  assert.equal(validShooterSettings({ ...settings, roulette: 'yes' }), false);
  for (const seconds of [-1, 1, 2, 3.5, 11, 12, 16, '7', null]) assert.equal(validShooterSettings({ ...settings, seconds }), false);
  assert.equal(validShooterSettings({ ...settings, randomTimeVersion: 4 }), false);
  const game = createShooter(settings, players, 765);
  const times = Array.from({ length: 60 }, (_, i) => shooterVisitTimeLimits(game, i)).flat();
  assert.deepEqual([...new Set(times)].sort((a,b) => a-b), [...SHOOTER_RANDOM_SECONDS]);
  assert.deepEqual(deriveShooter(game).targets, deriveShooter(createShooter({ ...settings, seconds: 0 }, players, 765)).targets);
  const original = deriveShooter(game).timeLimits;
  const corrected = setShooterVisit(game, [makeDart(0, 0)]);
  assert.deepEqual(deriveShooter(JSON.parse(JSON.stringify(corrected))).timeLimits, original);
  assert.deepEqual(deriveShooter(undoShooter(commitShooterVisit(corrected))).timeLimits, original);
  assert.equal(parseShooterSetup(JSON.stringify({ settings, playerIds: ['Anna'] })).settings.seconds, 'random');
  assert.equal(parseShooterSetup(JSON.stringify({ settings: { finish: 'rounds', rounds: 10, seconds: 10 } })).settings.roulette, true);
  assert.deepEqual(shooterVisitTimeLimits(createShooter({ ...settings, seconds: 15 }, players, 765), 3), [15,15,15]);
});

test('Nové sestavy používají 3–10 s, staré záznamy zachovají obě původní verze a TV je rozliší', () => {
  const { randomTimeVersion, ...legacySettings } = settings;
  const game = createShooter(legacySettings, players, 765);
  const legacyTimes = Array.from({length:60}, (_,i)=>shooterVisitTimeLimits(game,i)).flat();
  assert.deepEqual([...new Set(legacyTimes)].sort((a,b)=>a-b), [5,8,10,15]);
  assert.deepEqual(deriveShooter(JSON.parse(JSON.stringify(game))).timeLimits, deriveShooter(game).timeLimits);
  const upgraded = parseShooterSetup(JSON.stringify({settings:legacySettings})).settings;
  assert.equal(upgraded.randomTimeVersion, 3);
  assert.ok(shooterVisitTimeLimits(createShooter(upgraded, players, 765),0).every(n=>SHOOTER_RANDOM_SECONDS.includes(n as typeof SHOOTER_RANDOM_SECONDS[number])));
  const previousSettings = { ...settings, randomTimeVersion: 2 } as const;
  const previousGame = createShooter(previousSettings, players, 765);
  assert.deepEqual([...new Set(Array.from({length:60}, (_,i)=>shooterVisitTimeLimits(previousGame,i)).flat())].sort((a,b)=>a-b), [3,5,8]);
  assert.deepEqual(deriveShooter(JSON.parse(JSON.stringify(previousGame))).timeLimits, deriveShooter(previousGame).timeLimits);
  assert.equal(parseShooterSetup(JSON.stringify({settings:previousSettings})).settings.randomTimeVersion,3);
  for(const rules of [settings,previousSettings,legacySettings]) {
    const display = shooterDisplay(deriveShooter(createShooter(rules, players,765)),{phase:'running',remainingMs:1000});
    const message = (timeLimits: number[]) => ({v:1,seq:1,type:'state',snapshot:{venue:'Test',autodartsEnabled:true,boardVisible:true,game:{...display,score:{...display.score,timeLimits}}}});
    assert.ok(readCastMessage(message(display.score.timeLimits)));
    assert.equal(readCastMessage(message(rules.randomTimeVersion === undefined ? [3,3,3] : [15,15,15])),undefined);
    assert.equal(readCastMessage({v:1,seq:1,type:'state',snapshot:{venue:'Test',autodartsEnabled:true,boardVisible:true,game:{...display,score:{...display.score,settings:{...rules,randomTimeVersion:rules.randomTimeVersion === 3 ? 2 : 3}}}}}),undefined);
  }
});

test('Pevné časy 3–10 s se ukládají, přenášejí na TV a stará příprava 15 s se převede na 10 s', () => {
  assert.deepEqual(SHOOTER_SECONDS, [3,4,5,6,7,8,9,10]);
  for (const seconds of SHOOTER_SECONDS) {
    const rules = {...settings, seconds};
    const setup = parseShooterSetup(JSON.stringify({settings:rules,playerIds:['Anna'],randomOrder:false}));
    assert.equal(setup.settings.seconds,seconds);
    const game = createShooter(rules, players, 765);
    assert.deepEqual(shooterVisitTimeLimits(game,0),[seconds,seconds,seconds]);
    const display = shooterDisplay(deriveShooter(game),{phase:'running',remainingMs:seconds*1000});
    assert.ok(readCastMessage({v:1,seq:1,type:'state',snapshot:{venue:'Test',autodartsEnabled:true,boardVisible:true,game:display}}));
  }
  const old = {...settings,seconds:15,randomTimeVersion:2} as const;
  const setup = parseShooterSetup(JSON.stringify({settings:old,playerIds:['Anna'],randomOrder:false}));
  assert.equal(setup.settings.seconds,10); assert.equal(setup.settings.variant,'dart');
  assert.deepEqual(setup.playerIds,['Anna']); assert.equal(setup.randomOrder,false);
  assert.deepEqual(deriveShooter(createShooter(old,players,765)).timeLimits,[15,15,15]);
});

test('Klasický: cíl i čas sdílí tři šipky a všichni hráči v kole', () => {
  const game = createShooter({ ...settings, variant: 'classic' }, players, 765);
  for (let round = 0; round < 15; round++) {
    const first = shooterVisitTimeLimits(game, round * 2);
    assert.ok(first.every(n => n === first[0]));
    assert.deepEqual(first, shooterVisitTimeLimits(game, round * 2 + 1));
  }
});

test('Kolo: první šipka bez limitu, po dalším losu rovnou celý čas bez přípravy', () => {
  start(); assert.equal(view().clock.phase, 'drawing'); assert.equal(view().clock.drawStage, 'both');
  assert.equal(view().clock.remainingMs, SHOOTER_DRAW_MS);
  advance(SHOOTER_DRAW_SPIN_MS - 1); assert.equal(view().clock.drawStage, 'both'); assert.equal(view().game?.current.length, 0);
  advance(1); assert.equal(view().clock.drawStage, 'reveal'); assert.equal(view().clock.remainingMs, SHOOTER_DRAW_REVEAL_MS);
  advance(SHOOTER_DRAW_REVEAL_MS - 1); assert.equal(view().clock.phase, 'drawing');
  advance(1); assert.equal(view().clock.phase, 'off');
  advance(60000); assert.equal(view().game?.current.length, 0);
  assert.equal(shooterShotSeconds(view().state!), 0);
  store.enterShooterDart(makeDart(view().state!.target!, 1));
  advance(SHOOTER_DRAW_MS); const seconds = shooterShotSeconds(view().state!);
  assert.equal(view().clock.phase, 'running'); assert.equal(view().clock.remainingMs, seconds * 1000);
  advance(seconds * 1000 - 1); assert.equal(view().game?.current.length, 1);
  advance(1); assert.equal(view().game?.current[1].timeout, true);
});

test('Pevný čas běží hned po losu, pauza jej přeruší a obnova nemá přípravu', () => {
  start({ ...settings, seconds: 10 });
  advance(SHOOTER_DRAW_MS); store.enterShooterDart(makeDart(view().state!.target!, 1));
  advance(SHOOTER_DRAW_MS); assert.equal(view().clock.phase, 'running'); assert.equal(view().clock.remainingMs, 10000);
  advance(1000); store.pauseShooter();
  advance(30000); assert.equal(view().clock.phase, 'paused'); assert.equal(view().game?.current.length, 1);
  store.resumeShooterClock(); assert.equal(view().clock.phase, 'running'); assert.equal(view().clock.remainingMs, 10000);
});

test('Hra bez připojeného terče po losu automaticky odpočítává a timeout lze potvrdit', () => {
  start(); store.endShooter(); store.setShooterBoardConnected(false);
  store.startShooter(settings, players, 765);
  advance(SHOOTER_DRAW_MS); store.enterShooterDart(makeDart(view().state!.target!, 1));
  advance(SHOOTER_DRAW_MS); assert.equal(view().clock.phase, 'running');
  advance(shooterShotSeconds(view().state!) * 1000); assert.equal(view().game?.current[1].timeout, true);
  store.resumeShooterClock(); advance(SHOOTER_DRAW_MS); assert.equal(view().clock.phase, 'running');
});

test('Vypnuté Autodarts nebrání časované hře přes klávesnici', () => {
  start(); store.endShooter(); setAutodartsEnabled(false);
  try {
    store.startShooter(settings, players, 765); firstReady();
    store.enterShooterDart(makeDart(view().state!.target!, 1));
    assert.equal(view().state?.points[0], 1); assert.equal(view().clock.phase, 'drawing');
    advance(SHOOTER_DRAW_MS); assert.equal(view().clock.phase, 'running');
  } finally { setAutodartsEnabled(true); }
});

test('Nový cíl: po fyzické šipce nová ruleta a ihned limit, snapshot jej neprodlužuje', () => {
  start(); firstReady();
  const dart = makeDart(view().state!.target!, 1);
  store.feedShooterFromBoard(frame([dart])); assert.equal(view().clock.phase, 'drawing');
  const limits = view().state!.timeLimits;
  advance(SHOOTER_DRAW_MS); assert.equal(view().clock.phase, 'running'); assert.equal(view().clock.remainingMs, limits[1] * 1000);
  advance(1000); const left = view().clock.remainingMs;
  store.feedShooterFromBoard(frame([dart])); assert.equal(view().clock.remainingMs, left);
  assert.equal(view().state?.points[0], 1); assert.equal(view().game?.current.length, 1);
});

test('Klasický: žádné další losování při druhé šipce a u dalšího hráče stejného kola', () => {
  start({ ...settings, variant: 'classic' }); firstReady();
  const target = view().state!.target!, limits = view().state!.timeLimits;
  const darts = [makeDart(target,1)];
  store.feedShooterFromBoard(frame(darts)); assert.equal(view().clock.phase, 'running');
  darts.push(makeDart(target,1)); store.feedShooterFromBoard(frame(darts));
  darts.push(makeDart(target,1)); store.feedShooterFromBoard(frame(darts));
  store.feedShooterFromBoard(frame());
  assert.equal(view().state?.current, 1); assert.equal(view().clock.phase, 'off');
  advance(60000); assert.equal(view().game?.current.length, 0);
  assert.deepEqual(view().state?.timeLimits, limits); assert.equal(view().state?.target, target);
});

test('Klasický: společný odhalený cíl dovolí i kompletní snapshot tří šipek', () => {
  start({ ...settings, variant: 'classic' }); firstReady();
  const dart=makeDart(view().state!.target!,1);
  store.feedShooterFromBoard(frame([dart,dart,dart]));
  assert.equal(view().game?.current.length,3); assert.equal(view().state?.points[0],3);
  store.feedShooterFromBoard(frame()); assert.equal(view().state?.current,1);
});

test('Ruleta bez časového limitu také blokuje předčasný fyzický hod, vytažení jej nepřipíše', () => {
  start({ ...DEFAULT_SHOOTER_SETTINGS, variant: 'dart' });
  store.feedShooterFromBoard(frame([makeDart(view().state!.target!,1)]));
  assert.equal(view().game?.current.length, 0);
  advance(3000); store.feedShooterFromBoard(frame()); assert.equal(view().game?.current.length, 0);
  store.resumeShooterClock(); advance(SHOOTER_DRAW_MS); assert.equal(view().clock.phase, 'off');
  store.feedShooterFromBoard(frame([makeDart(view().state!.target!,1)]));
  assert.equal(view().game?.current.length, 1); assert.equal(view().clock.phase, 'drawing');
});

test('Ruleta: předčasný druhý hod zachová první body a čeká na čistý terč', () => {
  start(); firstReady(); const first = makeDart(view().state!.target!,1);
  store.feedShooterFromBoard(frame([first]));
  store.feedShooterFromBoard(frame([first,makeDart(view().state!.target!,1)]));
  assert.equal(view().game?.current.length,1); assert.equal(view().state?.points[0],1);
  store.feedShooterFromBoard(frame()); store.resumeShooterClock(); advance(SHOOTER_DRAW_MS);
  store.feedShooterFromBoard(frame([makeDart(view().state!.target!,1)]));
  assert.equal(view().game?.current.length,2); assert.equal(view().state?.points[0],3); // Single 1 + vnější BULL 2.
});

test('Ruleta: dva nové hody v jednom snapshotu nepřeskočí další losování', () => {
  start(); firstReady(); const target=view().state!.target!;
  store.feedShooterFromBoard(frame([makeDart(target,1),makeDart(target,1)]));
  assert.equal(view().game?.current.length,1); assert.equal(view().state?.points[0],1);
  advance(10000); store.feedShooterFromBoard(frame());
  assert.equal(view().game?.current.length,1);
});

test('Zápis z klávesnice spustí další los i čas, opravy a Zpět zachovají los a návštěva se předá', () => {
  start(); firstReady(); const limits=view().state!.timeLimits;
  store.enterShooterDart(makeDart(view().state!.target!,1)); advance(SHOOTER_DRAW_MS);
  assert.equal(view().clock.phase,'running');
  store.replaceShooterDart(0,makeDart(0,0)); store.undoShooterDart();
  assert.deepEqual(view().state?.timeLimits,limits); assert.equal(view().game?.current.length,0);
  store.resumeShooterClock();
  for(let i=0;i<3;i++) {
    store.enterShooterDart(makeDart(0,0));
    if (i < 2 && view().clock.phase === 'drawing') advance(SHOOTER_DRAW_MS);
  }
  assert.equal(view().state?.current,1); assert.equal(view().state?.history.length,1);
});

test('Klávesnice nepřijme předčasný ani pozdní hod a nepřepisuje timeout', () => {
  start(); const dart = makeDart(view().state!.target!, 1);
  store.enterShooterDart(dart); assert.equal(view().game?.current.length, 0);
  advance(SHOOTER_DRAW_MS); store.enterShooterDart(dart); assert.equal(view().game?.current.length, 1);
  store.enterShooterDart(dart); assert.equal(view().game?.current.length, 1);
  advance(SHOOTER_DRAW_MS - 1); store.enterShooterDart(dart); assert.equal(view().game?.current.length, 1);
  advance(1); assert.equal(view().clock.phase, 'running'); now += shooterShotSeconds(view().state!) * 1000;
  store.enterShooterDart(dart); assert.equal(view().game?.current.length, 2);
  assert.equal(view().game?.current[1].timeout, true); assert.equal(view().state?.points[0], 1);
});

test('Opravený fyzický tah se předá i po předčasném hodu během dalšího losování', () => {
  start(); firstReady(); const first=makeDart(view().state!.target!,1);
  store.feedShooterFromBoard(frame([first])); advance(SHOOTER_DRAW_MS);
  store.replaceShooterDart(0,makeDart(0,0)); store.resumeShooterClock();
  const second=makeDart(view().state!.target!,1);
  store.feedShooterFromBoard(frame([first,second]));
  store.feedShooterFromBoard(frame([first,second,makeDart(view().state!.target!,1)]));
  assert.equal(view().game?.current.length,2);
  store.feedShooterFromBoard(frame()); store.resumeShooterClock(); advance(SHOOTER_DRAW_MS);
  store.feedShooterFromBoard(frame([makeDart(view().state!.target!,1)]));
  assert.equal(view().state?.current,1); assert.equal(view().state?.points[0],3); // Vnější BULL 2 + single 1 po opravě první šipky.
});

test('Pauza, odpojení a konec hry zruší losování bez pozdějšího timeoutu', () => {
  start(); store.resumeShooterClock(); store.pauseShooter(); advance(20000);
  assert.equal(view().clock.phase,'paused'); assert.equal(view().game?.current.length,0);
  store.resumeShooterClock(); store.setShooterBoardConnected(false); advance(20000);
  assert.equal(view().clock.phase,'offline'); assert.equal(view().game?.current.length,0);
  store.endShooter(); advance(20000); assert.equal(view().state,undefined);
});

test('Bot čeká na losování; ukončení ruší čekající animaci i hod', async () => {
  start(); store.endShooter(); mock.timers.enable({apis:['setTimeout']});
  store.startShooter(DEFAULT_SHOOTER_SETTINGS,[{...players[0],bot:'hard'},players[1]],765);
  store.setShooterBoardConnected(false);
  await turn(); mock.timers.tick(SHOOTER_DRAW_MS - 1); assert.equal(view().game?.current.length,0);
  now=SHOOTER_DRAW_MS; store.tickShooterClock(); await turn();
  mock.timers.tick(901); assert.equal(view().game?.current.length,1);
  store.endShooter(); now+=20000; mock.timers.tick(20000); assert.equal(view().game,undefined);
});

test('TV přenáší současný los i společné odhalení, přijímá starší kroky a odmítá poškozené hodnoty', () => {
  const state=deriveShooter(createShooter(settings,players,765));
  const display=shooterDisplay(state,{phase:'drawing',remainingMs:SHOOTER_DRAW_MS,drawStage:'both'});
  const message=(game:unknown)=>({v:1,seq:1,type:'state',snapshot:{venue:'Test',autodartsEnabled:true,boardVisible:true,game}});
  assert.ok(readCastMessage(message(display)));
  for(const timeLimits of [undefined,[5,8],[5,11,10],[-1,8,10]]) assert.equal(readCastMessage(message({...display,score:{...display.score,timeLimits}})),undefined);
  assert.ok(readCastMessage(message({...display,clock:{phase:'drawing',remainingMs:400,drawStage:'reveal'}})));
  assert.ok(readCastMessage(message({...display,clock:{phase:'drawing',remainingMs:500,drawStage:'time'}})));
  for(const clock of [{phase:'drawing',remainingMs:SHOOTER_DRAW_MS + 1,drawStage:'both'},{phase:'drawing',remainingMs:401,drawStage:'reveal'},{phase:'drawing',remainingMs:400,drawStage:'both'}]) assert.equal(readCastMessage(message({...display,clock})),undefined);
  const old=shooterDisplay(deriveShooter(createShooter({...settings,seconds:10},players,765)),{phase:'ready',remainingMs:0});
  assert.ok(readCastMessage(message({...old,score:{...old.score,timeLimits:undefined}})));
});

test('Obíhající výběr skončí na každém cíli a při doběhu zpomaluje', () => {
  for(const values of [SHOOTER_WHEEL_TARGETS,[...SHOOTER_WHEEL_TARGETS,25],SHOOTER_RANDOM_SECONDS]) {
    for(const selected of values) for(const reverse of [false,true]) {
      assert.equal(shooterWheelAngle(values,selected,0,reverse),0);
      const end=shooterWheelAngle(values,selected,1,reverse);
      assert.equal(shooterWheelValue(values,end),selected);
      const mid=shooterWheelAngle(values,selected,.5,reverse), late=shooterWheelAngle(values,selected,.9,reverse);
      assert.ok(Math.abs(mid) < Math.abs(late) && Math.abs(late) < Math.abs(end));
      assert.ok(Math.abs(end-late) < Math.abs(late-mid));
      assert.equal(shooterWheelAngle(values,selected,2,reverse),end);
    }
  }
});

test('Obíhající výběr naváže na předchozí polohu bez skoku a skončí na dalším cíli', () => {
  for (const values of [SHOOTER_WHEEL_TARGETS, [...SHOOTER_WHEEL_TARGETS, 25]]) {
    for (const start of [-1120, 0, 217.5, 1440, 9876]) for (const selected of values) for (const reverse of [false, true]) {
      assert.equal(shooterWheelAngle(values, selected, 0, reverse, start), start);
      const end = shooterWheelAngle(values, selected, 1, reverse, start);
      assert.equal(shooterWheelValue(values, end), selected);
      assert.ok(reverse ? end <= start - 1080 && end > start - 1440 : end >= start + 1080 && end < start + 1440);
      const mid = shooterWheelAngle(values, selected, .5, reverse, start);
      assert.ok(reverse ? end < mid && mid < start : start < mid && mid < end);
    }
  }
});
