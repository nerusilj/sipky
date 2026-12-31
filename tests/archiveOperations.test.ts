import test from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as turn} from 'node:timers/promises';
import {readFileSync} from 'node:fs';
import {decodeArchiveImport} from '../src/statistics/archiveModel.ts';
import {ArchiveWriteQueue} from '../src/statistics/archiveTracker.ts';

let release:()=>void=()=>{},started=false,fail=false;
(globalThis as any).isTauri=true;
(globalThis as any).window={__TAURI_INTERNALS__:{invoke:async(command:string)=>{
  if(!['archive_review','archive_import','archive_backup'].includes(command))throw Error(command);
  started=true;if(fail)throw Error('Disk je plný');
  await new Promise<void>(resolve=>{release=resolve;});
  return command==='archive_import'?1:command==='archive_backup'?'isolated.sqlite3':undefined;
}}};
const store=await import('../src/statistics/archiveStore.ts');
const json=readFileSync(new URL('./fixtures/statistics-archive.json',import.meta.url),'utf8'),match=decodeArchiveImport(json)[0];
test('zavírání / čtení archivu počká také na označení, import a dokončení zálohy',async()=>{
  for(const action of [()=>store.reviewArchivedMatch(match,true,'Zkouška'),()=>store.importArchive(json),()=>store.backupArchive()]){
    started=false;const operation=action();await turn();assert.ok(started);
    let closed=false;const closing=store.archiveQueue.flush().then(()=>{closed=true;});
    try {await turn();assert.equal(closed,false);assert.ok(store.archiveQueue.size>0);}
    finally {release();await operation;await closing;}
    assert.equal(closed,true);assert.equal(store.archiveQueue.size,0);
  }
});
test('odmítnutá ruční operace oznámí chybu a nezanechá trvalý čekající zápis',async()=>{
  fail=true;await assert.rejects(store.reviewArchivedMatch(match,true,'Zkouška'),/Disk je plný/);fail=false;
  await store.archiveQueue.flush();assert.equal(store.archiveQueue.size,0);
});
test('odmítnutá ruční operace nezablokuje hody přijaté během čekání',async()=>{
  const saved:string[]=[],queue=new ArchiveWriteQueue(async m=>{saved.push(m.id);});
  let reject!:(e:Error)=>void;
  const operation=queue.runOperation(()=>new Promise<void>((_resolve,fail)=>{reject=fail;}));await turn();
  queue.save(match);reject(Error('Odmítnutá změna'));
  await assert.rejects(operation,/Odmítnutá/);await turn();
  assert.deepEqual(saved,[match.id]);assert.equal(queue.size,0);
});
