import test from 'node:test';
import assert from 'node:assert/strict';
import { addDart, commitVisit, createGame, correctVisit, deriveState, makeDart, startFinishBullOff, undo } from '../src/game/x01.ts';
import type { X01Game } from '../src/game/x01.ts';
import { createCricket } from '../src/game/cricket.ts';
import { createKiller } from '../src/game/killer.ts';
import { addShooterDart, commitShooterVisit, createShooter, shooterMiss } from '../src/game/shooter.ts';
import { decodeArchiveImport, parseArchivedMatch, projectMatch } from '../src/statistics/archiveModel.ts';
import type { ArchivedMatch } from '../src/statistics/archiveModel.ts';
import { ArchiveWriteQueue, MatchTracker } from '../src/statistics/archiveTracker.ts';
import { filterX01Matches, x01AdditionalHistory, x01Statistics } from '../src/statistics/x01Statistics.ts';
import { csvCell, x01LegsCsv } from '../src/statistics/export.ts';
import { readFileSync } from 'node:fs';

const players = [{ id: 'a', name: 'Jarda', color: '#ff0000' }, { id: 'b', name: 'Petr', color: '#00ff00' }];
const S = (n: number) => makeDart(n, 1), D = (n: number) => makeDart(n, 2), T = (n: number) => makeDart(n, 3), MISS = makeDart(0, 0);
const play = (game: X01Game, ...visits: ReturnType<typeof S>[][]) => visits.reduce((g, darts) => commitVisit(darts.reduce(addDart, g)), game);
const start = (startScore: 101 | 301 | 501 = 501, legsToWin = 1) => createGame({ startScore, doubleOut: true, legsToWin }, players);
function archive(game: X01Game, date = '2026-12-20T12:00:00.000Z'): ArchivedMatch {
  const rows: ArchivedMatch[] = [];
  const tracker = new MatchTracker('x01', { save: row => rows.push(row) }, crypto.randomUUID(), 'test', () => new Date(date));
  tracker.begin(game); return rows.at(-1)!;
}
const perfect = () => play(start(), [T(20), T(20), T(20)], [S(20), S(20), S(20)], [T(20), T(20), T(20)], [S(20), S(20), S(20)], [T(20), T(19), D(12)]);

test('X01: ručně ověřený devítišipkový 501 leg, soupeř nezavřel a není nejhorším zavřeným legem', () => {
  const m = archive(perfect()), own = x01Statistics([m], { playerId: 'a' }), opponent = x01Statistics([m], { playerId: 'b' });
  assert.equal(own.average,167); assert.equal(own.first9,167); assert.equal(own.ppd,501/9); assert.equal(own.bestLeg?.darts,9);
  assert.equal(own.worstLeg?.darts,9); assert.equal(own.matchWins,1); assert.equal(own.legsWon,1); assert.equal(own.highestCheckout,141);
  assert.equal(own.highestVisit,180); assert.equal(own.highScores.find(v => v.threshold===180)?.count,2); assert.equal(own.highScores.find(v => v.threshold===100)?.count,3);
  assert.equal(own.checkoutOpportunities,1); assert.equal(own.checkoutPercent,100); assert.equal(own.checkouts100,1);
  assert.equal(opponent.average,60); assert.equal(opponent.bestLeg,undefined); assert.equal(opponent.worstLeg,undefined); assert.equal(opponent.matchLosses,1);
  assert.equal(opponent.checkoutPercent,null); assert.equal(own.bands.reduce((n,r)=>n+r.count,0),3);
});

test('dlouhodobý průměr je vážený přes šipky, nikoli průměr zápasových průměrů', () => {
  const other = archive(play(start(101),[S(1),T(20),D(20)]));
  const s = x01Statistics([archive(perfect()),other],{playerId:'a'});
  assert.equal(s.average,150.5); assert.notEqual(s.average,(167+101)/2); assert.equal(s.countedDarts,12); assert.equal(s.points,602); assert.equal(s.mixedRules,true);
  assert.equal(x01Statistics([other],{playerId:'a',startScore:501}).legs.length,0);
});

test('BUST první šipkou má 0 uznaných bodů a 3 započtené šipky, hody se nevymýšlejí', () => {
  const game = play(start(101),[T(20),S(1)],[MISS],[T(20)],[MISS],[D(20)]);
  const s = x01Statistics([archive(game)],{playerId:'a'});
  assert.equal(s.countedDarts,7); assert.equal(s.recordedDarts,4); assert.equal(s.busts,1); assert.equal(s.zeroVisits,1);
  assert.equal(s.average,101/7*3); assert.equal(s.checkoutOpportunities,2); assert.equal(s.checkoutPercent,50); assert.equal(s.bestLeg?.darts,7);
  assert.equal(s.highScores.find(r=>r.threshold===60)?.count,1);
});

