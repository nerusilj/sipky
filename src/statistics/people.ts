import type { GamePlayer } from '../game/x01.ts';
import type { Player } from '../players/playerList.ts';
import type { ArchiveSummary } from './archiveModel.ts';

const names = new Intl.Collator('cs');
const equivalentNames = new Intl.Collator('cs', { sensitivity: 'base' });

export function statisticsPeople(matches: readonly ArchiveSummary[], players: readonly Player[]) {
  const all = new Map<string, GamePlayer>();
  [...matches].sort((a,b) => a.updatedAt.localeCompare(b.updatedAt) || a.id.localeCompare(b.id))
    .forEach(m => m.replay.game.players.forEach(p => all.set(p.id,p)));
  players.forEach(p => all.set(p.id,p));
  const list=[...all.values()].sort((a,b)=>names.compare(a.name,b.name) || a.id.localeCompare(b.id));
  const liveIds = new Set(players.map(p => p.id));
  // Základní české porovnání nemusí mít stejné pořadí jako zobrazované názvy.
  // Skupiny proto najdeme samostatným řazením, pořadová čísla ponecháme podle seznamu.
  const groups = new Map<string, { size: number; position: number }>();
  const byName = list.map((p, index) => ({ p, index })).sort((a,b) => equivalentNames.compare(a.p.name,b.p.name));
  for (let begin=0; begin<byName.length;) {
    let end=begin+1;
    while(end<byName.length && equivalentNames.compare(byName[begin].p.name,byName[end].p.name)===0) end++;
    byName.slice(begin,end).sort((a,b)=>a.index-b.index).forEach(({p},index)=>groups.set(p.id,{size:end-begin,position:index+1}));
    begin=end;
  }
  return list.map(p=>{
    const group=groups.get(p.id)!;
    const live=liveIds.has(p.id);
    // Pořadí je stabilní podle celého ID, takže ani shodný krátký prefix nesplyne.
    const label=group.size>1 ? `${p.name} · ${live?'profil':'archiv'} ${group.position} · ${p.id}` : `${p.name}${p.bot?' · bot':''}`;
    return {...p,label};
  });
}
