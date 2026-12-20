import { useEffect, useState } from 'react';
import { cricketTotals } from '../game/cricket.ts';
import { cricketRulesLabel } from '../game/cricketPresentation.ts';
import type { CricketState } from '../game/cricket.ts';
import { shooterDartLabel, shooterTargetLabel } from '../game/shooter.ts';
import { shooterLengthText, shooterVariantText } from '../game/shooterPresentation.ts';
import type { ShooterState } from '../game/shooter.ts';
import { dartLabel, playerDisplayedLegsWon, playerTotals, threeDartAverage } from '../game/x01.ts';
import type { X01State } from '../game/x01.ts';
import { decimal } from './CricketScoreboard.tsx';
import PlayerName from './PlayerName.tsx';
import StatisticsTable from './StatisticsTable.tsx';
import { EmptyState } from './ContentState.tsx';

export function X01StatisticsContent({ state, initialLeg }: { state: X01State; initialLeg?: number }) {
  return <>
    <StatisticsTable label="Souhrn hráčů X01">
      <thead><tr><th scope="col">Hráč</th><th scope="col" className="numeric">Legy</th><th scope="col" className="numeric">Body</th><th scope="col" className="numeric">Šipky</th><th scope="col" className="numeric">Průměr na 3</th></tr></thead>
      <tbody>{state.players.map((player, i) => <tr key={player.id}>
        <th scope="row"><PlayerName {...player} avatarSeed={player.id} avatarSize={24} /></th>
        <td className="numeric stat-value">{playerDisplayedLegsWon(state, i)}</td>
        <td className="numeric">{playerTotals(state, i).points}</td><td className="numeric">{playerTotals(state, i).darts}</td>
        <td className="numeric stat-value">{threeDartAverage(state, i).toFixed(1).replace('.', ',')}</td>
      </tr>)}</tbody>
    </StatisticsTable>
    {state.history.length || state.legResults?.length ? <X01History state={state} initialLeg={initialLeg} /> : <EmptyState compact description="Zatím nebylo dokončeno žádné kolo." />}
  </>;
}

function X01History({ state, initialLeg }: { state: X01State; initialLeg?: number }) {
  const [leg, setLeg] = useState(initialLeg ?? state.leg);
  useEffect(() => setLeg(initialLeg ?? state.leg), [state.leg, initialLeg]);
  const legs = [...new Set([...state.history.map(visit => visit.leg), ...(state.legResults?.map(result => result.leg) ?? []), state.leg])].sort((a, b) => a - b);
  const legVisits = state.history.filter(visit => visit.leg === leg);
  // Všechna kola vybraného legu, nejnovější nahoře.
  const rounds = [...new Set(legVisits.map(visit => visit.round))].reverse().map(number => ({ number, visits: legVisits.filter(visit => visit.round === number) }));
  return <section className="statistics-history" aria-label="Průběh legu">
    <div className="statistics-toolbar"><h3>Průběh hry</h3><label>Leg <select aria-label="Zobrazený leg" value={leg} onChange={event => setLeg(Number(event.target.value))}>
      {legs.map(n => <option key={n} value={n}>{n}</option>)}</select></label></div>
    {!rounds.length ? <EmptyState compact description={state.legResults?.some(result => result.leg === leg) ? 'Tento leg nemá bodovací návštěvy. Výsledek mohl určit rozhoz.' : 'V tomto legu zatím není dokončené kolo.'} /> :
      <StatisticsTable label={`Průběh legu ${leg}`} className="data-table--visits">
        <thead><tr><th scope="col" className="numeric">Kolo</th>{state.players.map(player => <th scope="col" className="numeric" key={player.id}><PlayerName {...player} avatarSeed={player.id} avatarSize={24} /></th>)}</tr></thead>
        <tbody>{rounds.map(round => <tr key={round.number}><th scope="row" className="numeric">{round.number}</th>
          {state.players.map((_, p) => { const visit = round.visits.find(v => v.player === p); return <td className="numeric" key={p}>{visit
            ? <><strong className={visit.bust ? 'bust' : visit.checkout ? 'checkout-hit' : ''}>{visit.bust ? 'BUST' : visit.scored}</strong>
              {visit.checkout && <span className="sr-only"> · Zavřeno</span>}
              <span className="statistics-darts">{visit.darts.map(dartLabel).join(' ')}</span></> : '—'}</td>; })}</tr>)}</tbody>
      </StatisticsTable>}
  </section>;
}

