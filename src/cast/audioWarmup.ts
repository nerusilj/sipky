import type { CastSnapshot } from './protocol.ts';
import type { VoiceId } from '../caller/voices.ts';
import { getCallerVoice, isCallerEnabled, isSoundEnabled, isTelevisionSoundEnabled } from '../settings.ts';
import { playerSpeech } from '../caller/playerSpeech.ts';
import { normalizeSpokenName } from '../caller/playerSpeechCache.ts';
import { prepareTelevisionAudio, supportsTelevisionPreload } from '../caller/televisionAudio.ts';
import type { TelevisionPlayback } from '../caller/televisionAudio.ts';

type SelectedPlayer = { name: string; bot?: unknown };
export function televisionWarmupPlan(snapshot: CastSnapshot, voice: VoiceId, speech: boolean, selection?: readonly SelectedPlayer[]) {
  const game = snapshot.game;
  const players = !game ? [] : game.mode === 'x01' ? game.players.map(p => p.player)
    : game.mode === 'shooter' ? game.score.players : game.score.players.map(p => p.player);
  const files = ['/sounds/game/miss.wav', '/sounds/game/bust.wav', '/sounds/game/applause.wav'];
  if (game?.mode === 'shooter') files.push('/sounds/game/shooter-hit.wav');
  if (speech) files.unshift(`/sounds/cs/${voice}/fun/gameon.wav`, `/sounds/cs/${voice}/target/bull.wav`);
  const names = speech ? [...new Set((selection ?? players).filter(p => !p.bot).map(p => normalizeSpokenName(p.name)).filter(Boolean))].slice(0, 8) : [];
  return { files, names };
}

// Jedna tichá příprava naráz. Nikdy nenačítá celý katalog hlasů a příprava
// se zruší při změně sestavy / hlasu / spojení; hotová cache zůstává omezená.
export class TelevisionAudioWarmup {
  private signature = '';
  private revision = 0;
  private active?: TelevisionPlayback;
  private selection?: readonly SelectedPlayer[];
  private snapshot: CastSnapshot = { venue: '', boardVisible: false, autodartsEnabled: false };
  select(players?: readonly SelectedPlayer[]) { this.selection = players; this.update(this.snapshot); }
  update(snapshot: CastSnapshot) {
    this.snapshot = snapshot;
    if (!supportsTelevisionPreload() || !isSoundEnabled() || !isTelevisionSoundEnabled()) { this.stop(); return; }
    const voice = getCallerVoice(), plan = televisionWarmupPlan(snapshot, voice, isCallerEnabled(), this.selection);
    const signature = JSON.stringify([voice, plan]);
    if (signature === this.signature) return;
    this.stop(); this.signature = signature;
    const revision = this.revision;
    const valid = () => revision === this.revision && isSoundEnabled() && isTelevisionSoundEnabled() && getCallerVoice() === voice;
    const prepare = async (source: Parameters<typeof prepareTelevisionAudio>[0]) => {
      if (!valid()) return;
      const playback = prepareTelevisionAudio(source); this.active = playback;
      await playback?.finished;
      if (this.active === playback) this.active = undefined;
    };
    void (async () => {
      for (const path of plan.files) { if (!valid()) return; await prepare({ kind: 'file', path }); }
      for (const name of plan.names) {
        if (!valid()) return;
        const url = await playerSpeech.prepare(name, voice);
        if (url && valid()) await prepare({ kind: 'local', url });
      }
    })().catch(() => { /* Příprava nesmí zastavit hru ani vydat zvuk. */ });
  }
  stop() { this.revision++; this.signature = ''; this.active?.cancel(); this.active = undefined; }
}
export const televisionAudioWarmup = new TelevisionAudioWarmup();
