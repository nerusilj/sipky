import { useSyncExternalStore } from 'react';
import { DEFAULT_VOICE, isVoiceId } from './caller/voices.ts';
import type { VoiceId } from './caller/voices.ts';
import { isEffectId } from './effects/effectRules.ts';
import type { EffectId } from './effects/effectRules.ts';

const VENUE_KEY = 'sipky.venueName';
const CALLER_KEY = 'sipky.callerEnabled';
const SOUND_KEY = 'sipky.soundEnabled';
const TV_SOUND_KEY = 'sipky.tvSoundEnabled';
const VOICE_KEY = 'sipky.callerVoice';
const EFFECTS_KEY = 'sipky.effectsEnabled';
const DISABLED_EFFECTS_KEY = 'sipky.disabledEffects';
const CONFETTI_KEY = 'sipky.confettiEnabled';
const DEV_KEY = 'sipky.showDev';
const GAME_VIEW_KEY = 'sipky.gameView';
const AUTODARTS_KEY = 'sipky.autodartsEnabled';
const TAKEOUT_AUTO_RESET_KEY = 'sipky.takeoutAutoResetEnabled';
const LEG_AUTO_CALIBRATION_KEY = 'sipky.legAutoCalibrationEnabled';
const BOARD_VISIBLE_KEY = 'sipky.boardVisible';
let autodartsEnabled = read(AUTODARTS_KEY) !== 'false';
let takeoutAutoResetEnabled = read(TAKEOUT_AUTO_RESET_KEY) === 'true';
let legAutoCalibrationEnabled = read(LEG_AUTO_CALIBRATION_KEY) === 'true';
let boardVisible = read(BOARD_VISIBLE_KEY) === 'true';
export type GameView = 'tiles' | 'rows' | 'focus';
const storedGameView = read(GAME_VIEW_KEY);
let gameView: GameView = storedGameView === 'rows' || storedGameView === 'focus' ? storedGameView : 'tiles';
export const DEFAULT_VENUE_NAME = 'HOLICE';
export const MAX_VENUE_NAME = 32;

// Cast protokol v1 očekává název místa i u dříve uložených nastavení.
let venueName = normalizeVenueName(read(VENUE_KEY) ?? '');
// Hlasatel je ve výchozím stavu zapnutý.
let callerEnabled = read(CALLER_KEY) !== 'false';
let soundEnabled = read(SOUND_KEY) !== 'false';
let televisionSoundEnabled = read(TV_SOUND_KEY) !== 'false';
let callerVoice: VoiceId = normalizeVoice(read(VOICE_KEY));
// Zábavné efekty: celkový vypínač a seznam jednotlivě vypnutých efektů.
let effectsEnabled = read(EFFECTS_KEY) !== 'false';
let disabledEffects: readonly EffectId[] = parseDisabledEffects(read(DISABLED_EFFECTS_KEY));
let confettiEnabled = read(CONFETTI_KEY) !== 'false';
// Sekce DEV (inspektor, kontrola hlášení a efektů) je v menu jen po zapnutí v Nastavení.
let showDev = read(DEV_KEY) === 'true';
const listeners = new Set<() => void>();

function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { /* Nastavení se jen nezapamatuje. */ }
  listeners.forEach(listener => listener());
}
export const subscribeSettings = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

export function setGameView(value: GameView): void {
  gameView = value;
  write(GAME_VIEW_KEY, value);
}
export function useGameView(): GameView { return useSyncExternalStore(subscribeSettings, () => gameView); }

export function normalizeVenueName(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, MAX_VENUE_NAME) || DEFAULT_VENUE_NAME;
}

export function setCallerEnabled(value: boolean): void {
  callerEnabled = value;
  write(CALLER_KEY, String(value));
}
export function isCallerEnabled(): boolean { return callerEnabled; }
export function subscribeCallerEnabled(listener: (enabled: boolean) => void): () => void {
  let previous = callerEnabled;
  return subscribeSettings(() => { if (previous !== callerEnabled) { previous = callerEnabled; listener(callerEnabled); } });
}

