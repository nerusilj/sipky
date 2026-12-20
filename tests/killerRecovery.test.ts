import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_KILLER_SETTINGS, KILLER_VARIANTS, addKillerDart, commitKillerVisit, createKiller, deriveKiller, killerBotTarget, killerTotals, setKillerVisit, undoKiller, validKillerSettings } from '../src/game/killer.ts';
import type { KillerGame, KillerSettings } from '../src/game/killer.ts';
import { killerRulesDescription, parseKillerSetup } from '../src/game/killerPresentation.ts';
import { makeDart } from '../src/game/x01.ts';
import type { Dart } from '../src/game/x01.ts';
import { killerDisplay, readCastMessage } from '../src/cast/protocol.ts';
import { projectMatch } from '../src/statistics/archiveModel.ts';
import { BoardGameInput } from '../src/game/boardInput.ts';

const players = Array.from({ length: 4 }, (_, i) => ({ id: 'recovery-'+i, name: 'Hráč '+(i+1), color: '#ffffff' }));
const S = (n: number) => makeDart(n, 1), D = (n: number) => makeDart(n, 2), T = (n: number) => makeDart(n, 3);
const play = (game: KillerGame, darts: Dart[] = []) => commitKillerVisit(setKillerVisit(game, darts));
function assigned(settings: Partial<KillerSettings> = {}, count = 2) {
  let game = createKiller({ ...DEFAULT_KILLER_SETTINGS, restoreLives: true, assignment: 'throw', ...settings }, players.slice(0, count), 31);
  for (let i=0;i<count;i++) game=play(game,[D(i+1)]);
  return game;
}
function injured(settings: Partial<KillerSettings> = {}, activate = true) {
  let game=assigned(settings);
  game=play(game,activate?[D(1)]:[]);
  return play(game,[D(2),D(1),D(1)]);
}
const message = (game: unknown) => ({ v: 1, type: 'state', seq: 1, snapshot: { venue: '', boardVisible: true, autodartsEnabled: false, game } });

for (const variant of KILLER_VARIANTS) for (const lives of [3,5,7] as const) {
  test(`Killer obnova ${variant}/${lives}: každý zásah +1, strop na počáteční hodnotě, aktivace zůstává`,()=>{
    const game=injured({variant,lives}), before=deriveKiller(game);
    assert.equal(before.lives[0],lives-2); assert.equal(before.killers[0],true);
    const restored=deriveKiller(setKillerVisit(game,[D(1),D(1),D(1)]));
    assert.equal(restored.lives[0],lives); assert.equal(restored.visitResult.restored,2);
    assert.equal(restored.killers[0],true); assert.deepEqual(restored.visitResult.damage,[0,0]);
    assert.equal(killerTotals(restored,0).restored,2);
    assert.ok(readCastMessage(message(killerDisplay(restored))));
    assert.deepEqual(deriveKiller(JSON.parse(JSON.stringify(setKillerVisit(game,[D(1),D(1),D(1)])))).lives,restored.lives);
  });
}

test('Killer obnova: ve Snadném S/D/T po jednom, v Klasickém a Double pouze D; bouncer/minutí/střed nic',()=>{
  for(const variant of KILLER_VARIANTS){
    const game=injured({variant});
    for(const dart of [S(1),D(1),T(1)]){
      const state=deriveKiller(setKillerVisit(game,[dart]));
      assert.equal(state.lives[0],variant==='easy'||dart.multiplier===2?2:1);
    }
    for(const dart of [{...D(1),bouncer:true},makeDart(0,0),makeDart(25,2),D(20)]){
      assert.equal(deriveKiller(setKillerVisit(game,[dart])).lives[0],1);
    }
  }
});

test('Killer obnova: před aktivací se neobnovuje, první vlastní D pouze aktivuje, další šipky již léčí',()=>{
  const game=injured({},false);
  const activation=deriveKiller(setKillerVisit(game,[D(1)]));
  assert.equal(activation.lives[0],1); assert.equal(activation.visitResult.activated,true); assert.equal(activation.visitResult.restored,undefined);
  const recovered=deriveKiller(setKillerVisit(game,[D(1),D(1),D(1)]));
  assert.equal(recovered.lives[0],3); assert.equal(recovered.visitResult.restored,2);
  const selection=deriveKiller(createKiller({...DEFAULT_KILLER_SETTINGS,assignment:'throw',restoreLives:true},players.slice(0,2)));
  assert.equal(selection.visitResult.restored,undefined);
});

test('Killer obnova: oprava i Zpět přepočítají léčení a útoky bez dvojího přičtení',()=>{
  const game=injured(), live=setKillerVisit(game,[D(1),S(2),D(1)]);
  assert.deepEqual(deriveKiller(live).lives,[3,2]);
  assert.deepEqual(deriveKiller(setKillerVisit(live,[S(1),S(2),D(1)])).lives,[2,2]);
  for(const back of [undoKiller(live),undoKiller(commitKillerVisit(live))]){
    const state=deriveKiller(back); assert.deepEqual(state.lives,[2,2]); assert.equal(state.visitResult.restored,1);
    assert.equal(killerTotals(state,0).restored,1);
  }
  const archive=projectMatch({mode:'killer',game:live});
  assert.equal((archive.visits.at(-1)?.extra as {restored:number}).restored,2);
  assert.equal(archive.visits.at(-1)?.points,1,'léčení není odebraný život');
});

