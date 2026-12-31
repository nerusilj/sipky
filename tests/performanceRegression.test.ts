import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {statisticsPeople} from '../src/statistics/people.ts';
import {archiveSummary,archiveStatisticsMatch,decodeArchiveImport,projectMatch} from '../src/statistics/archiveModel.ts';
import type {ArchivedMatch,ArchiveReplay} from '../src/statistics/archiveModel.ts';
import {x01Statistics,x01HistoryMatches} from '../src/statistics/x01Statistics.ts';
import {modeStatistics} from '../src/statistics/modeStatistics.ts';
import {MatchTracker} from '../src/statistics/archiveTracker.ts';
import {createGame,makeDart,addDart,commitVisit,undo,deriveState,correctVisit} from '../src/game/x01.ts';
import {createCricket,addCricketDart,commitCricketVisit,undoCricket,deriveCricket} from '../src/game/cricket.ts';
import {createShooter,addShooterDart,commitShooterVisit,undoShooter,deriveShooter,DEFAULT_SHOOTER_SETTINGS} from '../src/game/shooter.ts';
import {createKiller,addKillerDart,commitKillerVisit,undoKiller,deriveKiller,DEFAULT_KILLER_SETTINGS} from '../src/game/killer.ts';
import {shooterScore} from '../src/game/shooterPresentation.ts';
import {ShooterReceiverPresentation} from '../src/cast/shooterReceiverPresentation.ts';
import {shooterDisplay} from '../src/cast/protocol.ts';