// Rychlé ztišení všech zvuků; zachová výběr hlasu i jednotlivé nastavení efektů.
export function setSoundEnabled(value: boolean): void {
  soundEnabled = value;
  write(SOUND_KEY, String(value));
}
export function isSoundEnabled(): boolean { return soundEnabled; }
export function setTelevisionSoundEnabled(value: boolean): void { televisionSoundEnabled = value; write(TV_SOUND_KEY, String(value)); }
export function isTelevisionSoundEnabled(): boolean { return televisionSoundEnabled; }
export function useTelevisionSoundEnabled(): boolean { return useSyncExternalStore(subscribeSettings, isTelevisionSoundEnabled); }
export function subscribeTelevisionSoundEnabled(listener: (enabled: boolean) => void): () => void {
  let previous = televisionSoundEnabled;
  return subscribeSettings(() => { if (previous !== televisionSoundEnabled) { previous = televisionSoundEnabled; listener(televisionSoundEnabled); } });
}
export function useSoundEnabled(): boolean { return useSyncExternalStore(subscribeSettings, isSoundEnabled); }
export function subscribeSoundEnabled(listener: (enabled: boolean) => void): () => void {
  let previous = soundEnabled;
  return subscribeSettings(() => {
    if (previous !== soundEnabled) { previous = soundEnabled; listener(soundEnabled); }
  });
}

export function normalizeVoice(value: unknown): VoiceId {
  return isVoiceId(value) ? value : DEFAULT_VOICE;
}
export function setCallerVoice(value: VoiceId): void {
  callerVoice = normalizeVoice(value);
  write(VOICE_KEY, callerVoice);
}
export function getCallerVoice(): VoiceId { return callerVoice; }
export function useCallerVoice(): VoiceId { return useSyncExternalStore(subscribeSettings, () => callerVoice); }
export function subscribeCallerVoice(listener: (voice: VoiceId) => void): () => void {
  let previous = callerVoice;
  return subscribeSettings(() => { if (previous !== callerVoice) { previous = callerVoice; listener(callerVoice); } });
}

export function parseDisabledEffects(value: string | null): EffectId[] {
  try {
    const list: unknown = JSON.parse(value ?? '[]');
    return Array.isArray(list) ? [...new Set(list.filter(isEffectId))] : [];
  } catch { return []; }
}
export function setEffectsEnabled(value: boolean): void {
  effectsEnabled = value;
  write(EFFECTS_KEY, String(value));
}
export function setEffectEnabled(id: EffectId, value: boolean): void {
  disabledEffects = value ? disabledEffects.filter(other => other !== id) : [...new Set([...disabledEffects, id])];
  write(DISABLED_EFFECTS_KEY, JSON.stringify(disabledEffects));
}
// Spustí se efekt automaticky z terče? (ruční vyzkoušení v Nastavení/DEV funguje vždy)
export function isEffectActive(id: EffectId): boolean { return effectsEnabled && !disabledEffects.includes(id); }
// Konfety při každém platném zavření; patří mezi zábavné efekty, takže je vypíná i hlavní vypínač.
export function setConfettiEnabled(value: boolean): void {
  confettiEnabled = value;
  write(CONFETTI_KEY, String(value));
}
export function isConfettiActive(): boolean { return effectsEnabled && confettiEnabled; }
export function useConfettiEnabled(): boolean { return useSyncExternalStore(subscribeSettings, () => confettiEnabled); }

export function setShowDev(value: boolean): void {
  showDev = value;
  write(DEV_KEY, String(value));
}
export function useShowDev(): boolean { return useSyncExternalStore(subscribeSettings, () => showDev); }
export function useEffectsEnabled(): boolean { return useSyncExternalStore(subscribeSettings, () => effectsEnabled); }
export function useDisabledEffects(): readonly EffectId[] { return useSyncExternalStore(subscribeSettings, () => disabledEffects); }

export function useCallerEnabled(): boolean { return useSyncExternalStore(subscribeSettings, () => callerEnabled); }

export function setAutodartsEnabled(value: boolean): void { autodartsEnabled = value; write(AUTODARTS_KEY, String(value)); }
export function isAutodartsEnabled(): boolean { return autodartsEnabled; }
export function useAutodartsEnabled(): boolean { return useSyncExternalStore(subscribeSettings, isAutodartsEnabled); }

export function setTakeoutAutoResetEnabled(value: boolean): void {
  takeoutAutoResetEnabled = value;
  write(TAKEOUT_AUTO_RESET_KEY, String(value));
}
export function isTakeoutAutoResetEnabled(): boolean { return takeoutAutoResetEnabled; }
export function useTakeoutAutoResetEnabled(): boolean { return useSyncExternalStore(subscribeSettings, isTakeoutAutoResetEnabled); }

export function setLegAutoCalibrationEnabled(value: boolean): void {
  legAutoCalibrationEnabled = value;
  write(LEG_AUTO_CALIBRATION_KEY, String(value));
}
export function isLegAutoCalibrationEnabled(): boolean { return legAutoCalibrationEnabled; }
export function useLegAutoCalibrationEnabled(): boolean { return useSyncExternalStore(subscribeSettings, isLegAutoCalibrationEnabled); }