test('předané prázdné kolo patří do jmenovatele, závěrečné zavření jednou šipkou zůstane jednou', () => {
  const game = play(start(101),[],[],[T(20),S(1)],[],[D(20)]);
  const s = x01Statistics([archive(game)],{playerId:'a'});
  assert.equal(s.countedDarts,7); assert.equal(s.recordedDarts,3); assert.equal(s.checkoutDarts[0].count,1); assert.equal(s.bestLeg?.darts,7);
});

test('zavření na druhém místě není výhra legu; výhru neurčuje poslední zavírající', () => {
  const game = play(createGame({startScore:101,doubleOut:true,legsToWin:1,minFinishers:2},[...players,{id:'c',name:'Třetí',color:'#ffffff'}]),[S(1),T(20),D(20)],[S(1),T(20),D(20)]);
  const a = x01Statistics([archive(game)],{playerId:'a'}), b = x01Statistics([archive(game)],{playerId:'b'});
  assert.equal(a.legsWon,1); assert.equal(b.legsWon,0); assert.equal(b.checkouts,1); assert.equal(b.bestLeg?.darts,3); assert.equal(b.matchWins,0);
});

test('nekonečné legy mají historii výsledků; rozhoz vytvoří výhru bez falešného checkoutu', () => {
  let game = play(start(101,0),[S(1),T(20),D(20)]);
  game = play(startFinishBullOff(game),[MISS],[{...makeDart(25,2),distance:0.01}]);
  const state = deriveState(game), m = archive(game), s = x01Statistics([m],{playerId:'a'});
  assert.deepEqual(state.legResults.map(l=>[l.leg,l.winner,l.byBullOff]),[[1,0,false],[2,0,true]]);
  assert.equal(s.legs.length,2); assert.equal(s.legsWon,2); assert.equal(s.checkouts,1); assert.equal(s.matchCount,0); assert.equal(s.bestLeg?.leg,1);
  const bull=x01AdditionalHistory(game);assert.equal(bull.filter(r=>r.text.startsWith('Rozhoz,')).length,2);assert.ok(bull.every(r=>r.leg===2));
});

test('vlastní zavření před následným rozhozem zůstává platným zavřením', () => {
  let game = play(createGame({startScore:101,doubleOut:true,legsToWin:1,minFinishers:2},players),[S(1),T(20),D(20)]);
  // Se dvěma hráči už nelze otevřít rozhoz: ověříme tři, kde po vlastním zavření zůstávají dva.
  game = play(createGame({startScore:101,doubleOut:true,legsToWin:1,minFinishers:2},[...players,{id:'c',name:'Třetí',color:'#ffffff'}]),[S(1),T(20),D(20)]);
  game = play(startFinishBullOff(game),[{...makeDart(25,2),distance:0.01}],[MISS]);
  const s = x01Statistics([archive(game)],{playerId:'a'}); assert.equal(s.bestLeg?.darts,3); assert.equal(s.checkouts,1); assert.equal(s.legsWon,1);
});

test('oprava odebere vítěze i rekord, další oprava může změnit vítěze bez dalšího zápasu', () => {
  const rows: ArchivedMatch[] = [], tracker = new MatchTracker('x01',{save:m=>rows.push(m)},crypto.randomUUID(),'test');
  let game = play(start(101),[S(1),T(20),D(20)]); tracker.begin(game);
  const id = rows.at(-1)!.id; assert.equal(rows.at(-1)!.status,'completed');
  game = correctVisit(game,[S(1),T(20),S(20)],true); tracker.capture(game);
  assert.equal(rows.at(-1)!.id,id); assert.equal(rows.at(-1)!.status,'active'); assert.equal(rows.at(-1)!.endedAt,null);
  assert.equal(x01Statistics([rows.at(-1)!],{playerId:'a'}).bestLeg,undefined);
  game = play(game,[S(1),T(20),D(20)]); tracker.capture(game);
  assert.deepEqual(rows.at(-1)!.projection.winners,[1]); assert.equal(x01Statistics([rows.at(-1)!],{playerId:'a'}).matchWins,0);
});

test('opravená 180 zmizí a undo nepřidává novou návštěvu', () => {
  let game = perfect();
  game = undo(game); // Zpět do závěrečného kola, celý leg zatím není ukončený.
  assert.equal(x01Statistics([archive(game)],{playerId:'a'}).highScores.find(r=>r.threshold===180)?.count,0);
  game = perfect(); game = {...game,visits:game.visits.map((v,i)=>i===0?[T(20),T(20),S(20)]:v)};
  const row=archive(game); assert.equal(row.status,'active'); assert.equal(row.projection.visits.filter(v=>v.points===180).length,1);
});

