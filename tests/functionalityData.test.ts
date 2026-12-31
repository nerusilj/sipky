import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {decodeProfileBackup,planProfileRestore,profileBackup} from '../src/players/profileBackup.ts';
import {exportPreferences,preparePreferencesRestore,isSoundEnabled} from '../src/settings.ts';
import {statisticsPeople} from '../src/statistics/people.ts';
import {decodeArchiveImport,parseArchivedMatch} from '../src/statistics/archiveModel.ts';
import type {ArchiveReplay,ArchivedMatch} from '../src/statistics/archiveModel.ts';
import {MatchTracker} from '../src/statistics/archiveTracker.ts';
import {mergeStatisticsReview,newStatisticsReview,excludedFromStatistics} from '../src/statistics/archiveReview.ts';
import {x01Statistics} from '../src/statistics/x01Statistics.ts';
import {modeStatistics,modeRules} from '../src/statistics/modeStatistics.ts';
import {createCricket,commitCricketVisit,setCricketVisit} from '../src/game/cricket.ts';
import {createShooter,deriveShooter,addShooterDart,commitShooterVisit,shooterMiss} from '../src/game/shooter.ts';
import {createKiller,commitKillerVisit,setKillerVisit,DEFAULT_KILLER_SETTINGS} from '../src/game/killer.ts';
import {makeDart} from '../src/game/x01.ts';
import {savePreview,savePreviewReview,listPreview} from '../src/statistics/archiveStorage.ts';

const p={id:'a',name:'Anna',color:'#86b9d6',createdAt:'2026-12-01T00:00:00.000Z'},q={...p,id:'b',name:'Petr'};
const T=(n:number)=>makeDart(n,3),D=(n:number)=>makeDart(n,2),S=(n:number)=>makeDart(n,1);
function archive(replay:ArchiveReplay):ArchivedMatch{
  let row:ArchivedMatch;
  const tracker=new MatchTracker(replay.mode,{save:m=>{row=m;}},crypto.randomUUID(),'test');
  tracker.begin(replay.game);tracker.end();return row!;
}
const fixture=()=>decodeArchiveImport(readFileSync(new URL('./fixtures/statistics-archive.json',import.meta.url),'utf8'));

