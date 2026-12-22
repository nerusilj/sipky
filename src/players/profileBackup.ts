import {inspectPlayers,nameError,normalizeName} from './playerList.ts';
import type {Player} from './playerList.ts';
import {exportPreferences,validatePreferences} from '../settings.ts';

export interface ProfileBackup {format:'sipky-profiles';version:1;exportedAt:string;players:Player[];preferences:Record<string,string>}
export function decodeProfileBackup(json:string):ProfileBackup {
  if(json.length>2*1024*1024)throw Error('Záloha je příliš velká (nejvýše 2 MiB).');
  let data:any;try{data=JSON.parse(json);}catch{throw Error('Záloha není platný JSON. Původní data nebyla změněna.');}
  if(data?.format!=='sipky-profiles'||data?.version!==1||!Array.isArray(data.players)||typeof data.exportedAt!=='string'||!Number.isFinite(Date.parse(data.exportedAt)))throw Error('Neznámý formát zálohy hráčů a nastavení.');
  const result=inspectPlayers(JSON.stringify(data.players));
  if(result.rejected || data.players.some((p:Player,i:number)=>p.id.length>100||p.name!==normalizeName(p.name)||p.name!==result.players[i]?.name||typeof p.color!=='string'||!/^#[0-9a-f]{6}$/i.test(p.color)||!Number.isFinite(Date.parse(p.createdAt))||p.avatarId!==result.players[i]?.avatarId||p.avatarColor!==result.players[i]?.avatarColor||p.preferredDouble!==result.players[i]?.preferredDouble)) throw Error('Záloha obsahuje poškozené profily. Původní data nebyla změněna.');
  if(JSON.stringify(data.players).length>1024*1024)throw Error('Seznam hráčů je příliš velký.');
  return {format:'sipky-profiles',version:1,exportedAt:data.exportedAt,players:result.players,preferences:validatePreferences(data.preferences)};
}
export function profileBackup(players:readonly Player[]):ProfileBackup {
  return {format:'sipky-profiles',version:1,exportedAt:new Date().toISOString(),players:[...players],preferences:exportPreferences()};
}
export function planProfileRestore(current:readonly Player[],incoming:readonly Player[],replace=false) {
  const result=replace?[]:[...current];
  for(const p of incoming){const i=result.findIndex(old=>old.id===p.id);if(i<0)result.push({...p});else result[i]={...p};}
  for(const p of result){const error=nameError(result,p.name,p.id);if(error)throw Error(`${error} Obnova neslučuje různá ID podle jména. Před obnovou tento konflikt vyřešte přejmenováním nebo zvolte nahrazení celé evidence.`);}
  if(JSON.stringify(result,null,2).length>1024*1024)throw Error('Výsledná evidence hráčů je příliš velká (nejvýše 1 MiB).');
  return {players:result,added:incoming.filter(p=>!current.some(old=>old.id===p.id)).length,
    changed:incoming.filter(p=>current.some(old=>old.id===p.id&&JSON.stringify(old)!==JSON.stringify(p))).length,
    removed:replace?current.filter(p=>!incoming.some(next=>next.id===p.id)).length:0};
}
