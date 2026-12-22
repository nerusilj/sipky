import { archiveSummary } from './archiveModel.ts';
import type { ArchivedMatch, ArchiveSummary } from './archiveModel.ts';
import {mergeStatisticsReview} from './archiveReview.ts';
import type {StatisticsReview} from './archiveReview.ts';

// Oddělený archiv náhledů. Nativní aplikace tuto cestu nikdy nepoužívá.
let opening: Promise<IDBDatabase> | undefined;
function previewDb(): Promise<IDBDatabase> {
  if (!opening) opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('sipky.statistics.preview.v1', 2);
    request.onupgradeneeded = () => {
      const db=request.result, tx=request.transaction!;
      if(!db.objectStoreNames.contains('matches'))db.createObjectStore('matches',{keyPath:'id'});
      const catalog=db.createObjectStore('catalog',{keyPath:'id'});
      catalog.createIndex('date',['startedAt','id']);
      const cursor=tx.objectStore('matches').openCursor();
      cursor.onsuccess=()=>{const row=cursor.result;if(row){catalog.put(archiveSummary(row.value));row.continue();}};
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Úložiště náhledu blokuje jiná karta.'));
  }).catch(error => { opening = undefined; throw error; });
  return opening!;
}
const memory = new Map<string, ArchivedMatch>();
export async function savePreview(match: ArchivedMatch): Promise<void> {
  if (typeof indexedDB === 'undefined') {
    if (typeof document !== 'undefined') throw new Error('Úložiště náhledu není dostupné.');
    const old=memory.get(match.id);
    if(!old||old.revision<match.revision)memory.set(match.id,{...match,statisticsReview:mergeStatisticsReview(old?.statisticsReview,match.statisticsReview)});
    return; // Jen Node testy bez DOM.
  }
  const db = await previewDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['matches','catalog'], 'readwrite');
    const store = tx.objectStore('matches'), get = store.get(match.id);
    get.onsuccess = () => { try {if (!get.result || get.result.revision < match.revision) {const saved={...match,statisticsReview:mergeStatisticsReview(get.result?.statisticsReview,match.statisticsReview)};store.put(saved);tx.objectStore('catalog').put(archiveSummary(saved));}}catch{tx.abort();} };
    tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error ?? new Error('Zápis náhledu byl zrušen.'));
  });
}
export async function savePreviewReview(id:string,review:StatisticsReview):Promise<void>{
  if(typeof indexedDB==='undefined'){
    if(typeof document!=='undefined')throw Error('Úložiště náhledu není dostupné.');
    const old=memory.get(id);if(!old)throw Error('Zápas nebyl nalezen.');
    memory.set(id,{...old,statisticsReview:mergeStatisticsReview(old.statisticsReview,review)});return;
  }
  const db=await previewDb();
  await new Promise<void>((resolve,reject)=>{
    const tx=db.transaction(['matches','catalog'],'readwrite'),store=tx.objectStore('matches'),get=store.get(id);
    get.onsuccess=()=>{try{if(!get.result)throw Error('Zápas nebyl nalezen.');const saved={...get.result,statisticsReview:mergeStatisticsReview(get.result.statisticsReview,review)};store.put(saved);tx.objectStore('catalog').put(archiveSummary(saved));}catch{tx.abort();}};
    tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error??Error('Označení zápasu se neuložilo.'));
  });
}
export async function previewCatalogPage(cursor?: ArchiveSummary, signal?: AbortSignal): Promise<ArchiveSummary[]> {
  signal?.throwIfAborted();
  if(typeof indexedDB==='undefined') {
    if(typeof document!=='undefined')throw Error('Úložiště náhledu není dostupné.');
    return [...memory.values()].map(archiveSummary).sort((a,b)=>b.startedAt.localeCompare(a.startedAt)||b.id.localeCompare(a.id))
      .filter(m=>!cursor||m.startedAt<cursor.startedAt||m.startedAt===cursor.startedAt&&m.id<cursor.id).slice(0,50);
  }
  const db=await previewDb();signal?.throwIfAborted();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('catalog'), rows:ArchiveSummary[]=[];
    // Transakce může skončit těsně před doručením oncomplete a cleanupem efektu.
    const abort=()=>{try{tx.abort();}catch{/* Už dokončenou transakci není třeba rušit. */}};signal?.addEventListener('abort',abort,{once:true});
    const request=tx.objectStore('catalog').index('date').openCursor(cursor?IDBKeyRange.upperBound([cursor.startedAt,cursor.id],true):null,'prev');
    request.onsuccess=()=>{const row=request.result;if(row&&rows.length<50){rows.push(row.value);if(rows.length<50)row.continue();}};
    tx.oncomplete=()=>{signal?.removeEventListener('abort',abort);if(signal?.aborted)reject(signal.reason);else resolve(rows);};
    tx.onerror=tx.onabort=()=>{signal?.removeEventListener('abort',abort);reject(signal?.aborted?signal.reason:tx.error??Error('Čtení archivu zrušeno.'));};
  });
}
export async function previewMatch(id:string,signal?:AbortSignal):Promise<ArchivedMatch> {
  signal?.throwIfAborted();
  if(typeof indexedDB==='undefined') {const match=memory.get(id);if(!match)throw Error('Zápas nebyl nalezen.');return match;}
  const db=await previewDb();signal?.throwIfAborted();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('matches'),request=tx.objectStore('matches').get(id);
    request.onsuccess=()=>{if(signal?.aborted)reject(signal.reason);else if(!request.result)reject(Error('Zápas nebyl nalezen.'));else resolve(request.result);};request.onerror=()=>reject(request.error);
  });
}
export async function listPreview(): Promise<ArchivedMatch[]> {
  if (typeof indexedDB === 'undefined') {
    if (typeof document !== 'undefined') throw new Error('Úložiště náhledu není dostupné.');
    return [...memory.values()];
  }
  const db = await previewDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('matches'), request = tx.objectStore('matches').getAll();
    request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
  });
}