export function setBoardVisible(value: boolean): void { boardVisible = value; write(BOARD_VISIBLE_KEY, String(value)); }
export function useBoardVisible(): boolean { return useSyncExternalStore(subscribeSettings, () => autodartsEnabled && boardVisible); }

export function getCastDisplaySettings() {
  return { venue: venueName, boardVisible: autodartsEnabled && boardVisible, autodartsEnabled };
}

// Přenositelné uživatelské volby. Spojení s konkrétním terčem / TV se nepřenáší.
export function exportPreferences(): Record<string,string> {
  return {
    [VENUE_KEY]:venueName,[CALLER_KEY]:String(callerEnabled),[SOUND_KEY]:String(soundEnabled),
    [TV_SOUND_KEY]:String(televisionSoundEnabled),[VOICE_KEY]:callerVoice,[EFFECTS_KEY]:String(effectsEnabled),
    [DISABLED_EFFECTS_KEY]:JSON.stringify(disabledEffects),[CONFETTI_KEY]:String(confettiEnabled),
    [DEV_KEY]:String(showDev),[GAME_VIEW_KEY]:gameView,[AUTODARTS_KEY]:String(autodartsEnabled),
    [TAKEOUT_AUTO_RESET_KEY]:String(takeoutAutoResetEnabled),[LEG_AUTO_CALIBRATION_KEY]:String(legAutoCalibrationEnabled),[BOARD_VISIBLE_KEY]:String(boardVisible),
  };
}
export function validatePreferences(value: unknown): Record<string,string> {
  if (!value || typeof value!=='object' || Array.isArray(value)) throw Error('Neplatné nastavení v záloze.');
  const data=value as Record<string,unknown>, expected=Object.keys(exportPreferences());
  if (Object.keys(data).length!==expected.length || expected.some(key=>typeof data[key]!=='string')) throw Error('Záloha neobsahuje podporovanou sadu voleb.');
  for (const key of expected) {
    const text=data[key] as string;
    if (key===VOICE_KEY) { if(!isVoiceId(text)) throw Error('Neplatný hlas v záloze.'); }
    else if (key===GAME_VIEW_KEY) { if(!['tiles','rows','focus'].includes(text)) throw Error('Neplatné zobrazení v záloze.'); }
    else if (key===VENUE_KEY) { if(text!==normalizeVenueName(text)) throw Error('Neplatný název místa v záloze.'); }
    else if (key===DISABLED_EFFECTS_KEY) {
      let ids: unknown; try {ids=JSON.parse(text);} catch {throw Error('Neplatné efekty v záloze.');}
      if(!Array.isArray(ids)||ids.some(id=>!isEffectId(id))||new Set(ids).size!==ids.length) throw Error('Neplatné efekty v záloze.');
    } else if(!['true','false'].includes(text)) throw Error('Neplatná přepínací volba v záloze.');
  }
  return Object.fromEntries(expected.map(key=>[key,data[key] as string]));
}
// Zápis před obnovou profilů, bez změny živých voleb. Při chybě profilů lze vrátit původní hodnoty.
export function preparePreferencesRestore(value: unknown): { publish(): void; rollback(): void } {
  const data=validatePreferences(value), before=new Map(Object.keys(data).map(key=>[key,localStorage.getItem(key)]));
  const rollback=()=>{ for(const [key,text] of before) {if(text===null)localStorage.removeItem(key);else localStorage.setItem(key,text);} };
  try {for(const [key,text] of Object.entries(data)) localStorage.setItem(key,text);}
  catch(error) { try{rollback();}catch {throw Error('Nastavení nelze uložit ani vrátit. Obnovte původní zálohu.');} throw error; }
  return {rollback,publish:()=>{
    venueName=data[VENUE_KEY];callerEnabled=data[CALLER_KEY]==='true';soundEnabled=data[SOUND_KEY]==='true';
    televisionSoundEnabled=data[TV_SOUND_KEY]==='true';callerVoice=data[VOICE_KEY] as VoiceId;effectsEnabled=data[EFFECTS_KEY]==='true';
    disabledEffects=JSON.parse(data[DISABLED_EFFECTS_KEY]);confettiEnabled=data[CONFETTI_KEY]==='true';showDev=data[DEV_KEY]==='true';
    gameView=data[GAME_VIEW_KEY] as GameView;autodartsEnabled=data[AUTODARTS_KEY]==='true';takeoutAutoResetEnabled=data[TAKEOUT_AUTO_RESET_KEY]==='true';
    legAutoCalibrationEnabled=data[LEG_AUTO_CALIBRATION_KEY]==='true';boardVisible=data[BOARD_VISIBLE_KEY]==='true';
    listeners.forEach(listener=>listener());
  }};
}
