import { projectMatch } from './archiveModel.ts';
import type { ArchivedMatch, ArchiveGames, ArchiveMode, ArchiveReplay, ArchiveStates } from './archiveModel.ts';

export interface ArchiveSink { save(match: ArchivedMatch): void }
export class MatchTracker<M extends ArchiveMode> {
  private match?: ArchivedMatch;
  private previousGame?: ArchiveGames[M];
  private copies = new WeakMap<object, unknown>();
  private entries = new WeakMap<object, string[]>();
  private inputs = new Map<string, { entry: object; fingerprints: string[]; metadata: NonNullable<ArchivedMatch['inputMetadata']>[string][] }>();
  private closing = false;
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
      timezoneOffset: date.getTimezoneOffset(), status: 'active', replay, projection: { winners: [], completed: false, legs: [], visits: [] } };
    this.previousGame = undefined;
    this.copies = new WeakMap(); this.entries = new WeakMap();
    this.inputs.clear();
    this.capture(game);
  }
  // Herní API vytváří nové objekty při změně; potvrzená historie je neměnná.
  // Kopie sdílejí jen naše vlastní snímky, nikdy živé vstupní objekty.
  private copy<T>(value: T): T {
    if (!value || typeof value !== 'object') return value;
    if (this.copies.has(value)) return this.copies.get(value) as T;
    const copy = JSON.parse(JSON.stringify(value));
    this.copies.set(value, copy); return copy as T;
  }
  private copyGame<T extends ArchiveGames[ArchiveMode]>(game:T):T {
    const copy={...game,settings:this.copy(game.settings),players:this.copy(game.players),
      visits:game.visits.map(entry=>this.copy(entry)),current:this.copy(game.current)};
    if('tieBreak' in game && game.tieBreak) return {...copy,tieBreak:this.copyGame(game.tieBreak)};
    return copy;
  }
  private copyDarts<T>(darts:T[]):T[] {
    if(this.copies.has(darts))return this.copies.get(darts) as T[];
    const copy=darts.map(dart=>this.copy(dart));this.copies.set(darts,copy);return copy;
  }
  private sameGame(a: ArchiveGames[ArchiveMode], b: ArchiveGames[ArchiveMode]): boolean {
    const equal=(left:unknown,right:unknown)=>left===right||JSON.stringify(left)===JSON.stringify(right);
    const {visits:av,current:ac,...ah}=a,{visits:bv,current:bc,...bh}=b;
    return av.length===bv.length && equal(ac,bc) && equal(ah,bh) && av.every((v,i)=>equal(v,bv[i]));
  }
  capture(game?: ArchiveGames[M], origin: 'board' | 'manual' | 'bot' | 'unknown' = 'unknown', states?: Partial<ArchiveStates>): void {
    if (!game) { this.end(); return; }
    if (!this.match) return;
    // Stav hodin, zvuků, připojení a TV není změna výsledku.
    if (game === this.previousGame) return;
    const replay = { mode: this.mode, game: this.copyGame(game) } as ArchiveReplay;
    const unchanged=this.previousGame && this.sameGame(replay.game,this.match.replay.game);
    this.previousGame = game;
    if(unchanged)return;
    // Projekce vzniká nově; při vlastním derive používá už oddělený replay.
    // Předaný UI stav je také neměnný, oddělíme pouze jeho odkazy na vstupní šipky.
    const projection = projectMatch(replay, states), at = this.now().toISOString();
    if (states) projection.visits = projection.visits.map(v => ({...v,darts:this.copyDarts(v.darts),
      ...(v.extra && typeof v.extra==='object' && 'darts' in v.extra && Array.isArray(v.extra.darts) ? {extra:{...v.extra,darts:this.copyDarts(v.extra.darts)}} : {})}));
    const metadata: NonNullable<ArchivedMatch['inputMetadata']> = {};
    const nextInputs: typeof this.inputs = new Map();
    const observe = (input: { visits: unknown[]; current: unknown[] }, prefix = '') => {
      [...input.visits, input.current].forEach((entry, index) => {
        if (!Array.isArray(entry)) return;
        const inputKey=`${prefix}${index}`, previous=this.inputs.get(inputKey);
        if(previous?.entry===entry) {
          previous.metadata.forEach((value,position)=>{metadata[`${inputKey}:${position}`]=value;});
          nextInputs.set(inputKey,previous);return;
        }
        let fingerprints = this.entries.get(entry);
        if (!fingerprints) { fingerprints = entry.map(dart => JSON.stringify(dart)); this.entries.set(entry, fingerprints); }
        const values=entry.map((_dart,position)=>{
          const old=previous?.metadata[position];
          const value=old && previous.fingerprints[position]===fingerprints[position] ? old
            : { id: old?.id ?? this.uuid(), firstAt: old?.firstAt ?? at, changedAt: at, origin: origin === 'unknown' ? old?.origin ?? origin : origin };
          metadata[`${inputKey}:${position}`]=value;return value;
        });
        nextInputs.set(inputKey,{entry,fingerprints,metadata:values});
      });
    };
    observe(game);
    if ('tieBreak' in game && game.tieBreak) observe(game.tieBreak, 'tie:');
    this.inputs = nextInputs;
    const status = projection.completed ? 'completed' : this.closing ? 'aborted' : 'active';
    this.match = { ...this.match, revision: this.match.revision + 1, updatedAt: at,
      endedAt: status === 'active' ? null : this.match.status === status ? this.match.endedAt : at, status, replay, projection, inputMetadata: metadata };
    this.sink.save(this.match);
  }
  end(): void {
    this.closing = false;
    if (!this.match) return;
    if (this.match.status === 'active') {
      const at = this.now().toISOString();
      this.match = { ...this.match, status: 'aborted', endedAt: at, updatedAt: at, revision: this.match.revision + 1 };
      this.sink.save(this.match);
    }
    this.match = undefined; this.previousGame = undefined;
    this.copies = new WeakMap(); this.entries = new WeakMap(); this.inputs.clear();
  }

  // Uloží konec pro zavření, ale ponechá živý tracker i hru pro případ chyby.
  // Případné další hody během ukládání zůstávají novějšími revizemi téhož zápasu.
  prepareClose(): () => void {
    if (!this.match || this.match.status === 'completed') return () => {};
    const id = this.match.id, at = this.now().toISOString();
    this.closing = true;
    this.match = { ...this.match, status: 'aborted', endedAt: at, updatedAt: at, revision: this.match.revision + 1 };
    this.sink.save(this.match);
    return () => {
      if (this.match?.id !== id) return;
      this.closing = false;
      if (this.match.status === 'completed') return;
      this.match = { ...this.match, status: 'active', endedAt: null, updatedAt: this.now().toISOString(), revision: this.match.revision + 1 };
      this.sink.save(this.match);
    };
  }
}