const fixtures=()=>decodeArchiveImport(readFileSync(new URL('./fixtures/statistics-archive.json',import.meta.url),'utf8'));
const players=[{id:'a',name:'Anna',color:'#ffffff'},{id:'b',name:'Petr',color:'#86b9d6'}];
test('české skupiny osob přesně zachovají původní popisky, pořadí a živé přejmenování',()=>{
  const names=['Pavel','pavel','Pável','Áda','Ada','áda','Chalupa','Hana','Čeněk','Cenek','Zita','Žita'];
  const profiles=names.map((name,index)=>({...players[0],id:`same-prefix-${index}`,name,createdAt:'2026-12-01'}));
  const match=fixtures()[0];match.replay.game.players=profiles.slice(0,8);
  const newer=structuredClone(match);newer.id='new';newer.updatedAt='2026-12-23T00:00:00.000Z';newer.replay.game.players[0].name='Nové jméno';
  const live=profiles.slice(1);
  const list=[newer.replay.game.players[0],...live].sort((a,b)=>a.name.localeCompare(b.name,'cs')||a.id.localeCompare(b.id));
  const expected=list.map(p=>{const group=list.filter(q=>q.name.localeCompare(p.name,'cs',{sensitivity:'base'})===0);return {...p,label:group.length>1?`${p.name} · ${live.some(q=>q.id===p.id)?'profil':'archiv'} ${group.findIndex(q=>q.id===p.id)+1} · ${p.id}`:p.name};});
  assert.deepEqual(statisticsPeople([newer,match],live),expected);
});
test('levná historie zachová poslední legy, dokončené i vyřazené hry bez agregace návštěv',()=>{
  const base=fixtures().find(m=>m.replay.mode==='x01')!;
  const matches=Array.from({length:25},(_,i)=>({...base,id:`m${i}`,startedAt:new Date(Date.UTC(2026,0,i+1)).toISOString(),
    projection:{...base.projection,legs:Array.from({length:i%4},(_,j)=>({...base.projection.legs[0],leg:j+1}))},
    ...(i%3===0?{statisticsReview:{events:[{id:crypto.randomUUID(),at:'2026-12-22T00:00:00.000Z',excluded:true,reason:'test'}]}}:{})}));
  for(const lastLegs of [undefined,1,10,50,100])for(const from of [undefined,'2026-01-10T00:00:00.000Z']){
    const f={playerId:base.replay.game.players[0].id,lastLegs,from};
    assert.deepEqual(x01HistoryMatches(matches.map(archiveSummary),f).map(m=>m.id),x01Statistics(matches,{...f,includeExcluded:true}).matches.map(m=>m.id));
  }
});
const values=(stats:unknown)=>JSON.parse(JSON.stringify(stats,(key,value)=>key==='match'?value.id:key==='matches'&&Array.isArray(value)?value.map((m:ArchivedMatch)=>m.id):value));
test('odlehčené podklady všech čtyř her dávají shodné výsledky jako úplný archiv',()=>{
  const rows=fixtures(),light=rows.map(archiveStatisticsMatch);
  for(const mode of ['x01','cricket','shooter','killer'] as const){
    const playerId=rows.find(m=>m.replay.mode===mode)!.replay.game.players[0].id;
    assert.deepEqual(values(mode==='x01'?x01Statistics(light,{playerId}):modeStatistics(light,mode,{playerId})),values(mode==='x01'?x01Statistics(rows,{playerId}):modeStatistics(rows,mode,{playerId})));
  }
  assert.equal('visits' in archiveSummary(rows[0]).replay.game,false);
  assert.equal('visits' in archiveSummary(rows[0]).projection,false);
  assert.equal('inputMetadata' in light[0],false);
});
for(const mode of ['x01','cricket','shooter','killer'] as const)test(`archiv ${mode}: sdílené snímky přežijí potvrzení, Zpět a nové hody`,()=>{
  // Stejná cesta jako store, včetně předání již spočteného stavu.
  const api=mode==='x01'?{create:()=>createGame({startScore:501,doubleOut:true,legsToWin:0},players),add:addDart,commit:commitVisit,undo,derive:deriveState}
    :mode==='cricket'?{create:()=>createCricket({legsToWin:0},players),add:addCricketDart,commit:commitCricketVisit,undo:undoCricket,derive:deriveCricket}
    :mode==='shooter'?{create:()=>createShooter(DEFAULT_SHOOTER_SETTINGS,players,42),add:addShooterDart,commit:commitShooterVisit,undo:undoShooter,derive:deriveShooter}
    :{create:()=>createKiller({...DEFAULT_KILLER_SETTINGS,legsToWin:0},players,42),add:addKillerDart,commit:commitKillerVisit,undo:undoKiller,derive:deriveKiller};
  const rows:ArchivedMatch[]=[],snapshots:string[]=[];let game:any=api.create();
  const tracker=new MatchTracker(mode,{save:m=>{rows.push(m);snapshots.push(JSON.stringify(m));}},crypto.randomUUID(),'test');tracker.begin(game);
  const capture=()=>{tracker.capture(game,'manual',{[mode]:(api.derive as any)(game)});assert.deepEqual(rows.at(-1)!.projection,projectMatch({mode,game} as ArchiveReplay));};
  for(let turn=0;turn<8;turn++){
    for(let i=0;i<3;i++){game=(api.add as any)(game,makeDart(0,0));capture();}
    game=(api.commit as any)(game);capture();
  }
  const stable=rows.at(-1)!.inputMetadata!['0:0'];
  for(let i=0;i<5;i++){game=(api.undo as any)(game);capture();}
  game=(api.add as any)(game,makeDart(20,1));capture();
  assert.deepEqual(rows.at(-1)!.inputMetadata!['0:0'],stable);
  assert.deepEqual(rows.map(m=>JSON.stringify(m)),snapshots);
  const count=rows.length;tracker.capture(game);tracker.capture(structuredClone(game));assert.equal(rows.length,count);tracker.end();
});
test('oprava staré návštěvy přepočítá následky, zachová ID vstupu a oddělí starý replay',()=>{
  let game=createGame({startScore:501,doubleOut:true,legsToWin:0},players);const rows:ArchivedMatch[]=[];
  const tracker=new MatchTracker('x01',{save:m=>rows.push(m)},crypto.randomUUID(),'test');tracker.begin(game);
  game=commitVisit(addDart(game,makeDart(20,1)));tracker.capture(game,'board');
  const before=JSON.stringify(rows.at(-1)),id=rows.at(-1)!.inputMetadata!['0:0'].id;
  game=correctVisit(game,[makeDart(1,1)],true);tracker.capture(game,'manual',{x01:deriveState(game)});
  assert.equal(rows.at(-1)!.inputMetadata!['0:0'].id,id);assert.equal(rows.at(-1)!.inputMetadata!['0:0'].origin,'manual');
  assert.equal(JSON.stringify(rows.at(-2)),before);assert.equal(rows.at(-1)!.projection.visits[0].points,1);
});
test('Shooter hodiny zachovají skóre PC i dekódované TV, obsahové změny se vždy projeví',()=>{
  const game=createShooter(DEFAULT_SHOOTER_SETTINGS,players,42),state=deriveShooter(game),score=shooterScore(state);
  const view=new ShooterReceiverPresentation();let previous:any;
  for(let i=0;i<30;i++){
    assert.equal(shooterScore(state),score);
    const next=view.receive(JSON.parse(JSON.stringify(shooterDisplay(state,{phase:'running',remainingMs:3000-i*100}))),i*100);
    if(previous)assert.equal(next.score,previous.score);previous=next;
  }
  // Porovnání TV zahrnuje celý obsah: avatar, barvu, pravidla, cíle i opravy.
  for(const key of Object.keys(score)){
    const next=structuredClone(previous);const value=next.score[key];
    next.score[key]=Array.isArray(value)?[...value,'changed']:value&&typeof value==='object'?{...value,changed:true}:typeof value==='number'?value+1:!value;
    const received=view.receive(next,4000);assert.notEqual(received.score,previous.score,key);previous=received;
  }
  assert.notEqual(shooterScore(deriveShooter(addShooterDart(game,makeDart(20,1)))),score);
});
