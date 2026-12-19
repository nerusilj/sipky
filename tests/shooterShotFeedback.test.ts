import test, { afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import * as store from '../src/game/shooterStore.ts';
import { DEFAULT_SHOOTER_SETTINGS } from '../src/game/shooter.ts';
import type { ShooterSettings } from '../src/game/shooter.ts';
import { SHOOTER_DRAW_MS } from '../src/game/shooterDraw.ts';
import { SHOOTER_SHOT_FEEDBACK_MS } from '../src/game/shooterShotFeedback.ts';
import { makeDart } from '../src/game/x01.ts';
import type { Dart } from '../src/game/x01.ts';
import { isSoundEnabled,isCallerEnabled,isAutodartsEnabled,setSoundEnabled,setCallerEnabled,setAutodartsEnabled } from '../src/settings.ts';
import { readCastMessage,shooterDisplay } from '../src/cast/protocol.ts';

const previous={sound:isSoundEnabled(),caller:isCallerEnabled(),autodarts:isAutodartsEnabled()};
const players=['Anna','Petr'].map(name=>({id:name,name,color:'#fff'}));
const view=store.getShooterSnapshot;
const frame=(darts:Dart[]=[])=>({type:'state',data:{connected:true,running:true,throws:darts.map(d=>({segmentNumber:d.number,multiplier:d.multiplier,segmentName:d.name}))}});
let now=0;
function start(rules:Partial<ShooterSettings>={},physical=false){
  store.endShooter();setSoundEnabled(false);setCallerEnabled(false);setAutodartsEnabled(physical);now=0;
  mock.method(performance,'now',()=>now);store.setShooterBoardConnected(physical);store.feedShooterFromBoard(frame());
  store.startShooter({...DEFAULT_SHOOTER_SETTINGS,roulette:false,...rules},players,765);
}
function advance(ms:number){now+=ms;store.tickShooterClock();}
afterEach(()=>{store.endShooter();store.setShooterBoardConnected(false);mock.restoreAll();setSoundEnabled(previous.sound);setCallerEnabled(previous.caller);setAutodartsEnabled(previous.autodarts);});

test('Odezva je zelená za bodovaný hod a červená za minutí i bez zvuku, třetí hod přežije předání hráče',()=>{
  for(const variant of ['classic','dart'] as const){
    start({variant});assert.equal(view().clock.shotFeedback,undefined);
    store.enterShooterDart(makeDart(view().state!.target!,1));const first=view().clock.shotFeedback!;
    assert.equal(first.hit,true);assert.ok(first.at>0);
    store.enterShooterDart(makeDart(0,0));const second=view().clock.shotFeedback!;
    assert.equal(second.hit,false);assert.ok(second.id>first.id);
    store.enterShooterDart(makeDart(view().state!.target!,1));
    assert.equal(view().state?.current,1);assert.equal(view().state?.visit.length,0);
    assert.equal(view().clock.shotFeedback?.hit,true);assert.ok(view().clock.shotFeedback!.id>second.id);
    store.endShooter();mock.restoreAll();
  }
});

test('Fyzické opakování, opravy a Zpět nezopakují vizuální odezvu',()=>{
  start({},true);const hit=makeDart(view().state!.target!,1);
  store.feedShooterFromBoard(frame([hit]));const cue=view().clock.shotFeedback;
  store.feedShooterFromBoard(frame([hit]));assert.deepEqual(view().clock.shotFeedback,cue);
  store.replaceShooterDart(0,makeDart(0,0));assert.equal(view().clock.shotFeedback,undefined);
  store.undoShooterDart();assert.equal(view().clock.shotFeedback,undefined);
});

test('Nový los odezvu nesmaže, po doběhnutí zanikne a pauza / konec ji zruší okamžitě',()=>{
  start({variant:'dart',roulette:true});advance(SHOOTER_DRAW_MS);
  store.enterShooterDart(makeDart(view().state!.target!,1));assert.equal(view().clock.phase,'drawing');
  const cue=view().clock.shotFeedback!;advance(SHOOTER_SHOT_FEEDBACK_MS-1);assert.deepEqual(view().clock.shotFeedback,cue);
  advance(1);assert.equal(view().clock.shotFeedback,undefined);
  advance(SHOOTER_DRAW_MS);store.enterShooterDart(makeDart(0,0));assert.equal(view().clock.shotFeedback?.hit,false);
  store.pauseShooter();assert.equal(view().clock.shotFeedback,undefined);
  store.endShooter();assert.equal(view().clock.shotFeedback,undefined);
});

test('Timeout a předčasné potvrzení nevytvářejí odezvu nového skutečného hodu',()=>{
  start({seconds:3,timeFromFirstDart:true});advance(3000);
  assert.equal(view().game?.current[0].timeout,true);assert.equal(view().clock.shotFeedback,undefined);
  store.continueShooterAutomatically();store.nextShooterPlayer();assert.equal(view().clock.shotFeedback,undefined);
});

test('TV přenese jedinou odezvu, starý snapshot bez ní platí a poškozené hodnoty neprojdou',()=>{
  start();store.enterShooterDart(makeDart(view().state!.target!,1));
  const display=shooterDisplay(view().state!,view().clock);
  const message=(shotFeedback:unknown)=>({v:1,seq:1,type:'state',snapshot:{venue:'Test',autodartsEnabled:true,boardVisible:true,game:{...display,clock:{...display.clock,shotFeedback}}}});
  assert.ok(readCastMessage(message(display.clock.shotFeedback)));assert.ok(readCastMessage(message(undefined)));
  for(const cue of [null,{}, {id:0,hit:true,at:1},{id:1,hit:'yes',at:1},{id:1,hit:true,at:Infinity},{id:1.5,hit:true,at:1}])assert.equal(readCastMessage(message(cue)),undefined);
});