// Neuložené poslední revize zůstávají ve frontě i při chybě; starší nesmí přepsat novější.
export class ArchiveWriteQueue implements ArchiveSink {
  private pending = new Map<string, ArchivedMatch>();
  private operations = new Set<Promise<unknown>>();
  private running?: Promise<void>;
  error?: string;
  private write: (match: ArchivedMatch) => Promise<void>;
  private changed: () => void;
  constructor(write: (match: ArchivedMatch) => Promise<void>, changed: () => void = () => {}) { this.write = write; this.changed = changed; }
  get size() { return this.pending.size + this.operations.size; }
  // Ruční změny metadat / import / záloha musí být součástí bariéry při čtení a zavírání.
  async runOperation<T>(write:()=>Promise<T>):Promise<T> {
    const operation=Promise.resolve().then(write);
    this.operations.add(operation);this.changed();
    try {return await operation;}finally{
      this.operations.delete(operation);this.changed();
      // Odmítnutá ruční operace nesmí odstavit mezitím přijaté herní hody.
      if(this.pending.size&&!this.error)void this.flush().catch(()=>{});
    }
  }
  save(match: ArchivedMatch): void {
    this.pending.set(match.id, match);
    this.changed();
    if (!this.error) void this.flush().catch(() => {});
  }
  async flush(): Promise<void> {
    while(this.operations.size)await Promise.all([...this.operations]);
    if (this.running) { await this.running; return this.flush(); }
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
    if(this.operations.size)await this.flush();
  }
}