test('samostatný trénink nevytváří soutěžní výhry; filtry botů, soupeře, období a pravidel', () => {
  const solo = archive(play(createGame({startScore:101,doubleOut:true,legsToWin:1},[players[0]]),[S(1),T(20),D(20)]));
  const botGame = {...perfect(),players:[players[0],{...players[1],bot:'beginner' as const}]};
  const rows = [solo,archive(botGame,'2026-12-19T12:00:00.000Z')];
  const s=x01Statistics(rows,{playerId:'a',kind:'solo'}); assert.equal(s.soloGames,1); assert.equal(s.matchWins,0); assert.equal(s.legsWon,1);
  assert.equal(filterX01Matches(rows,{playerId:'a',bots:'exclude'}).length,1);
  assert.equal(filterX01Matches(rows,{playerId:'a',bots:'only',opponentId:'b'}).length,1);
  assert.equal(filterX01Matches(rows,{playerId:'a',from:'2026-12-20T00:00:00.000Z'}).length,1);
  assert.equal(filterX01Matches(rows,{playerId:'a',maxRounds:10}).length,0);
});

test('poslední N legů a předchozí okno mají stabilní pořadí a nepřekrývají se', () => {
  const rows = [archive(perfect(),'2026-12-18T12:00:00.000Z'),archive(perfect(),'2026-12-19T12:00:00.000Z'),archive(perfect(),'2026-12-20T12:00:00.000Z')];
  const current = x01Statistics(rows,{playerId:'a',lastLegs:2}),previous = x01Statistics(rows,{playerId:'a',lastLegs:2},2);
  assert.equal(current.legs.length,2); assert.equal(previous.legs.length,1); assert.equal(current.legs[0].match.startedAt,'2026-12-20T12:00:00.000Z');
  assert.ok(current.legs.every(a=>previous.legs.every(b=>a.match.id!==b.match.id)));
});

test('neukončená hra uchová uzavřené legy, aktivita zahrnuje i nový rozehraný leg', () => {
  const rows: ArchivedMatch[]=[],tracker=new MatchTracker('x01',{save:m=>rows.push(m)},crypto.randomUUID(),'test');
  const game=addDart(play(start(101,0),[S(1),T(20),D(20)]),S(20)); tracker.begin(game);tracker.end();
  const s=x01Statistics([rows.at(-1)!],{playerId:'a'}); assert.equal(rows.at(-1)!.status,'aborted');assert.equal(s.legs.length,1);assert.equal(s.matchCount,0);
  assert.equal(rows.at(-1)!.replay.game.current.length,1);
});

test('metadata hodu přežijí potvrzení návštěvy a oprava zachová identitu, čas prvního přijetí a původ', () => {
  const rows:ArchivedMatch[]=[],base=new Date('2026-12-20T12:00:00.000Z');let clock=base.getTime();
  const tracker=new MatchTracker('x01',{save:m=>rows.push(m)},crypto.randomUUID(),'test',()=>new Date(clock));
  let game=start();tracker.begin(game);clock+=1000;game=addDart(game,S(20));tracker.capture(game,'board');
  const first=rows.at(-1)!.inputMetadata!['0:0'];clock+=1000;game=commitVisit(game);tracker.capture(game);
  assert.deepEqual(rows.at(-1)!.inputMetadata!['0:0'],first);
  clock+=1000;game=correctVisit(game,[S(1)],true);tracker.capture(game,'manual');const next=rows.at(-1)!.inputMetadata!['0:0'];
  assert.equal(next.id,first.id);assert.equal(next.firstAt,first.firstAt);assert.notEqual(next.changedAt,first.changedAt);assert.equal(next.origin,'manual');
});

test('všechny čtyři hry archivují replay a náhodné seedy; Shooter oddělí timeout a skip', () => {
  const cricket=createCricket({legsToWin:1,variant:'hidden',scoring:'cutThroat'},players),killer=createKiller({variant:'classic',lives:3,assignment:'random',legsToWin:1},players,123);
  assert.equal(projectMatch({mode:'cricket',game:cricket}).visits.length,0);assert.equal(projectMatch({mode:'killer',game:killer}).visits.length,0);
  let shooter=createShooter({variant:'classic',finish:'rounds',rounds:5,seconds:3},players,456);
  shooter=commitShooterVisit(addShooterDart(shooter,shooterMiss('timeout')));
  const projection=projectMatch({mode:'shooter',game:shooter}),v=projection.visits[0];
  assert.equal(v.darts.length,3);assert.equal((v.darts[0] as {timeout?:boolean}).timeout,true);assert.equal((v.darts[1] as {skipped?:boolean}).skipped,true);
  const rows:ArchivedMatch[]=[],tracker=new MatchTracker('shooter',{save:m=>rows.push(m)},crypto.randomUUID(),'test');tracker.begin(shooter);tracker.capture(shooter);assert.equal(rows.length,1);
  assert.equal((rows[0].replay.game as typeof shooter).seed,456);
});

