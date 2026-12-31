interface Load<T> {
  key: string; controller: AbortController; users: number; started: boolean; settled: boolean;
  promise: Promise<T>; resolve(value: T): void; reject(error: unknown): void;
  run(signal: AbortSignal): Promise<T>;
}

// Jedna práce na klíč, nanejvýš dva souběžné dekodéry. Zrušení jednoho
// zájemce neovlivní ostatní; foreground předbíhá dosud nezačatou přípravu.
export class SharedAudioLoads<T> {
  private readonly jobs = new Map<string, Load<T>>();
  private readonly queue: Load<T>[] = [];
  private running = 0;
  private closed = false;
  get(key: string, run: (signal: AbortSignal) => Promise<T>, signal: AbortSignal, background = false): Promise<T> {
    if (this.closed || signal.aborted) return Promise.reject(Error('Zrušené načítání.'));
    let job = this.jobs.get(key);
    if (!job) {
      if (this.jobs.size >= 16) return Promise.reject(Error('Fronta zvuků je plná.'));
      let resolve!: (value: T) => void, reject!: (error: unknown) => void;
      const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
      job = { key, controller: new AbortController(), users: 0, started: false, settled: false, promise, resolve, reject, run };
      this.jobs.set(key, job); if (background) this.queue.push(job); else this.queue.unshift(job);
    } else if (!background && !job.started) {
      this.queue.splice(this.queue.indexOf(job), 1); this.queue.unshift(job);
    }
    const current = job; current.users++;
    const result = new Promise<T>((resolve, reject) => {
      let done = false;
      const finish = (error?: unknown, value?: T) => {
        if (done) return; done = true; signal.removeEventListener('abort', cancel); current.users--;
        if (!current.users && !current.settled) this.cancel(current);
        if (error !== undefined) reject(error); else resolve(value!);
      };
      const cancel = () => finish(Error('Zrušené načítání.'));
      signal.addEventListener('abort', cancel, { once: true });
      current.promise.then(value => finish(undefined, value), error => finish(error));
    });
    this.pump(); return result;
  }
  dispose() {
    this.closed = true;
    for (const job of this.jobs.values()) this.cancel(job);
  }
  private cancel(job: Load<T>) {
    job.controller.abort();
    job.settled = true; job.reject(Error('Zrušené načítání.'));
    if (this.jobs.get(job.key) === job) this.jobs.delete(job.key);
    if (!job.started) {
      const index = this.queue.indexOf(job); if (index >= 0) this.queue.splice(index, 1);
    }
  }
  private pump() {
    while (!this.closed && this.running < 2 && this.queue.length) {
      const job = this.queue.shift()!; job.started = true; this.running++;
      const finish = () => {
        job.settled = true; this.running--;
        if (this.jobs.get(job.key) === job) this.jobs.delete(job.key);
        this.pump();
      };
      void job.run(job.controller.signal).then(value => { job.settled = true; job.resolve(value); }, error => { job.settled = true; job.reject(error); }).finally(finish);
    }
  }
}