test('Killer obnova: vyřazený hráč se přeskakuje a jeho číslo ho nevzkřísí; nový leg má plný limit',()=>{
  let game=assigned({legsToWin:0},3);
  game=play(game,[D(1),S(2),S(2)]); game=play(game); game=play(game);
  game=play(game,[S(2)]);
  assert.deepEqual(deriveKiller(game).lives,[3,0,3]); assert.equal(deriveKiller(game).current,2);
  game=play(game,[D(3),D(2),D(2)]);
  assert.equal(deriveKiller(game).lives[1],0); assert.equal(deriveKiller(game).current,0);
  game=play(game,[S(3),S(3),S(3)]);
  const next=deriveKiller(game);
  assert.equal(next.leg,2); assert.equal(next.settings.restoreLives,true); assert.deepEqual(next.lives,[3,3,3]);
  assert.deepEqual(next.killers,[false,false,false]);
});

test('Killer obnova: starší hry bez nové volby se chovají jako Vypnuto, nastavení se bezpečně ukládá',()=>{
  const legacy=injured({restoreLives:undefined}); delete legacy.settings.restoreLives;
  assert.ok(validKillerSettings(legacy.settings)); assert.equal(deriveKiller(setKillerVisit(legacy,[D(1),D(1),D(1)])).lives[0],1);
  for(const value of [false,undefined,null,'true',1])assert.equal(parseKillerSetup(JSON.stringify({restoreLives:value})).restoreLives,false);
  assert.equal(parseKillerSetup(JSON.stringify({restoreLives:true})).restoreLives,true);
  for(const value of [null,'true',1,{},[]])assert.equal(validKillerSettings({...DEFAULT_KILLER_SETTINGS,restoreLives:value}),false);
  assert.match(killerRulesDescription({...DEFAULT_KILLER_SETTINGS,restoreLives:true}),/nejvýše do počátečního počtu 3/);
  assert.match(killerRulesDescription({...DEFAULT_KILLER_SETTINGS,variant:'easy',restoreLives:true}),/libovolný zásah vlastního čísla/);
});

test('Killer TV: obnova je validovaná a starší snímky bez volby / statistik obnovy zůstávají platné',()=>{
  const display=killerDisplay(deriveKiller(setKillerVisit(injured(),[D(1),S(2),D(1)])));
  assert.ok(readCastMessage(message(display)));
  for(const value of [-1,4,0.5,'1',NaN]){
    const bad=structuredClone(display); (bad.result as unknown as {restored:unknown}).restored=value;
    assert.equal(readCastMessage(message(bad)),undefined);
  }
  const mismatch=structuredClone(display); mismatch.score.settings={...mismatch.score.settings,restoreLives:false};
  assert.equal(readCastMessage(message(mismatch)),undefined);
  const disabled=structuredClone(display); disabled.settings.restoreLives=false; disabled.score.settings.restoreLives=false;
  assert.equal(readCastMessage(message(disabled)),undefined);
  const legacy=killerDisplay(deriveKiller(assigned({restoreLives:undefined})));
  delete legacy.settings.restoreLives; delete legacy.score.settings.restoreLives;
  for(const p of legacy.score.players)delete (p as Partial<typeof p>).restored;
  delete legacy.result.restored;
  assert.ok(readCastMessage(message(legacy)));
});

test('Killer Autodarts: opakovaný snapshot nezdvojuje obnovu, oprava zůstává do vytažení',()=>{
  const frame=(darts:Dart[]=[],event='throwDetected')=>({type:'state',data:{connected:true,running:true,event,throws:darts.map(d=>({segmentNumber:d.number,multiplier:d.multiplier,segmentName:d.name}))}});
  const board=new BoardGameInput<KillerGame>({commit:commitKillerVisit,setVisit:setKillerVisit,status:deriveKiller}); board.begin();
  let game=board.handle(frame([D(1)]),injured()).game!;
  assert.equal(deriveKiller(game).lives[0],2);
  game=board.handle(frame([D(1)]),game).game!; assert.equal(deriveKiller(game).lives[0],2);
  board.overrideDart(0,S(1)); game=setKillerVisit(game,[S(1)]);
  game=board.handle(frame([D(1)]),game).game!; assert.equal(deriveKiller(game).lives[0],1);
  game=board.handle(frame([],'takeoutFinished'),game).game!; assert.equal(deriveKiller(game).current,1); assert.equal(deriveKiller(game).lives[0],1);
});

test('Killer boti: při jediném životě obnoví jeden život a potom útočí; všechny varianty lze dohrát',()=>{
  for(const variant of KILLER_VARIANTS){
    let game=injured({variant}); let state=deriveKiller(game);
    const heal=killerBotTarget(state); assert.equal(heal.number,1); assert.equal(heal.multiplier,variant==='easy'?1:2);
    state=deriveKiller(addKillerDart(game,heal)); assert.equal(killerBotTarget(state).number,2);
    game=createKiller({...DEFAULT_KILLER_SETTINGS,variant,restoreLives:true},players,95);
    for(let i=0;i<600&&deriveKiller(game).winner===undefined;i++){
      game=addKillerDart(game,killerBotTarget(deriveKiller(game)));
      if(deriveKiller(game).visitResult.closed)game=commitKillerVisit(game);
    }
    assert.notEqual(deriveKiller(game).winner,undefined,variant);
  }
});
