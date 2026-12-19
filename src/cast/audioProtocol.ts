export type TvAudioChannel = 'caller' | 'checkout' | 'wheel';
export type TvAudioSource = { kind: 'file'; path: string } | { kind: 'wav'; data?: string } | { kind: 'wheel'; offsetMs: number };
export interface TvAudioRequest { id: string; channel: TvAudioChannel; source: TvAudioSource; durationMs?: number }
export type TvAudioMessage = ({ v: 1; type: 'audio' } & TvAudioRequest)
  | { v: 1; type: 'audio-data'; id: string; index: number; total: number; data: string }
  | { v: 1; type: 'audio-cancel'; id: string };
export type TvAudioResult = { v: 1; type: 'audio-result'; id: string; state: 'started' | 'ended' | 'failed' | 'cancelled' };
export const TV_AUDIO_MAX_BASE64 = 2_800_000;
export function validTvAudioPath(path: unknown): path is string {
  if (typeof path !== 'string') return false;
  if (/^\/sounds\/game\/(bust|miss|applause|shooter-hit)\.wav$/.test(path)) return true;
  if (/^\/sounds\/cs\/(eliska|martin)\/(fun\/(gameon|ambrozovina)|target\/bull)\.wav$/.test(path)) return true;
  const score = /^\/sounds\/cs\/(eliska|martin)\/score\/(0|[1-9]\d{0,2})\.wav$/.exec(path);
  return !!score && Number(score[2]) <= 180;
}
const validId = (id: unknown): id is string => typeof id === 'string' && /^[a-zA-Z0-9-]{1,64}$/.test(id);
export function readTvAudioMessage(value: unknown): TvAudioMessage | undefined {
  if (!value || typeof value !== 'object') return;
  const message = value as TvAudioMessage;
  if (message.v !== 1 || !validId(message.id)) return;
  if (message.type === 'audio-cancel') return message;
  if (message.type === 'audio-data') return Number.isInteger(message.index) && Number.isInteger(message.total)
    && message.index >= 0 && message.index < message.total && message.total <= 128
    && typeof message.data === 'string' && message.data.length <= 24000 && /^[A-Za-z0-9+/=]+$/.test(message.data) ? message : undefined;
  if (message.type !== 'audio' || !['caller', 'checkout', 'wheel'].includes(message.channel)
    || message.durationMs !== undefined && (!Number.isFinite(message.durationMs) || message.durationMs <= 0 || message.durationMs > 15000)) return;
  const source = message.source;
  if (!source || (source.kind === 'file' ? !validTvAudioPath(source.path)
    : source.kind === 'wheel' ? !Number.isFinite(source.offsetMs) || source.offsetMs < 0 || source.offsetMs > 1600
    : source.kind !== 'wav' || source.data !== undefined)) return;
  return message;
}
