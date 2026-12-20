import type { ArchivedMatch } from './archiveModel.ts';

// Oddělený archiv náhledů. Nativní aplikace tuto cestu nikdy nepoužívá.
let opening: Promise<IDBDatabase> | undefined;
function previewDb(): Promise<IDBDatabase> {
  if (!opening) opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('sipky.statistics.preview.v1', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('matches', { keyPath: 'id' });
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
    memory.set(match.id, match); return; // Jen Node testy bez DOM.
  }
  const db = await previewDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('matches', 'readwrite');
    const store = tx.objectStore('matches'), get = store.get(match.id);
    get.onsuccess = () => { if (!get.result || get.result.revision < match.revision) store.put(match); };
    tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error ?? new Error('Zápis náhledu byl zrušen.'));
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