test('záloha profilů přenáší ID, celé preference a odmítne ztrátový / cizí import',()=>{
  const backup=profileBackup([p]);assert.deepEqual(decodeProfileBackup(JSON.stringify(backup)),backup);
  for(const changed of [{...backup,format:'sipky-archive'},{...backup,players:[p,p]},{...backup,players:[{...p,name:'x'.repeat(30)}]},{...backup,preferences:{...backup.preferences,'sipky.soundEnabled':'ano'}}])assert.throws(()=>decodeProfileBackup(JSON.stringify(changed)));
});
test('obnova profilů aktualizuje stejná ID, zachová ostatní a neslučuje stejné jméno',()=>{
  const plan=planProfileRestore([p,q],[{...p,name:'Anna N.'}]);assert.equal(plan.players.length,2);assert.equal(plan.changed,1);assert.equal(plan.removed,0);
  assert.throws(()=>planProfileRestore([p],[{...p,id:'different'}]),/neslučuje/);
  const replace=planProfileRestore([p,q],[p],true);assert.equal(replace.removed,1);assert.deepEqual(replace.players,[p]);
});
test('preference se zveřejní až po potvrzení, zápis lze vrátit a chyba úložiště nemění živé volby',()=>{
  const map=new Map<string,string>(),before=exportPreferences();let failKey:string|undefined;
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(key:string)=>map.get(key)??null,setItem:(key:string,value:string)=>{if(key===failKey)throw Error('Disk');map.set(key,value);},removeItem:(key:string)=>map.delete(key)}});
  const target={...before,'sipky.soundEnabled':String(!isSoundEnabled())};
  const staged=preparePreferencesRestore(target);assert.deepEqual(exportPreferences(),before);staged.rollback();assert.equal(map.size,0);
  const again=preparePreferencesRestore(target);again.publish();assert.equal(exportPreferences()['sipky.soundEnabled'],target['sipky.soundEnabled']);
  const restore=preparePreferencesRestore(before);restore.publish();
  failKey='sipky.tvSoundEnabled';assert.throws(()=>preparePreferencesRestore(target));assert.deepEqual(exportPreferences(),before);
  delete (globalThis as any).localStorage;
});
test('shodná jména v historii mají stabilní rozlišitelné popisky i se shodným prefixem ID',()=>{
  const m=fixture()[0];m.replay.game.players=[{...p,id:'same-prefix-a'},{...p,id:'same-prefix-b'}];
  const people=statisticsPeople([m],[]);assert.equal(new Set(people.map(p=>p.label)).size,2);assert.deepEqual(statisticsPeople([m],[]),people);
});
test('vyřazení a vrácení mění agregace, zachová replay a přežije export / import i starý import',()=>{
  const m=fixture()[0],before=JSON.stringify(m.replay),id=m.replay.game.players[0].id;
  const initial=x01Statistics([m],{playerId:id});assert.ok(initial.matches.length);
  m.statisticsReview=newStatisticsReview(undefined,true,'Zkouška');assert.equal(x01Statistics([m],{playerId:id}).matches.length,0);
  assert.equal(x01Statistics([m],{playerId:id,includeExcluded:true}).matches.length,1);
  const imported=decodeArchiveImport(JSON.stringify({format:'sipky-archive',version:1,matches:[m]}))[0];assert.ok(excludedFromStatistics(imported));
  const returned=newStatisticsReview(imported.statisticsReview,false,'Ověřený zápas');
  m.statisticsReview=mergeStatisticsReview(returned,imported.statisticsReview);assert.equal(m.statisticsReview?.events.length,2);assert.equal(excludedFromStatistics(m),false);assert.equal(JSON.stringify(m.replay),before);
  const bad={...m,statisticsReview:{events:[{...returned.events[0],reason:''}]}};assert.throws(()=>parseArchivedMatch(bad));
});
test('pozdější revize živého zápasu nepřepíše jeho označení v browserovém archivu',async()=>{
  const m=fixture()[0];m.id=crypto.randomUUID();await savePreview(m);
  await savePreviewReview(m.id,newStatisticsReview(undefined,true,'Zkušební hra'));
  await savePreview({...m,revision:m.revision+1});
  const row=(await listPreview()).find(row=>row.id===m.id)!;assert.ok(excludedFromStatistics(row));assert.equal(row.revision,m.revision+1);
});
test('Cricket: dlouhodobý MPR je vážený jen dokončenými legy; sólo není soutěžní výhra',()=>{
  let game=createCricket({legsToWin:1},[p]);
  for(const darts of [[T(20),T(19),T(18)],[T(17),T(16),T(15)],[D(25),S(25)]])game=commitCricketVisit(setCricketVisit(game,darts));
  const m=archive({mode:'cricket',game}),s=modeStatistics([m],'cricket',{playerId:p.id});
  assert.equal(s.legs,1);assert.equal(s.legsWon,1);assert.equal(s.rate,21/8*3);assert.equal(s.wins,0);assert.equal(s.solo,1);
  const unfinished=archive({mode:'cricket',game:createCricket({legsToWin:1},[p])});assert.equal(modeStatistics([unfinished],'cricket',{playerId:p.id}).rate,null);
});
test('Shooter: zásahy / pokusy zahrnují timeout a přeskočení, nikoli nedokončenou hru',()=>{
  let game=createShooter({variant:'classic',finish:'rounds',rounds:5,seconds:0,roulette:false},[p],42);
  for(let turn=0;turn<5;turn++){
    game=addShooterDart(game,S(deriveShooter(game).target!));
    game=addShooterDart(game,shooterMiss('timeout'));game=addShooterDart(game,shooterMiss('skipped'));game=commitShooterVisit(game);
  }
  const m=archive({mode:'shooter',game}),s=modeStatistics([m],'shooter',{playerId:p.id});
  assert.equal(s.hits,5);assert.equal(s.attempts,15);assert.ok(Math.abs(s.rate!-100/3)<1e-10);assert.equal(s.wins,0);
  const unfinished=archive({mode:'shooter',game:addShooterDart(createShooter(game.settings,[p],42),S(1))});
  assert.equal(modeStatistics([unfinished],'shooter',{playerId:p.id}).attempts,0);
  m.statisticsReview=newStatisticsReview(undefined,true,'Test');assert.equal(modeStatistics([m],'shooter',{playerId:p.id}).attempts,0);
});
test('Killer: obnova a poškození z dokončeného legu, výběr čísla není výkonová šipka',()=>{
  let game=createKiller({...DEFAULT_KILLER_SETTINGS,assignment:'throw',restoreLives:true},[p,q],31);
  for(const darts of [[D(1)],[D(2)],[D(1)],[D(2),D(1),D(1)],[D(1),D(1),D(1)],[D(1),D(1),D(1)]])game=commitKillerVisit(setKillerVisit(game,darts));
  const m=archive({mode:'killer',game}),own=modeStatistics([m],'killer',{playerId:p.id}),other=modeStatistics([m],'killer',{playerId:q.id});
  assert.equal(own.restored,2);assert.equal(own.darts,4);assert.equal(other.points,5);assert.equal(other.wins,1);assert.equal(other.eliminated,1);
});
test('varianty pravidel a období se filtrují; vývoj používá stejné podklady jako souhrn',()=>{
  const a=archive({mode:'cricket',game:createCricket({legsToWin:1,scoring:'standard'},[p,q])}),b=archive({mode:'cricket',game:createCricket({legsToWin:1,scoring:'cutThroat'},[p,q])});
  const s=modeStatistics([a,b],'cricket',{playerId:p.id});assert.ok(s.mixedRules);assert.equal(s.trends.reduce((n,r)=>n+r.games,0),s.games);
  assert.equal(modeStatistics([a,b],'cricket',{playerId:p.id,rules:modeRules(a).key}).games,1);
  assert.equal(modeStatistics([a,b],'cricket',{playerId:p.id,from:'2099-01-01T00:00:00.000Z'}).games,0);
});
test('Shooter: neaktivní nastavení a čistě vizuální volby nerozdělují totožná pravidla',()=>{
  const game=createShooter({variant:'classic',finish:'race',rounds:5,seconds:0,roulette:false},[p],42);
  const a=archive({mode:'shooter',game}),b=archive({mode:'shooter',game:{...game,settings:{...game.settings,rounds:15,timeFromFirstDart:true,rotateBoard:true,roulette:true,randomTimeVersion:3}}});
  assert.equal(modeRules(a).key,modeRules(b).key);
  const changed=archive({mode:'shooter',game:{...game,settings:{...game.settings,seconds:3}}});assert.notEqual(modeRules(a).key,modeRules(changed).key);
});

test('Shooter: statistiky rozlišují násobky, staré záznamy řadí podle původního bodování',()=>{
  for(const variant of ['classic','dart'] as const){
    const game=createShooter({variant,finish:'rounds',rounds:5,seconds:0},[p],42);
    const old=archive({mode:'shooter',game});
    const weighted=archive({mode:'shooter',game:{...game,settings:{...game.settings,multipliers:true}}});
    const single=archive({mode:'shooter',game:{...game,settings:{...game.settings,multipliers:false}}});
    assert.notEqual(modeRules(weighted).key,modeRules(single).key);
    assert.equal(modeRules(old).key,modeRules(variant==='classic'?weighted:single).key);
    assert.match(modeRules(weighted).label,/s násobky/);
    assert.match(modeRules(single).label,/zásah za 1 bod/);
    assert.equal(modeStatistics([weighted,single],'shooter',{playerId:p.id,rules:modeRules(weighted).key}).games,1);
  }
});
