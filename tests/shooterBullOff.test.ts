import test, { afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as turn } from 'node:timers/promises';
import { createShooter, deriveShooter, commitShooterVisit, setShooterVisit, undoShooter, DEFAULT_SHOOTER_SETTINGS } from '../src/game/shooter.ts';
import { startShooterBullOffGame, cancelShooterBullOffGame } from '../src/game/shooterBullOff.ts';
import { ShooterBullOffController } from '../src/game/shooterBullOffController.ts';
import { addDart, commitVisit, deriveState, makeDart } from '../src/game/x01.ts';
import { bullDistanceDart } from '../src/game/bullOffRanking.ts';
import type { Dart, GamePlayer } from '../src/game/x01.ts';
import type { ShooterGame } from '../src/game/shooter.ts';
import * as store from '../src/game/shooterStore.ts';
import { isSoundEnabled,isCallerEnabled,isAutodartsEnabled,setSoundEnabled,setCallerEnabled,setAutodartsEnabled } from '../src/settings.ts';
import { readCastMessage,shooterDisplay } from '../src/cast/protocol.ts';

const previous={sound:isSoundEnabled(),caller:isCallerEnabled(),autodarts:isAutodartsEnabled()};
const players=['Anna','Petr','Eva'].map(name=>({id:name,name,color:'#fff'}));
const frame=(darts:Dart[]=[])=>({type:'state',data:{connected:true,running:true,throws:darts.map(d=>({segmentNumber:d.number,multiplier:d.multiplier,segmentName:d.name,coords:d.coords}))}});
function finalGame(roster:GamePlayer[]=players, leadersOnly=false){
  let game=createShooter({...DEFAULT_SHOOTER_SETTINGS,rounds:5,roulette:false},roster,765);
  for(let i=0;i<5*roster.length;i++){
    const state=deriveShooter(game);
    if(leadersOnly&&state.current<2)game=setShooterVisit(game,[makeDart(state.target!,1)]);
    game=commitShooterVisit(game);
  }
  return game;
}
function bullRound(game:ShooterGame,darts:Dart[]){
  let tie=game.tieBreak!;for(const dart of darts)tie=commitVisit(addDart(tie,dart));return{...game,tieBreak:tie};
}
let now=0;
let controller:ShooterBullOffController|undefined;
function init(){setSoundEnabled(false);setCallerEnabled(false);setAutodartsEnabled(false);now=0;mock.method(performance,'now',()=>now);}
async function advance(ms=500){now+=ms;mock.timers.tick(ms);await turn();}
async function settle(){await advance(500);await advance(500);await advance(1000);}
afterEach(()=>{controller?.stop();controller=undefined;store.endShooter();store.setShooterBoardConnected(false);mock.timers.reset();mock.restoreAll();setSoundEnabled(previous.sound);setCallerEnabled(previous.caller);setAutodartsEnabled(previous.autodarts);});

test('Shooter nabídne rozhoz jen vedoucím remizujícím, používá skutečný X01 engine a nemění body',()=>{
  const final=finalGame(players,true),before=deriveShooter(final);assert.deepEqual(before.winners,[0,1]);
  let game=startShooterBullOffGame(final,before);let state=deriveShooter(game);
  assert.equal(state.finished,false);assert.deepEqual(state.tieBreak?.players.map(p=>p.id),['Anna','Petr']);
  game=bullRound(game,[makeDart(25,1),makeDart(25,2)]);state=deriveShooter(game);
  assert.equal(state.finished,true);assert.deepEqual(state.winners,[1]);assert.deepEqual(state.points,before.points);
  assert.deepEqual(deriveShooter(JSON.parse(JSON.stringify(game))),state);
  assert.equal(deriveShooter(undoShooter(game)).finished,false);
  assert.deepEqual(deriveShooter(cancelShooterBullOffGame(game)).winners,[0,1]);
});

test('X01 rozhoz: BULL > 25 > měřená vzdálenost, při shodě pokračují jen dotčení hráči',()=>{
  const final=finalGame();let game=startShooterBullOffGame(final,deriveShooter(final));
  game=bullRound(game,[makeDart(25,2),makeDart(25,2),bullDistanceDart(30)]);
  assert.deepEqual(deriveShooter(game).tieBreak?.bullOff?.contenders,[0,1]);
  game=bullRound(game,[bullDistanceDart(25),bullDistanceDart(20)]);
  const state=deriveShooter(game);assert.deepEqual(state.winners,[1]);
  assert.deepEqual(state.tieBreak?.lastBullOffResult?.places,[1,0,2]);
  assert.equal(state.tieBreak?.lastBullOffResult?.rounds.length,2);
  assert.equal(startShooterBullOffGame(game,state),game);
});

test('Rozhoz nelze spustit u nedohrané hry nebo jediného vítěze; Zpět na začátku vrací remízu',()=>{
  const live=createShooter(DEFAULT_SHOOTER_SETTINGS,players,765);assert.equal(startShooterBullOffGame(live,deriveShooter(live)),live);
  const solo=finalGame([players[0]]);assert.equal(startShooterBullOffGame(solo,deriveShooter(solo)),solo);
  const final=finalGame();assert.deepEqual(undoShooter(startShooterBullOffGame(final,deriveShooter(final))),final);
});