export function CricketStatisticsContent({ state }: { state: CricketState }) {
  const noScore = state.settings.scoring === 'noScore', cutThroat = state.settings.scoring === 'cutThroat';
  return <>
    <p className="small">{cricketRulesLabel(state.settings)} · Statistiky patří pouze této kombinaci v aktuálním zápase.</p>
    <StatisticsTable label="Souhrn hráčů Cricket">
      <thead><tr><th scope="col">Hráč</th><th scope="col" className="numeric">Legy</th><th scope="col" className="numeric">Zásahy</th>{!noScore && <th scope="col" className="numeric">{cutThroat ? 'Obdržené body' : 'Body'}</th>}<th scope="col" className="numeric">Šipky</th><th scope="col" className="numeric">MPR</th></tr></thead>
      <tbody>{state.players.map((player, i) => { const totals = cricketTotals(state, i); return <tr key={player.id}>
        <th scope="row"><PlayerName {...player} avatarSeed={player.id} avatarSize={24} /></th><td className="numeric stat-value">{state.legsWon[i]}</td>
        <td className="numeric">{totals.marks}</td>{!noScore && <td className="numeric">{totals.points}</td>}<td className="numeric">{totals.darts}</td><td className="numeric stat-value">{decimal(totals.mpr)}</td>
      </tr>; })}</tbody>
    </StatisticsTable>
    <p className="small">MPR = průměr platných zásahů na tři šipky. {noScore ? 'Počítají se pouze zásahy potřebné k zavření čísel.' : 'Zásahy do čísel zavřených všemi hráči se nezapočítávají.'} Kolo potvrzené před třetí šipkou se počítá jako tři šipky; vítězné kolo podle skutečného počtu.{state.settings.variant === 'hidden' && ' Započítávají se i šipky při hledání čísel; MPR proto neporovnávejte s ostatními variantami.'}{cutThroat && ' Historie ukazuje celkový počet bodů rozdaných všem soupeřům; souhrn ukazuje body obdržené hráčem.'}</p>
    <section className="statistics-history" aria-label="Průběh hry Cricket"><h3>Průběh hry</h3>
      {state.history.length ? <StatisticsTable label="Průběh hry Cricket">
        <thead><tr><th scope="col" className="numeric">Leg / kolo</th><th scope="col">Hráč</th><th scope="col">Hody</th><th scope="col" className="numeric">Zásahy</th>{!noScore && <th scope="col" className="numeric">{cutThroat ? 'Rozdané body' : 'Body'}</th>}</tr></thead>
        <tbody>{state.history.map((visit, i) => <tr key={i}><th scope="row" className="numeric">{visit.leg} / {visit.round}</th>
          <td>{state.players[visit.player].name}</td><td className="statistics-darts">{visit.darts.map(dartLabel).join(' · ') || '—'}</td><td className="numeric">{visit.marks}</td>{!noScore && <td className="numeric stat-value">+{visit.scored}{cutThroat && visit.scored > 0 && <span className="statistics-darts">{visit.pointsByPlayer.flatMap((points, player) => points ? [`${state.players[player].name}: +${points}`] : []).join(' · ')}</span>}</td>}</tr>)}</tbody>
      </StatisticsTable> : <EmptyState compact description="Zatím nebylo dokončeno žádné kolo." />}
    </section>
  </>;
}

export function ShooterStatisticsContent({ state }: { state: ShooterState }) {
  return <>
    <p className="small">{shooterVariantText(state.settings)} · {shooterLengthText(state.settings)}</p>
    <StatisticsTable label="Souhrn hráčů Shooter">
      <thead><tr><th scope="col">Hráč</th><th scope="col" className="numeric">Body</th><th scope="col" className="numeric">Pokusy</th><th scope="col" className="numeric">Šipky</th><th scope="col" className="numeric">Úspěšnost</th></tr></thead>
      <tbody>{state.players.map((p, i) => <tr key={p.id}><th scope="row"><PlayerName {...p} avatarSeed={p.id} avatarSize={24} /></th>
        <td className="numeric stat-value">{state.points[i]}</td><td className="numeric">{state.attempts[i]}</td><td className="numeric">{state.dartsThrown[i]}</td>
        <td className="numeric stat-value">{state.attempts[i] ? Math.round(state.hitCounts[i] / state.attempts[i] * 100) : 0} %</td></tr>)}</tbody>
    </StatisticsTable>
    <p className="small">Pokusy zahrnují vypršení času a vynechané šipky. Úspěšnost = správné zásahy / všechny pokusy.</p>
    <section className="statistics-history" aria-label="Průběh hry Shooter"><h3>Průběh hry</h3>
      {state.history.length ? <StatisticsTable label="Průběh hry Shooter">
        <thead><tr><th scope="col" className="numeric">Kolo</th><th scope="col">Hráč</th><th scope="col">Cíle → hody</th><th scope="col" className="numeric">Body</th></tr></thead>
        <tbody>{state.history.map((visit, i) => <tr key={i}><th scope="row" className="numeric">{visit.round}</th><td>{state.players[visit.player].name}</td>
          <td className="statistics-darts">{visit.darts.map((dart, n) => `${shooterTargetLabel(visit.targets[n])} → ${shooterDartLabel(dart)}${state.settings.seconds === 'random' ? ` (${visit.timeLimits[n]} s)` : ''}`).join(' · ')}</td><td className="numeric stat-value">+{visit.points}</td></tr>)}</tbody>
      </StatisticsTable> : <EmptyState compact description="Zatím nebylo dokončeno žádné kolo." />}
    </section>
  </>;
}
