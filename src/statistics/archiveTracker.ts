import { projectMatch } from './archiveModel.ts';
import type { ArchivedMatch, ArchiveGames, ArchiveMode, ArchiveReplay } from './archiveModel.ts';

export interface ArchiveSink { save(match: ArchivedMatch): void }
export class MatchTracker<M extends ArchiveMode> {
  private match?: ArchivedMatch;
  private fingerprint = '';
  private dartFingerprints = new Map<string, string>();
  private mode: M;
  private sink: ArchiveSink;
  private sessionId: string;
  private appVersion: string;
  private now: () => Date;
  private uuid: () => string;
  constructor(mode: M, sink: ArchiveSink, sessionId: string, appVersion: string,
    now = () => new Date(), uuid: () => string = () => crypto.randomUUID()) {
    this.mode = mode; this.sink = sink; this.sessionId = sessionId; this.appVersion = appVersion; this.now = now; this.uuid = uuid;
  }
  begin(game: ArchiveGames[M]): void {
    this.end();
    const date = this.now();
    const replay = { mode: this.mode, game } as ArchiveReplay;
    this.match = { formatVersion: 1, calculationVersion: 1, id: this.uuid(), sessionId: this.sessionId, revision: 1,
      appVersion: this.appVersion, startedAt: date.toISOString(), updatedAt: date.toISOString(), endedAt: null,
      timezoneOffset: date.getTimezoneOffset(), status: 'active', replay, projection: projectMatch(replay) };
    this.fingerprint = '';
    this.dartFingerprints.clear();
    this.capture(game);
  }
  capture(game?: ArchiveGames[M], origin: 'board' | 'manual' | 'bot' | 'unknown' = 'unknown'): void {
    if (!game) { this.end(); return; }
    if (!this.match) return;
    // Stav hodin, zvuků, připojení a TV není změna výsledku.
    const fingerprint = JSON.stringify(game);
    if (fingerprint === this.fingerprint) return;
    this.fingerprint = fingerprint;
    const replay = JSON.parse(JSON.stringify({ mode: this.mode, game })) as ArchiveReplay;
    const projection = projectMatch(replay), at = this.now().toISOString();
    const metadata: NonNullable<ArchivedMatch['inputMetadata']> = {};
    const nextFingerprints = new Map<string, string>();
    const observe = (input: { visits: unknown[]; current: unknown[] }, prefix = '') => {
      [...input.visits, input.current].forEach((entry, index) => {
        if (!Array.isArray(entry)) return;
        entry.forEach((dart, position) => {
          const key = `${prefix}${index}:${position}`, fingerprint = JSON.stringify(dart), old = this.match!.inputMetadata?.[key];
          metadata[key] = old && this.dartFingerprints.get(key) === fingerprint ? old
            : { id: old?.id ?? this.uuid(), firstAt: old?.firstAt ?? at, changedAt: at, origin: origin === 'unknown' ? old?.origin ?? origin : origin };
          nextFingerprints.set(key, fingerprint);
        });
      });
    };
    observe(game);
    if ('tieBreak' in game && game.tieBreak) observe(game.tieBreak, 'tie:');
    this.dartFingerprints = nextFingerprints;
    const status = projection.completed ? 'completed' : 'active';
    this.match = { ...this.match, revision: this.match.revision + 1, updatedAt: at,
      endedAt: status === 'completed' ? this.match.status === 'completed' ? this.match.endedAt : at : null, status, replay, projection, inputMetadata: metadata };
    this.sink.save(this.match);
  }
  end(): void {
    if (!this.match) return;
    if (this.match.status !== 'completed') {
      const at = this.now().toISOString();
      this.match = { ...this.match, status: 'aborted', endedAt: at, updatedAt: at, revision: this.match.revision + 1 };
      this.sink.save(this.match);
    }
    this.match = undefined; this.fingerprint = '';
  }
}

// Neuložené poslední revize zůstávají ve frontě i při chybě; starší nesmí přepsat novější.
export class ArchiveWriteQueue implements ArchiveSink {
  private pending = new Map<string, ArchivedMatch>();
  private running?: Promise<void>;
  error?: string;
  private write: (match: ArchivedMatch) => Promise<void>;
  private changed: () => void;
  constructor(write: (match: ArchivedMatch) => Promise<void>, changed: () => void = () => {}) { this.write = write; this.changed = changed; }
  get size() { return this.pending.size; }
  save(match: ArchivedMatch): void {
    this.pending.set(match.id, match);
    this.changed();
    if (!this.error) void this.flush().catch(() => {});
  }
  async flush(): Promise<void> {
    if (this.running) { await this.running; if (!this.pending.size) return; }
    if (!this.pending.size) return;
    this.error = undefined;
    const run = async () => {
      while (this.pending.size) {
        const [id, match] = this.pending.entries().next().value!;
        await this.write(match);
        if (this.pending.get(id) === match) this.pending.delete(id);
        this.changed();
      }
    };
    this.running = run().catch(error => { this.error = String(error); throw error; }).finally(() => { this.running = undefined; this.changed(); });
    await this.running;
  }
}
