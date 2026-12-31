import { invoke, isTauri } from '@tauri-apps/api/core';
import { useSyncExternalStore } from 'react';
import { decodeArchiveImport, parseArchivedMatch, parseArchiveSummary, parseArchiveStatisticsMatch, archiveStatisticsMatch } from './archiveModel.ts';
import type { ArchivedMatch, ArchiveMode, ArchiveSummary, ArchiveStatisticsMatch } from './archiveModel.ts';
import { ArchiveWriteQueue, MatchTracker } from './archiveTracker.ts';
import { listPreview, savePreview,savePreviewReview, previewCatalogPage, previewMatch } from './archiveStorage.ts';
import {newStatisticsReview} from './archiveReview.ts';

declare const __APP_VERSION__: string;
export const archiveSessionId = crypto.randomUUID();
const version = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'development';
const listeners = new Set<() => void>();
let status: { error?: string; pending: number; generation: number } = { pending: 0, generation: 0 };
function notify() {
  status = { error: archiveQueue.error, pending: archiveQueue.size, generation: status.generation + 1 };
  listeners.forEach(listener => listener());
}
export const archiveQueue = new ArchiveWriteQueue(match => isTauri()
  ? invoke<void>('archive_save', { json: JSON.stringify(match) }) : savePreview(match), notify);
export const matchArchives = {
  x01: new MatchTracker('x01', archiveQueue, archiveSessionId, version),
  cricket: new MatchTracker('cricket', archiveQueue, archiveSessionId, version),
  shooter: new MatchTracker('shooter', archiveQueue, archiveSessionId, version),
  killer: new MatchTracker('killer', archiveQueue, archiveSessionId, version),
};
export function prepareArchiveClose(): () => void {
  const restore = Object.values(matchArchives).map(tracker => tracker.prepareClose());
  return () => restore.forEach(rollback => rollback());
}
export function useArchiveStatus() {
  return useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener); }; }, () => status);
}
export async function readArchive(mode?: ArchiveMode, signal?:AbortSignal): Promise<ArchivedMatch[]> {
  // Nezakrývat chybu zápisu vrácením zdánlivě kompletního staršího souhrnu.
  await archiveQueue.flush();
  signal?.throwIfAborted();
  if (!isTauri()) return (await listPreview()).filter(m => !mode || m.replay.mode === mode).map(parseArchivedMatch).sort((a, b) => b.startedAt.localeCompare(a.startedAt) || b.id.localeCompare(a.id));
  const matches: ArchivedMatch[] = [];
  let cursor: string | null = null;
  for (;;) {
    signal?.throwIfAborted();
    const page: unknown[] = await invoke<unknown[]>('archive_list', { mode: mode ?? null, cursor });
    signal?.throwIfAborted();
    const parsed: ArchivedMatch[] = page.map(parseArchivedMatch);
    matches.push(...parsed);
    if (page.length < 50) return matches;
    const next: string = parsed.at(-1)!.id;
    if (next === cursor) throw new Error('Archiv nepostoupil na další stránku.');
    cursor = next;
  }
}
export interface ArchiveQuery { mode?:ArchiveMode; playerIds?:string[]; from?:string; until?:string }
export async function readArchiveCatalog(signal?:AbortSignal):Promise<ArchiveSummary[]> {
  await archiveQueue.flush();signal?.throwIfAborted();
  const rows:ArchiveSummary[]=[];
  for(;;) {
    signal?.throwIfAborted();
    const page=(isTauri()?await invoke<unknown[]>('archive_query',{query:{view:'catalog',cursor:rows.at(-1)?.id??null}})
      :await previewCatalogPage(rows.at(-1),signal)).map(parseArchiveSummary);
    signal?.throwIfAborted();
    if(page.length&&page.at(-1)!.id===rows.at(-1)?.id)throw Error('Katalog archivu nepostoupil.');
    rows.push(...page);if(page.length<50)return rows;
  }
}
export async function readArchiveStatistics(query:ArchiveQuery,signal?:AbortSignal):Promise<ArchiveStatisticsMatch[]> {
  await archiveQueue.flush();signal?.throwIfAborted();
  const rows:ArchiveStatisticsMatch[]=[];
  if(!isTauri()) {
    const catalog=await readArchiveCatalog(signal);
    for(const m of catalog) {
      signal?.throwIfAborted();
      if(query.mode&&m.replay.mode!==query.mode||query.from&&m.startedAt<query.from||query.until&&m.startedAt>=query.until
        ||query.playerIds?.length&&!m.replay.game.players.some(p=>query.playerIds!.includes(p.id)))continue;
      rows.push(archiveStatisticsMatch(parseArchivedMatch(await previewMatch(m.id,signal))));
    }
    return rows;
  }
  for(;;) {
    signal?.throwIfAborted();
    const page=await invoke<ArchiveStatisticsMatch[]>('archive_query',{query:{...query,view:'statistics',cursor:rows.at(-1)?.id??null}});
    signal?.throwIfAborted();
    page.forEach(parseArchiveStatisticsMatch);
    if(page.length&&page.at(-1)!.id===rows.at(-1)?.id)throw Error('Statistika archivu nepostoupila.');
    rows.push(...page);if(page.length<50)return rows;
  }
}
export async function readArchivedMatch(id:string,signal?:AbortSignal):Promise<ArchivedMatch> {
  await archiveQueue.flush();signal?.throwIfAborted();
  const rows=isTauri()?await invoke<unknown[]>('archive_query',{query:{view:'detail',id}}):[await previewMatch(id,signal)];
  signal?.throwIfAborted();if(rows.length!==1)throw Error('Zápas nebyl nalezen.');return parseArchivedMatch(rows[0]);
}
export async function backupArchive(): Promise<string> {
  await archiveQueue.flush();
  return archiveQueue.runOperation(()=>invoke<string>('archive_backup'));
}
export async function reviewArchivedMatch(match:ArchivedMatch,excluded:boolean,reason:string):Promise<void>{
  await archiveQueue.flush();
  const review=newStatisticsReview(match.statisticsReview,excluded,reason);
  await archiveQueue.runOperation(()=>isTauri()?invoke('archive_review',{id:match.id,review}):savePreviewReview(match.id,review));
}
export async function importArchive(json: string): Promise<number> {
  decodeArchiveImport(json);
  await archiveQueue.flush();
  if (!isTauri()) throw new Error('Obnova historie je dostupná ve Windows aplikaci.');
  return archiveQueue.runOperation(()=>invoke<number>('archive_import', { json }));
}
export function saveDownload(filename: string, value: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([value], { type }));
  const link = document.createElement('a'); link.href = url; link.download = filename; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
