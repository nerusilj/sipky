import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {decodeArchiveImport,archiveSummary,archiveStatisticsMatch} from '../src/statistics/archiveModel.ts';
import {savePreview,savePreviewReview} from '../src/statistics/archiveStorage.ts';
import {newStatisticsReview} from '../src/statistics/archiveReview.ts';
const matches=decodeArchiveImport(readFileSync(new URL('./fixtures/statistics-archive.json',import.meta.url),'utf8'));
const store=await import('../src/statistics/archiveStore.ts');
test('náhled: katalog bez replay, filtr režimu / ID / času a úplný detail s nezávislou revizí',async()=>{
  for(const match of matches)await savePreview(match);
  const catalog=await store.readArchiveCatalog();assert.equal(catalog.length,matches.length);assert.equal('visits' in catalog[0].replay.game,false);
  const first=matches[0],playerId=first.replay.game.players[0].id;
  assert.deepEqual(JSON.parse(JSON.stringify(await store.readArchiveStatistics({mode:first.replay.mode,playerIds:[playerId],from:first.startedAt,until:new Date(Date.parse(first.startedAt)+1).toISOString()}))),
    matches.filter(m=>m.replay.mode===first.replay.mode&&m.startedAt===first.startedAt&&m.replay.game.players.some(p=>p.id===playerId)).map(archiveStatisticsMatch));
  assert.deepEqual(await store.readArchiveStatistics({playerIds:['missing']}),[]);
  const review=newStatisticsReview(undefined,true,'Izolovaná zkouška');await savePreviewReview(first.id,review);
  assert.deepEqual((await store.readArchiveCatalog()).find(m=>m.id===first.id)?.statisticsReview,review);
  assert.deepEqual((await store.readArchiveStatistics({mode:first.replay.mode})).find(m=>m.id===first.id)?.statisticsReview,review);
  assert.deepEqual(await store.readArchivedMatch(first.id),{...first,statisticsReview:review});
  assert.equal((await store.readArchive()).length,matches.length);
  const controller=new AbortController();controller.abort();await assert.rejects(store.readArchiveCatalog(controller.signal),{name:'AbortError'});
});
test('IPC: zrušení po přijetí stránky nedovolí čtení další stránky ani vrácení starých dat',async()=>{
  (globalThis as any).isTauri=true;
  const rows=Array.from({length:50},(_,i)=>({...archiveSummary(matches[0]),id:`page-${i}`}));
  for(const view of ['catalog','statistics','full'] as const){
    const controller=new AbortController();let calls=0;
    (globalThis as any).window={__TAURI_INTERNALS__:{invoke:async()=>{calls++;controller.abort();return view==='full'?Array.from({length:50},(_,i)=>({...matches[0],id:`p-${i}`})):view==='statistics'?rows.map(m=>({...m,projection:{...m.projection,visits:[]}})):rows;}}};
    await assert.rejects(view==='catalog'?store.readArchiveCatalog(controller.signal):view==='statistics'?store.readArchiveStatistics({mode:'x01'},controller.signal):store.readArchive(undefined,controller.signal),{name:'AbortError'});
    assert.equal(calls,1);
  }
});
test('IPC: odlehčené dotazy stránkují do konce a úplný detail používá jediný dotaz',async()=>{
  const calls:any[]=[];(globalThis as any).isTauri=true;
  (globalThis as any).window={__TAURI_INTERNALS__:{invoke:async(command:string,args:any)=>{
    calls.push({command,...args});const q=args.query;
    if(q.view==='detail')return [matches[0]];
    return q.cursor?[]:Array.from({length:50},(_,i)=>q.view==='catalog'?{...archiveSummary(matches[0]),id:`p-${i}`}:{...archiveStatisticsMatch(matches[0]),id:`p-${i}`});
  }}};
  assert.equal((await store.readArchiveCatalog()).length,50);assert.equal(calls[1].query.cursor,'p-49');
  const query={mode:'x01' as const,playerIds:['a','b'],from:'2026-01-01',until:'2027-01-01'};
  assert.equal((await store.readArchiveStatistics(query)).length,50);assert.deepEqual(calls[2].query,{...query,view:'statistics',cursor:null});
  assert.deepEqual(await store.readArchivedMatch(matches[0].id),matches[0]);assert.deepEqual(calls.at(-1),{command:'archive_query',query:{view:'detail',id:matches[0].id}});
  (globalThis as any).isTauri=false;
});