test('odveta má nové UUID; ukončení prázdné hry i opakované end jsou idempotentní', () => {
  const rows:ArchivedMatch[]=[],tracker=new MatchTracker('x01',{save:m=>rows.push(m)},crypto.randomUUID(),'test');
  tracker.begin(start());const first=rows.at(-1)!.id;tracker.begin(start());assert.equal(rows.find(m=>m.id===first&&m.status==='aborted')?.status,'aborted');
  assert.notEqual(rows.at(-1)!.id,first);tracker.end();const count=rows.length;tracker.end();assert.equal(rows.length,count);
});

test('chyba zápisu zachová poslední neuložené revize, retry je neztratí ani při souběhu', async () => {
  let fail=true;const written:ArchivedMatch[]=[];
  const q=new ArchiveWriteQueue(async row=>{await Promise.resolve();if(fail)throw Error('disk full');written.push(row);});
  const a=archive(perfect());q.save(a);await assert.rejects(q.flush());assert.equal(q.size,1);assert.match(q.error!,/disk full/);
  const b={...a,revision:a.revision+1};q.save(b);assert.equal(q.size,1);fail=false;await Promise.all([q.flush(),q.flush()]);
  assert.equal(q.size,0);assert.equal(q.error,undefined);assert.equal(written.at(-1)!.revision,b.revision);
});

test('při probíhajícím zápisu novější revize a další zápas zůstanou ve frontě', async () => {
  let release!:()=>void;const writes:ArchivedMatch[]=[];
  const q=new ArchiveWriteQueue(async m=>{writes.push(m);if(writes.length===1)await new Promise<void>(r=>{release=r;});});
  const a=archive(perfect()),b=archive(perfect());q.save(a);q.save({...a,revision:a.revision+1});q.save(b);release();await q.flush();
  assert.equal(q.size,0);assert.deepEqual(writes.map(m=>m.id),[a.id,a.id,b.id]);assert.equal(writes[1].revision,a.revision+1);
});

test('export / import ověří replay, odmítne neznámou verzi a nesoulad projekcí', () => {
  const row=archive(perfect()),json=JSON.stringify({format:'sipky-archive',version:1,matches:[row]});
  assert.equal(decodeArchiveImport(json)[0].id,row.id);assert.throws(()=>parseArchivedMatch({...row,formatVersion:2}));
  const bad=structuredClone(row);bad.projection.visits[0].points=0;
  assert.throws(()=>decodeArchiveImport(JSON.stringify({format:'sipky-archive',version:1,matches:[bad]})),/neodpovídají/);
  assert.throws(()=>decodeArchiveImport('{}'));assert.throws(()=>parseArchivedMatch({...row,replay:{mode:'toString',game:row.replay.game}}));
});

test('Single Out nemá předstírané Double Out procento a přejmenování nerozděluje historii', () => {
  const game=play(createGame({startScore:101,doubleOut:false,legsToWin:1},[{...players[0],name:'Nové jméno'},players[1]]),[T(20),S(20),S(20)],[MISS],[S(1)]);
  const s=x01Statistics([archive(game)],{playerId:'a',doubleOut:false});assert.equal(s.matchCount,1);assert.equal(s.checkoutPercent,null);assert.equal(s.checkouts,1);assert.equal(s.bestLeg?.darts,4);
});

test('sdílená fixture frontendu a Rustu má čtyři platné dokončené replay záznamy', () => {
  const rows=decodeArchiveImport(readFileSync(new URL('./fixtures/statistics-archive.json',import.meta.url),'utf8'));
  assert.deepEqual(rows.map(m=>m.replay.mode),['x01','cricket','shooter','killer']);assert.ok(rows.every(m=>m.status==='completed'));
  assert.equal(x01Statistics(rows,{playerId:'a'}).average,167);
});
test('CSV export používá aktuálně vybrané legy, česká čísla a chrání jména před vzorci', () => {
  const csv=x01LegsCsv(x01Statistics([archive(perfect())],{playerId:'a'}));
  assert.ok(csv.startsWith('\uFEFF'));assert.match(csv,/167,00/);assert.match(csv, /501/);assert.equal(csvCell('=2+2'),'"\'=2+2"');assert.equal(csvCell('A"B'),'"A""B"');
});
