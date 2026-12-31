import type {modeStatistics,ProfileMode} from '../statistics/modeStatistics.ts';
import StatisticsTable from './StatisticsTable.tsx';
import InlineNotice from './InlineNotice.tsx';
const num=(n:number|null)=>n===null?'—':n.toLocaleString('cs-CZ',{maximumFractionDigits:2});
export default function ModeProfile({stats:s,mode}:{stats:ReturnType<typeof modeStatistics>;mode:ProfileMode}){
  const metrics=[['Uložené hry',String(s.games)],['Výhry zápasů',`${s.wins} / ${s.competitive}`],
    ...(mode==='shooter'?[['Úspěšnost zásahů',`${num(s.rate)}${s.rate===null?'':' %'}`],['Zásahy / pokusy',`${s.hits} / ${s.attempts}`]]:
      mode==='cricket'?[['MPR',num(s.rate)],['Vyhrané legy',`${s.legsWon} / ${s.legs}`]]:[['Vyhrané legy',`${s.legsWon} / ${s.legs}`],['Odebrané životy',String(s.points)]])];
  return <section className="archive-section">
    {s.mixedRules&&<InlineNotice>Výběr obsahuje různá pravidla. Pro srovnatelný výkon zvolte jednu variantu v poli Pravidla.</InlineNotice>}
    <div className="archive-metrics">{metrics.map(([label,value])=><div className="archive-metric card" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
    <p>{s.completedGames} dokončených her · {s.incomplete} nedokončených · {s.solo} samostatných tréninků{mode==='shooter'?` · ${s.sharedWins} sdílených výher`:''}. Vyřazené zápasy se do přehledu ani vývoje nezapočítávají.</p>
    <p>{mode==='shooter'?'Zásahy a pokusy pouze z dokončených her. Minutí, timeout a přeskočený pokus se počítají jako neúspěšný pokus. Rozstřel není pokusem na cíl.':'Výkon a životy pouze z dokončených legů, také z předčasně ukončených zápasů. Rozehrané legy jsou dostupné v Historii.'} Výhry zápasů zahrnují jen dokončené hry více hráčů.</p>
    {mode==='cricket'&&<p>MPR = uznané značky / započtené šipky × 3. Nezavírací návštěva má tři započtené šipky, zavírací skutečný počet.</p>}
    {mode==='killer'&&<p>Obnovené životy: {s.restored} · vyřazení soupeřů: {s.eliminated} · šipky ve hře: {s.darts}. Výběr čísla není výkonová šipka.</p>}
    <h2>Vývoj podle dne zahájení</h2><StatisticsTable label="Vývoj hráče podle dne"><thead><tr><th>Den</th><th className="numeric">Hry</th><th className="numeric">Výhry zápasů</th><th className="numeric">{mode==='cricket'?'MPR':mode==='shooter'?'Úspěšnost':'Odebrané životy'}</th></tr></thead><tbody>{s.trends.map(row=><tr key={row.day}><th scope="row">{new Date(`${row.day}T12:00:00`).toLocaleDateString('cs-CZ')}</th><td className="numeric">{row.games}</td><td className="numeric">{row.wins} / {row.competitive}</td><td className="numeric">{mode==='killer'?row.points:num(row.rate)}{mode==='shooter'&&row.rate!==null?' %':''}</td></tr>)}</tbody></StatisticsTable>
    {!s.games&&<p>Pro tento výběr nejsou hry. Zkuste Zrušit filtry nebo se podívejte do Historie včetně vyřazených zápasů.</p>}
  </section>;
}
