import { useSyncExternalStore } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { addPlayer, inspectPlayers, removePlayer, renamePlayer, updatePlayer } from './playerList.ts';
import type { AvatarId } from './avatars.ts';
import type { Player } from './playerList.ts';
import { preparePlayerNames } from '../caller/playerSpeech.ts';

export interface PlayersSnapshot { loaded: boolean; readOnly: boolean; players: readonly Player[]; error?: string; pending?: boolean }

const BROWSER_KEY = 'sipky.players';

// Desktop: Dokumenty/Sipky/hraci.json přes Rust. Prohlížeč (vývoj): jen localStorage.
const storage = isTauri()
  ? { load: () => invoke<string>('load_players'), save: (json: string) => invoke<void>('save_players', { json }) }
  : {
    load: async () => localStorage.getItem(BROWSER_KEY) ?? '[]',
    save: async (json: string) => { localStorage.setItem(BROWSER_KEY, json); },
  };

let snapshot: PlayersSnapshot = { loaded: false, readOnly: true, players: [] };
const listeners = new Set<() => void>();
let saving: Promise<void> | undefined;
let pendingJson: string | undefined;

function update(patch: Partial<PlayersSnapshot>): void {
  snapshot = { ...snapshot, ...patch };
  listeners.forEach(listener => listener());
  if (patch.players) preparePlayerNames(patch.players);
}

// Když se soubor nenačte, úpravy jsou zablokované, aby se původní seznam nepřepsal prázdným.
export async function reloadPlayers(): Promise<void> {
  if (!snapshot.loaded && snapshot.pending) throw Error('Obnova hráčů ještě probíhá.');
  await flushPlayerWrites();
  update({loaded:false,readOnly:true});
  try { const json=await storage.load();
  const { players, rejected } = inspectPlayers(json);
  update({ loaded: true, readOnly: rejected > 0, players, error: rejected
    ? `Seznam obsahuje ${rejected} neplatných nebo duplicitních položek. Úpravy jsou zablokované, aby se původní soubor nepřepsal. Obnovte jej ze zálohy nebo opravte hraci.json.` : undefined });
  } catch(error) {update({ loaded: true, readOnly: true,
    error: `Hráče nelze načíst (${String(error)}). Úpravy jsou zablokované, aby se soubor nepřepsal.` });throw error;}
}
void reloadPlayers().catch(()=>{});

export async function restorePlayers(players: readonly Player[]): Promise<string> {
  if(!snapshot.loaded) throw Error('Hráči se ještě načítají.');
  const before=snapshot;
  update({loaded:false,readOnly:true});
  try {
    await flushPlayerWrites();
    const json=JSON.stringify(players,null,2);
    let backup: string;
    if(isTauri()) backup=await invoke<string>('restore_players',{json});
    else {
      backup=`sipky.players.beforeRestore.${crypto.randomUUID()}`;
      localStorage.setItem(backup,localStorage.getItem(BROWSER_KEY)??'[]');
      await storage.save(json);
    }
    update({loaded:true,readOnly:false,players:[...players],error:undefined,pending:false});
    return backup;
  } catch(error) {update({...before,error:`Obnova hráčů selhala: ${String(error)}`});throw error;}
}

export const hasPendingPlayerWrites = () => pendingJson !== undefined;
// Poslední neuložený seznam zůstane dostupný i po chybě. Zavírání jej může zopakovat.
export function flushPlayerWrites(): Promise<void> {
  if (saving) return saving;
  if (pendingJson === undefined) return Promise.resolve();
  saving = (async () => {
    while (pendingJson !== undefined) {
      const json: string = pendingJson;
      await storage.save(json);
      if (pendingJson === json) pendingJson = undefined;
    }
    update({ pending: false, error: undefined });
  })().catch((error: unknown) => {
    const message = `Změnu hráčů se nepodařilo uložit: ${String(error)}`;
    update({ pending: true, error: message }); throw new Error(message);
  }).finally(() => { saving = undefined; });
  return saving;
}

// Změna se projeví hned; zápisy jdou postupně za sebou. Neuložení se ukáže jako chyba.
function commit(players: Player[]): void {
  if (snapshot.readOnly) throw new Error(snapshot.loaded ? 'Seznam hráčů se nenačetl, úpravy jsou zablokované.' : 'Hráči se ještě načítají.');
  pendingJson = JSON.stringify(players, null, 2);
  update({ players, pending: true, error: undefined });
  void flushPlayerWrites().catch(() => {});
}

// Vyhodí chybu s českou hláškou, když jméno nejde použít.
export function createPlayer(name: string, avatarId: AvatarId = 'neutral', preferredDouble?: number, avatarColor?: string): Player {
  const players = addPlayer(snapshot.players, name, crypto.randomUUID(), new Date(), avatarId, preferredDouble, avatarColor);
  commit(players);
  return players[players.length - 1];
}
export function changePlayerName(id: string, name: string): void {
  commit(renamePlayer(snapshot.players, id, name));
}
export function changePlayerProfile(id: string, name: string, avatarId?: AvatarId, preferredDouble?: number | null, avatarColor?: string | null): void {
  commit(updatePlayer(snapshot.players, id, name, avatarId, preferredDouble, avatarColor));
}
export function deletePlayer(id: string): void {
  commit(removePlayer(snapshot.players, id));
}

export function usePlayers(): PlayersSnapshot {
  return useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener); }; }, () => snapshot);
}
export const getPlayersSnapshot = () => snapshot;
