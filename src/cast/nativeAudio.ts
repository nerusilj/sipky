import type { TvAudioRequest, TvAudioSource } from './audioProtocol.ts';

export type NativeAudioRequest = Omit<TvAudioRequest, 'source'> & {
  source: TvAudioSource | { kind: 'asset'; key: string; data?: string };
};
export type NativeAudioReply = boolean | { missing: true };

// Jedna instance na spojení. Slabé klíče nezadržují uvolněná jména / bloby.
// Native miss vzniká před odesláním na TV; pouze ten dovoluje plný retry.
export class NativeAudioTransport {
  private readonly assets = new WeakMap<TvAudioSource, { key: string; data: string; submitted: boolean }>();
  private readonly pending = new Map<string, { cancelled: boolean }>();
  private readonly send: (request: NativeAudioRequest) => Promise<NativeAudioReply>;
  private readonly stop: (id: string) => void;
  constructor(send: (request: NativeAudioRequest) => Promise<NativeAudioReply>, stop: (id: string) => void) {
    this.send = send; this.stop = stop;
  }
  async play(request: TvAudioRequest): Promise<boolean> {
    const source = request.source;
    if (source.kind !== 'wav' || source.data === undefined) return (await this.send(request)) === true;
    let asset = this.assets.get(source);
    if (!asset || asset.data !== source.data) {
      asset = { key: crypto.randomUUID(), data: source.data, submitted: false }; this.assets.set(source, asset);
    }
    const current = { cancelled: false }; this.pending.set(request.id, current);
    const upload = !asset.submitted;
    // Souběžný zájemce může poslat odkaz. Pokud dorazí dřív než první WAV,
    // Rust vrátí missing bez vedlejšího účinku a tento zájemce ho obnoví.
    asset.submitted = true;
    try {
      const payload = (full: boolean): NativeAudioRequest => ({ ...request, source: { kind: 'asset', key: asset.key, ...(full ? { data: asset.data } : {}) } });
      const result = await this.send(payload(upload));
      if (typeof result === 'boolean') return result;
      if (!result?.missing || upload || current.cancelled) return current.cancelled;
      return (await this.send(payload(true))) === true;
    } catch (error) {
      asset.submitted = false; throw error;
    } finally { this.pending.delete(request.id); }
  }
  cancel(id: string) { const current = this.pending.get(id); if (current) current.cancelled = true; this.stop(id); }
}