test('Fyzický rozhoz převezme jen nové šipky, BULL čeká na vytažení a běžný hod může zůstat v terči',async()=>{
  init();mock.timers.enable({apis:['setTimeout']});
  let game=startShooterBullOffGame(finalGame(),deriveShooter(finalGame()));
  controller=new ShooterBullOffController(()=>game.tieBreak,tieBreak=>{game={...game,tieBreak};},()=>false);
  controller.feed(frame([makeDart(20,1)]),true);controller.begin();
  assert.equal(controller.board.phase,'blocked');controller.feed(frame(),true);
  controller.feed(frame([makeDart(25,2)]),true);await settle();assert.equal(deriveState(game.tieBreak!).current,0);
  controller.next();assert.equal(deriveState(game.tieBreak!).current,0);
  controller.feed(frame(),true);await settle();assert.equal(deriveState(game.tieBreak!).current,1);
  const measured={...makeDart(20,1),coords:{x:40/170,y:0}};
  controller.feed(frame([measured]),true);await settle();assert.equal(deriveState(game.tieBreak!).current,2);
  controller.feed(frame([measured]),true);assert.equal(deriveState(game.tieBreak!).visit.length,0);
  controller.feed(frame([measured,makeDart(25,1)]),true);controller.feed(frame([measured]),true);await settle();
  assert.equal(controller.resultOpen,true);assert.deepEqual(deriveShooter(game).winners,[0]);
});

test('Chybějící vzdálenost čeká na stejnou opravu jako X01; konec zruší čekající předání',async()=>{
  init();mock.timers.enable({apis:['setTimeout']});let game=startShooterBullOffGame(finalGame(),deriveShooter(finalGame()));
  controller=new ShooterBullOffController(()=>game.tieBreak,tieBreak=>{game={...game,tieBreak};},()=>false);controller.begin();
  controller.feed(frame([makeDart(20,1)]),true);controller.feed(frame(),true);await settle();
  assert.equal(deriveState(game.tieBreak!).current,0);
  assert.equal(controller.correct(0,1,'MIMO'),true);controller.next();await settle();
  assert.equal(deriveState(game.tieBreak!).current,1);
  controller.miss();controller.stop();await settle();assert.equal(deriveState(game.tieBreak!).current,1);
});

test('Shooter store: rozhoz nemá ruletu ani limit, zrušení vrací remízu a neaktivuje X01 hru',async()=>{
  init();store.setShooterBoardConnected(false);store.startShooter({...DEFAULT_SHOOTER_SETTINGS,rounds:5,roulette:false},players,765);
  for(let i=0;i<15;i++)store.nextShooterPlayer();assert.equal(store.getShooterSnapshot().state?.finished,true);
  assert.equal(store.startShooterBullOff(),true);assert.ok(store.getShooterSnapshot().state?.tieBreak?.bullOff);
  assert.equal(store.getShooterSnapshot().clock.phase,'off');assert.equal(store.getShooterSnapshot().clock.remainingMs,0);
  const {hasGame}=await import('../src/game/gameStore.ts');assert.equal(hasGame(),false);
  store.cancelShooterBullOff();assert.deepEqual(store.getShooterSnapshot().state?.winners,[0,1,2]);
});

test('TV přenese arénu i výsledky rozhozu, starý Shooter bez rozhozu zůstává platný',()=>{
  const original=finalGame();let game=startShooterBullOffGame(original,deriveShooter(original));
  const message=(display:unknown)=>({v:1,seq:1,type:'state',snapshot:{venue:'Test',autodartsEnabled:true,boardVisible:true,game:display}});
  assert.ok(readCastMessage(message(shooterDisplay(deriveShooter(original),{phase:'finished',remainingMs:0}))));
  const arena=shooterDisplay(deriveShooter(game),{phase:'off',remainingMs:0});assert.ok(readCastMessage(message(arena)));
  assert.equal(readCastMessage(message({...arena,bull:{...arena.bull,state:{...arena.bull!.state,current:99}}})),undefined);
  game=bullRound(game,[makeDart(25,1),makeDart(25,2),bullDistanceDart(40)]);
  assert.ok(readCastMessage(message(shooterDisplay(deriveShooter(game),{phase:'finished',remainingMs:0},true))));
});

test('Výsledek rozhozu nabízí stejnou kontrolu / opravu pořadí a zásahů jako X01',async()=>{
  init();mock.timers.enable({apis:['setTimeout']});const final=finalGame(players.slice(0,2));let game=startShooterBullOffGame(final,deriveShooter(final));
  controller=new ShooterBullOffController(()=>game.tieBreak,tieBreak=>{game={...game,tieBreak};},()=>false);controller.begin();
  for(const dart of [makeDart(25,2),makeDart(25,1)]){controller.feed(frame([dart]),true);controller.feed(frame(),true);await settle();}
  assert.equal(controller.resultOpen,true);assert.deepEqual(deriveShooter(game).winners,[0]);
  controller.review({places:[1,0],corrections:[{player:1,choice:'BULL'},{player:0,choice:'25'}]});
  assert.equal(controller.resultOpen,false);assert.deepEqual(deriveShooter(game).winners,[1]);
  assert.deepEqual(deriveShooter(JSON.parse(JSON.stringify(game))).winners,[1]);
});

test('Bot hází na střed stejným rozptylem jako X01, po zastavení už žádný hod nepřibude',async()=>{
  init();mock.timers.enable({apis:['setTimeout']});const roster=players.slice(0,2).map(p=>({...p,bot:'hard' as const}));
  const final=finalGame(roster);let game=startShooterBullOffGame(final,deriveShooter(final));
  controller=new ShooterBullOffController(()=>game.tieBreak,tieBreak=>{game={...game,tieBreak};},()=>false);controller.begin();await turn();
  await advance(901);assert.equal(deriveState(game.tieBreak!).visit.length,1);assert.ok(deriveState(game.tieBreak!).visit[0].distance!==undefined);
  controller.stop();const stopped=JSON.stringify(game);await advance(20000);assert.equal(JSON.stringify(game),stopped);
});
