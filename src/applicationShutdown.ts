import { archiveQueue, prepareArchiveClose } from './statistics/archiveStore.ts';
import { flushPlayerWrites, hasPendingPlayerWrites } from './players/players.ts';
import { recorder } from './recording.ts';

export const hasPendingApplicationWrites = () => hasPendingPlayerWrites() || archiveQueue.size > 0 || recorder.get().pending > 0;
export interface ShutdownServices {
  prepare(): () => void;
  save(): Promise<void>;
  pending(): boolean;
  log(event: string): void;
}
const services: ShutdownServices = {
  prepare: prepareArchiveClose,
  async save() { await flushPlayerWrites(); await archiveQueue.flush(); await recorder.drain(); },
  pending: hasPendingApplicationWrites,
  log: event => recorder.meta(event),
};

// Neodstraňujeme aktivní hru před destrukcí okna. Při chybě se zruší pouze
// připravené označení konce v archivu; skóre, vstupy i běžící operace zůstávají.
export async function saveAndClose(destroy: () => Promise<void>, storage = services, timeoutMs = 10_000): Promise<void> {
  const rollback = storage.prepare();
  storage.log('app-close');
  let expired = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => { expired = true; reject(new Error('Ukládání trvá déle než 10 sekund. Zkuste zavření znovu.')); }, timeoutMs);
  });
  try {
    await Promise.race([(async () => {
      do { await storage.save(); if (expired) return; } while (storage.pending());
    })(), timeout]);
    await destroy();
  } catch (error) {
    rollback(); storage.log('app-close-cancelled');
    throw new Error(`Aplikace zůstala otevřená. ${error instanceof Error ? error.message : String(error)}`);
  } finally { clearTimeout(timer); }
}
