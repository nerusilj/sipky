import { invoke, isTauri } from '@tauri-apps/api/core';
import { useSyncExternalStore } from 'react';
import { decodeArchiveImport, parseArchivedMatch } from './archiveModel.ts';
import type { ArchivedMatch, ArchiveMode } from './archiveModel.ts';
import { ArchiveWriteQueue, MatchTracker } from './archiveTracker.ts';
import { listPreview, savePreview } from './archiveStorage.ts';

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
export function useArchiveStatus() {
  return useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener); }; }, () => status);
}
export async function readArchive(mode?: ArchiveMode): Promise<ArchivedMatch[]> {
  // Nezakrývat chybu zápisu vrácením zdánlivě kompletního staršího souhrnu.
  await archiveQueue.flush();
  if (!isTauri()) return (await listPreview()).filter(m => !mode || m.replay.mode === mode).map(parseArchivedMatch).sort((a, b) => b.startedAt.localeCompare(a.startedAt) || b.id.localeCompare(a.id));
  const matches: ArchivedMatch[] = [];
  let cursor: string | null = null;
  for (;;) {
    const page: unknown[] = await invoke<unknown[]>('archive_list', { mode: mode ?? null, cursor });
    const parsed: ArchivedMatch[] = page.map(parseArchivedMatch);
    matches.push(...parsed);
    if (page.length < 50) return matches;
    const next: string = parsed.at(-1)!.id;
    if (next === cursor) throw new Error('Archiv nepostoupil na další stránku.');
    cursor = next;
  }
}
export async function backupArchive(): Promise<string> {
  await archiveQueue.flush();
  return invoke<string>('archive_backup');
}
export async function importArchive(json: string): Promise<number> {
  decodeArchiveImport(json);
  await archiveQueue.flush();
  if (!isTauri()) throw new Error('Obnova historie je dostupná ve Windows aplikaci.');
  return invoke<number>('archive_import', { json });
}
export function saveDownload(filename: string, value: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([value], { type }));
  const link = document.createElement('a'); link.href = url; link.download = filename; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
