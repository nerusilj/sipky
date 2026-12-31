import { useEffect, useRef } from 'react';
import { DialogHeader } from './DialogLayout.tsx';
import StatisticsTable from './StatisticsTable.tsx';
import PlayerName from './PlayerName.tsx';
import { EmptyState } from './ContentState.tsx';
import { killerTotals } from '../game/killer.ts';
import type { KillerState, KillerVisit } from '../game/killer.ts';
import { KILLER_VARIANT_LABELS, killerLivesText } from '../game/killerPresentation.ts';
import { dartLabel } from '../game/x01.ts';

function outcome(visit: KillerVisit, state: KillerState): string {
  if (visit.kind === 'selection') return visit.selection !== undefined ? `Číslo ${visit.selection}` : visit.selectionError === 'taken' ? 'Obsazené číslo' : 'Neplatný výběr';
  const events = [visit.activated ? 'Aktivace Killera' : '', visit.restored ? `Obnoveno: +${killerLivesText(visit.restored)}` : '', ...visit.damage.flatMap((n, i) => n ? [`${state.players[i].name}: −${killerLivesText(n)}`] : []),
    ...visit.eliminated.map(i => `${state.players[i].name}: vyřazen`), visit.checkout ? 'Vítězství v legu' : ''].filter(Boolean);
  return events.join(' · ') || 'Bez účinku';
}
export default function KillerStatistics({ state, onClose }: { state: KillerState; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close(); }, []);
  return <dialog ref={dialog} id="game-statistics" className="app-dialog statistics-dialog" aria-labelledby="killer-stats-title" onCancel={e => { e.preventDefault(); onClose(); }}>
    <DialogHeader titleId="killer-stats-title" title="Statistiky hry" eyebrow="KILLER" closeLabel="Zavřít statistiky" onClose={onClose} />
    <div className="dialog-body statistics-body"><KillerStatisticsContent state={state} /></div>
  </dialog>;
}

export function KillerStatisticsContent({ state }: { state: KillerState }) {
  return <>
      <p className="small">{KILLER_VARIANT_LABELS[state.settings.variant]} · {killerLivesText(state.settings.lives)}{state.settings.restoreLives ? ' · obnova životů zapnutá' : ''}. Souhrn celého zápasu; hody pro výběr čísla se do šipek nepočítají. Počítají se skutečně zadané šipky, včetně minutí.</p>
      <StatisticsTable label="Souhrn hráčů Killer">
        <thead><tr><th scope="col">Hráč</th><th scope="col" className="numeric">Legy</th><th scope="col" className="numeric">Odebrané životy</th>{state.settings.restoreLives && <th scope="col" className="numeric">Obnovené životy</th>}<th scope="col" className="numeric">Vyřazení</th><th scope="col" className="numeric">Šipky</th></tr></thead>
        <tbody>{state.players.map((p, i) => { const totals = killerTotals(state, i); return <tr key={p.id}>
          <th scope="row"><PlayerName {...p} avatarSeed={p.id} avatarSize={24} /></th><td className="numeric stat-value">{state.legsWon[i]}</td>
          <td className="numeric">{totals.damage}</td>{state.settings.restoreLives && <td className="numeric">{totals.restored}</td>}<td className="numeric">{totals.eliminated}</td><td className="numeric">{totals.darts}</td>
        </tr>; })}</tbody>
      </StatisticsTable>
      <section className="statistics-history" aria-label="Průběh hry Killer"><h3>Průběh hry</h3>
        {state.history.length ? <StatisticsTable label="Průběh hry Killer">
          <thead><tr><th scope="col" className="numeric">Leg / kolo</th><th scope="col">Hráč</th><th scope="col">Hody</th><th scope="col">Výsledek</th></tr></thead>
          <tbody>{state.history.map((v, i) => <tr key={i}><th scope="row" className="numeric">{v.leg} / {v.kind === 'selection' ? 'výběr' : v.round}</th>
            <td>{state.players[v.player].name}</td><td className="statistics-darts">{v.darts.map(dartLabel).join(' · ') || '—'}</td><td>{outcome(v, state)}</td></tr>)}</tbody>
        </StatisticsTable> : <EmptyState compact description="Zatím nebylo dokončeno žádné kolo." />}
      </section>
  </>;
}
