import { useEffect, useMemo, useRef, useState } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { usePlayers } from '../players/players.ts';
import PlayerName from '../components/PlayerName.tsx';
import StatisticsTable from '../components/StatisticsTable.tsx';
import SegmentedControl from '../components/SegmentedControl.tsx';
import InlineNotice from '../components/InlineNotice.tsx';
import DisclosureSection from '../components/DisclosureSection.tsx';
import { EmptyState, LoadingState } from '../components/ContentState.tsx';
import { StatsIcon } from '../components/Icons.tsx';
import { CricketStatisticsContent, ShooterStatisticsContent, X01StatisticsContent } from '../components/GameStatisticsContent.tsx';
import { deriveState, dartLabel } from '../game/x01.ts';
import { deriveCricket } from '../game/cricket.ts';
import { deriveShooter } from '../game/shooter.ts';
import { deriveKiller } from '../game/killer.ts';
import { KillerStatisticsContent } from '../components/KillerStatistics.tsx';
import { statisticsPeople } from '../statistics/people.ts';
import {filterModeMatches,modeRules,modeStatistics} from '../statistics/modeStatistics.ts';
import {excludedFromStatistics,currentReview} from '../statistics/archiveReview.ts';
import ModeProfile from '../components/ModeProfile.tsx';
import ArchiveReviewPanel from '../components/ArchiveReviewPanel.tsx';
import { START_SCORES } from '../game/startScores.ts';
import { archiveSessionId, backupArchive, importArchive, readArchive, readArchiveCatalog, readArchiveStatistics, readArchivedMatch, saveDownload } from '../statistics/archiveStore.ts';
import { modeLabels } from '../statistics/archiveModel.ts';
import type { ArchivedMatch, ArchiveMode, ArchiveSummary, ArchiveStatisticsMatch } from '../statistics/archiveModel.ts';
import { localDayKey, settingsLabel, x01AdditionalHistory, x01Statistics, x01HistoryMatches, filterX01Matches } from '../statistics/x01Statistics.ts';
import type { LegStatistics, X01Filters, X01Statistics } from '../statistics/x01Statistics.ts';
import { x01LegsCsv } from '../statistics/export.ts';
import '../statistics/statistics.css';

const number = (value: number | null | undefined, digits = 1) => value === null || value === undefined ? '—' : value.toLocaleString('cs-CZ', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const emptyStatistics = x01Statistics([], {playerId:''});
const pct = (value: number | null) => value === null ? '—' : `${number(value)} %`;
const date = (value: string) => new Date(value).toLocaleString('cs-CZ', { dateStyle: 'medium', timeStyle: 'short' });
const statusLabel = (m: ArchiveSummary) => m.status === 'completed' ? 'Dokončeno' : m.status === 'aborted' ? 'Ukončeno předčasně' : m.sessionId === archiveSessionId ? 'Rozehráno' : 'Nedokončeno v jiné relaci';
type Tab = 'overview' | 'trends' | 'records' | 'history';
type Period = 'all' | 'today' | '7' | '30' | 'year' | 'custom' | 'legs10' | 'legs50' | 'legs100';
function periodFilter(period: Period, from: string, to: string): Pick<X01Filters, 'from' | 'until' | 'lastLegs'> {
  if (period.startsWith('legs')) return { lastLegs: Number(period.slice(4)) };
  if (period === 'all') return {};
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const end = new Date(start); end.setDate(end.getDate() + 1);
  if (period === '7' || period === '30') start.setDate(start.getDate() - Number(period) + 1);
  if (period === 'year') start.setMonth(0, 1);
  if (period === 'custom') return { from: from ? new Date(`${from}T00:00:00`).toISOString() : undefined,
    until: to ? new Date(new Date(`${to}T00:00:00`).setDate(new Date(`${to}T00:00:00`).getDate() + 1)).toISOString() : undefined };
  return { from: start.toISOString(), until: end.toISOString() };
}
function Metric({ label, value, note }: { label: string; value: string; note?: string }) {
  return <div className="archive-metric card"><span>{label}</span><strong>{value}</strong>{note && <p>{note}</p>}</div>;
}

export default function StatisticsPage({ initialPlayerId }: { initialPlayerId?: string }) {
  const { players } = usePlayers();
  const [matches, setMatches] = useState<ArchiveSummary[]>([]), [loading, setLoading] = useState(true), [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0), [mode, setMode] = useState<ArchiveMode>('x01'), [tab, setTab] = useState<Tab>('overview');
  const [playerId, setPlayerId] = useState(initialPlayerId ?? ''), [startScore, setStartScore] = useState('all'), [out, setOut] = useState('all');
  const [period, setPeriod] = useState<Period>('all'), [from, setFrom] = useState(''), [to, setTo] = useState('');
  const [bots, setBots] = useState<X01Filters['bots']>('include'), [kind, setKind] = useState<X01Filters['kind']>('all'), [opponent, setOpponent] = useState('');
  const [maxRounds, setMaxRounds] = useState('all'), [finishers, setFinishers] = useState('all'), [historyStatus, setHistoryStatus] = useState('all');
  const [selected, setSelected] = useState<{ match: ArchivedMatch; leg?: number }>(), [backup, setBackup] = useState(''), [busy, setBusy] = useState(false);
  const [path, setPath] = useState(''), [profileRules,setProfileRules]=useState('');
  const [importResult, setImportResult] = useState(''), [compareId, setCompareId] = useState('');
  useEffect(() => {
    const controller=new AbortController(); let active = true; setLoading(true); setError('');
    void readArchiveCatalog(controller.signal).then(rows => { if (active) setMatches(rows); }, e => { if (active) setError(String(e)); }).finally(() => { if (active) setLoading(false); });
    if (isTauri()) void invoke<{ path: string }>('archive_info').then(info => { if (active) setPath(info.path); }).catch(() => {});
    return () => { active = false; controller.abort(); };
  }, [refresh]);
  const people = useMemo(() => statisticsPeople(matches,players), [matches, players]);
  const clearFilters = () => { setStartScore('all'); setOut('all'); setPeriod('all'); setFrom(''); setTo(''); setBots('include'); setKind('all'); setOpponent(''); setMaxRounds('all'); setFinishers('all'); setHistoryStatus('all'); setCompareId(''); setProfileRules(''); };
  const chosenId = people.some(p => p.id === playerId) ? playerId : matches.find(m => m.replay.mode === mode)?.replay.game.players.find(p => !p.bot)?.id ?? people.find(p => !p.bot)?.id ?? people[0]?.id ?? '';
  const chosen = people.find(p => p.id === chosenId);
  const range = useMemo(() => periodFilter(period, from, to), [period, from, to, refresh]);
  const filters: X01Filters = useMemo(() => ({ playerId: chosenId, startScore: startScore === 'all' ? undefined : Number(startScore), doubleOut: out === 'all' ? undefined : out === 'double',
    bots, kind, opponentId: opponent || undefined, maxRounds: maxRounds === 'all' ? undefined : Number(maxRounds), minFinishers: finishers === 'all' ? undefined : Number(finishers), ...range }), [chosenId,startScore,out,bots,kind,opponent,maxRounds,finishers,range]);
  const [statisticRows,setStatisticRows]=useState<ArchiveStatisticsMatch[]>([]),[statisticsLoading,setStatisticsLoading]=useState(true);
  const needsStatistics=tab!=='history';
  const queryFrom=mode==='x01'&&range.from&&range.until?new Date(Date.parse(range.from)-(Date.parse(range.until)-Date.parse(range.from))).toISOString():range.from;
  useEffect(()=>{
    const controller=new AbortController();
    if(!needsStatistics){setStatisticsLoading(false);return;}
    if(loading)return;
    setStatisticsLoading(true);setStatisticRows([]);
    if(!chosenId){setStatisticsLoading(false);return;}
    void readArchiveStatistics({mode,playerIds:[chosenId,...(mode==='x01'&&compareId?[compareId]:[])],from:queryFrom,until:range.until},controller.signal)
      .then(rows=>{if(!controller.signal.aborted)setStatisticRows(rows);}).catch(e=>{if(!controller.signal.aborted)setError(String(e));}).finally(()=>{if(!controller.signal.aborted)setStatisticsLoading(false);});
    return ()=>controller.abort();
  },[mode,chosenId,compareId,queryFrom,range.until,refresh,needsStatistics,loading]);
  const filterSummary = [startScore === 'all' ? 'Všechna skóre' : startScore, out === 'all' ? 'Všechny způsoby zavírání' : out === 'double' ? 'Double Out' : 'Single Out',
    kind === 'all' ? 'Zápasy i trénink' : kind === 'solo' ? 'Samostatný trénink' : 'Více hráčů',
    bots === 'include' ? 'Včetně botů' : bots === 'exclude' ? 'Bez botů' : 'Pouze hry s boty',
    opponent ? `Soupeř: ${people.find(p => p.id === opponent)?.name ?? opponent}` : '',
    maxRounds === 'all' ? '' : maxRounds === '0' ? 'Bez limitu kol' : `Max. ${maxRounds} kol`,
    finishers === 'all' ? '' : `Dohrávající: ${finishers}`].filter(Boolean).join(' · ');
  const stats = useMemo(() => mode==='x01' && tab!=='history' ? x01Statistics(statisticRows, filters) : emptyStatistics, [statisticRows,filters,mode,needsStatistics]);
  const compareStats = useMemo(() => mode==='x01' && tab==='overview' && compareId && compareId !== chosenId ? x01Statistics(statisticRows, { ...filters, playerId: compareId, opponentId: undefined }) : undefined,[statisticRows,filters,mode,tab,compareId,chosenId]);
  const previous = useMemo(() => mode!=='x01' || !['overview','trends'].includes(tab) ? undefined : range.lastLegs ? x01Statistics(statisticRows, filters, range.lastLegs) : range.from && range.until
    ? x01Statistics(statisticRows, { ...filters, until: range.from, from: new Date(Date.parse(range.from) - (Date.parse(range.until) - Date.parse(range.from))).toISOString() }) : undefined,[statisticRows,filters,mode,tab,range]);
  const modeFilters=useMemo(()=>({playerId:chosenId,from:range.from,until:range.until,bots,kind,opponentId:opponent||undefined,rules:profileRules||undefined}),[chosenId,range,bots,kind,opponent,profileRules]);
  const modeStats=useMemo(()=>mode==='x01'||tab==='history'?undefined:modeStatistics(statisticRows,mode,modeFilters),[statisticRows,mode,tab,modeFilters]);
  const history = useMemo(()=>(mode === 'x01' ? x01HistoryMatches(matches,filters) : filterModeMatches(matches,mode,modeFilters,true))
    .filter(m => historyStatus === 'all' || (historyStatus === 'completed' ? m.status === 'completed' : m.status !== 'completed')),[matches,mode,filters,modeFilters,historyStatus]);
  const detailRequest=useRef<AbortController>(undefined);
  useEffect(()=>{detailRequest.current?.abort();return ()=>detailRequest.current?.abort();},[mode,chosenId,filters,refresh]);
  const open = (match: ArchiveSummary, leg?: number) => {
    detailRequest.current?.abort();const controller=new AbortController();detailRequest.current=controller;
    setError('');void readArchivedMatch(match.id,controller.signal).then(full=>{if(!controller.signal.aborted)setSelected({match:full,leg});}).catch(e=>{if(!controller.signal.aborted)setError(String(e));});
  };
  const exportRows = async () => {
    setBusy(true); setError('');
    try { const rows = await readArchive(); saveDownload(`sipky-historie-${localDayKey(new Date().toISOString())}.json`, JSON.stringify({ format: 'sipky-archive', version: 1, exportedAt: new Date().toISOString(), matches: rows }, null, 2)); }
    catch (e) { setError(String(e)); } finally { setBusy(false); }
  };
  return <div className="page archive-page compact-controls form-controls">
    <div className="page-heading"><div><h1>Statistiky</h1><p>Výsledky, osobní rekordy a historie hráčů.</p></div>
      <div className="archive-actions"><button className="ui-button secondary" onClick={() => { setSelected(undefined); setRefresh(n => n + 1); }} disabled={loading}>Obnovit</button><button className="ui-button text-button" onClick={clearFilters}>Zrušit filtry</button></div></div>
    {!isTauri() && <InlineNotice>Vývojový náhled má vlastní historii v tomto prohlížeči. Historie Windows aplikace je uložená samostatně.</InlineNotice>}
    {error && <InlineNotice tone="error">Statistiky nelze spolehlivě načíst nebo uložit: {error}<button className="ui-button" onClick={() => setRefresh(n => n + 1)}>Zkusit znovu</button></InlineNotice>}
    <div className="archive-tools"><label>Hráč<select value={chosenId} onChange={e => { setPlayerId(e.target.value); setSelected(undefined); setOpponent(''); setProfileRules(''); }} disabled={!people.length}>
      {!people.length && <option value="">Zatím žádní hráči</option>}{people.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
      <label>Hra<select value={mode} onChange={e => { setMode(e.target.value as ArchiveMode); setProfileRules(''); setOpponent(''); setTab('overview'); setSelected(undefined); if (period.startsWith('legs')) setPeriod('all'); }}>{Object.entries(modeLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
      <label>Období<select value={period} onChange={e => setPeriod(e.target.value as Period)}>
        <option value="all">Celkem</option><option value="today">Dnes</option><option value="7">Posledních 7 dní</option><option value="30">Posledních 30 dní</option><option value="year">Tento rok</option><option value="custom">Vlastní období</option>
        {mode === 'x01' && [10, 50, 100].map(n => <option key={n} value={`legs${n}`}>Posledních {n} legů</option>)}</select></label>
      {period === 'custom' && <><label>Od<input type="date" value={from} max={to || undefined} onChange={e => setFrom(e.target.value)} /></label><label>Do<input type="date" value={to} min={from || undefined} onChange={e => setTo(e.target.value)} /></label></>}

    </div>

    {mode === 'x01' && <DisclosureSection title="Filtry X01" overview={filterSummary} className="archive-filters card" bodyClassName="archive-tools">
      <label>Počáteční skóre<select value={startScore} onChange={e => setStartScore(e.target.value)}><option value="all">Všechna skóre</option>{START_SCORES.map(n => <option key={n}>{n}</option>)}</select></label>
      <label>Zavírání<select value={out} onChange={e => setOut(e.target.value)}><option value="double">Double Out</option><option value="single">Single Out</option><option value="all">Všechny způsoby</option></select></label>
      <label>Typ hry<select value={kind} onChange={e => setKind(e.target.value as X01Filters['kind'])}><option value="all">Zápasy i trénink</option><option value="competitive">Více hráčů</option><option value="solo">Samostatný trénink</option></select></label>
      <label>Boti<select value={bots} onChange={e => setBots(e.target.value as X01Filters['bots'])}><option value="include">Zahrnout hry s boty</option><option value="exclude">Pouze bez botů</option><option value="only">Pouze hry s boty</option></select></label>
      <label>Soupeř<select value={opponent} onChange={e => setOpponent(e.target.value)}><option value="">Všichni soupeři</option>{people.filter(p => p.id !== chosenId).map(p => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
      <label>Limit kol<select value={maxRounds} onChange={e => setMaxRounds(e.target.value)}><option value="all">Všechny limity</option><option value="0">Bez limitu</option>{[...new Set(matches.filter(m => m.replay.mode === 'x01').map(m => (m.replay.game.settings as { maxRounds?: number }).maxRounds ?? 0))].filter(n => n > 0).sort((a, b) => a - b).map(n => <option key={n} value={n}>{n} kol</option>)}</select></label>
      <label>Dohrávající<select value={finishers} onChange={e => setFinishers(e.target.value)}><option value="all">Všechny varianty</option>{[1, 2, 3, 4, 5, 6, 7].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
    </DisclosureSection>}
    {mode!=='x01'&&<div className="archive-tools"><label>Pravidla<select value={profileRules} onChange={e=>setProfileRules(e.target.value)}><option value="">Všechny varianty</option>{[...new Map(matches.filter(m=>m.replay.mode===mode&&m.replay.game.players.some(p=>p.id===chosenId)).map(m=>{const r=modeRules(m);return [r.key,r] as const;})).values()].map(r=><option key={r.key} value={r.key}>{r.label}</option>)}</select></label>
      <label>Boti<select value={bots} onChange={e=>setBots(e.target.value as X01Filters['bots'])}><option value="include">Včetně botů</option><option value="exclude">Bez botů</option><option value="only">Pouze s boty</option></select></label>
      <label>Typ hry<select value={kind} onChange={e=>setKind(e.target.value as X01Filters['kind'])}><option value="all">Zápasy i trénink</option><option value="solo">Samostatný trénink</option><option value="competitive">Více hráčů</option></select></label></div>}
    {loading || statisticsLoading && tab!=='history' ? <LoadingState>Načítám historii her…</LoadingState> : !chosen ? <EmptyState icon={<StatsIcon />} description="Přidejte hráče a odehrajte první hru. Výsledky se budou ukládat automaticky." /> : <>
      <div className="archive-player"><PlayerName {...chosen} avatarSeed={chosen.id} avatarSize={36} /></div>
      {mode === 'x01' ? <>
        <SegmentedControl label="Přehled statistik" variant="underline" value={tab} onChange={setTab} options={[{ value: 'overview', label: 'Přehled' }, { value: 'trends', label: 'Vývoj' }, { value: 'records', label: 'Rekordy' }, { value: 'history', label: 'Historie' }]} />
        {stats.mixedRules && <InlineNotice>Výběr obsahuje různá pravidla. Pro srovnatelné rekordy zvolte stejné skóre, zavírání, limit kol a počet dohrávajících.</InlineNotice>}
        {tab === 'overview' && <X01Overview stats={stats} previous={previous} open={open} />}
        {tab === 'overview' && <section className="archive-section"><h2>Porovnat hráče</h2><div className="archive-tools"><label>Druhý hráč<select value={compareId} onChange={e => setCompareId(e.target.value)}><option value="">Vyberte hráče</option>{people.filter(p => p.id !== chosenId).map(p => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label></div>
          {compareStats && <><p>Stejné filtry pravidel a období. U druhého hráče se nepoužívá filtr soupeře; počet odehraných her se může lišit.</p><StatisticsTable label="Porovnání hráčů X01"><thead><tr><th>Hráč</th><th className="numeric">Legy</th><th className="numeric">Průměr na 3</th><th className="numeric">Prvních 9</th><th className="numeric">Zavírání</th><th className="numeric">Výhry zápasů</th></tr></thead><tbody>{[{ name: chosen.name, stats }, { name: people.find(p => p.id === compareId)?.name, stats: compareStats }].map((r, i) => <tr key={i}><th scope="row">{r.name}</th><td className="numeric">{r.stats.legs.length}</td><td className="numeric stat-value">{number(r.stats.average)}</td><td className="numeric">{number(r.stats.first9)}</td><td className="numeric">{pct(r.stats.checkoutPercent)}</td><td className="numeric">{r.stats.matchWins} / {r.stats.matchCount}</td></tr>)}</tbody></StatisticsTable></>}
        </section>}
        {tab === 'trends' && <X01Trends stats={stats} previous={previous} />}
        {tab === 'records' && <X01Records stats={stats} open={open} />}
        {tab === 'history' && <History matches={history} playerId={chosenId} open={open} status={historyStatus} onStatus={setHistoryStatus} />}
        <DisclosureSection title="Jak se statistiky počítají" className="archive-method card"><p>Výkonové statistiky používají dokončené legy včetně legů z nekonečných či předčasně ukončených her. Bilance zápasů zahrnuje jen dokončené hry více hráčů. Samostatný trénink nevytváří soutěžní výhry. Aktivita zahrnuje také evidované hody z nedokončených legů; ruční vstup není důkaz fyzického hodu.</p>
          <p>Průměr na tři = uznané body / započtené šipky × 3. BUST má nula bodů a nezavírací potvrzené kolo tři započtené šipky; zavírací kolo skutečný počet. Dlouhodobý průměr je vážený podle šipek. Prvních devět znamená první tři vlastní návštěvy. Nejlepší a nejhorší leg vyžaduje vlastní zavření. Rozhoz je oddělený.</p>
          <p>U Double Out je příležitostí na zavření evidovaná šipka se zůstatkem 2, 4, …, 40 nebo 50 před hodem. Není to údaj o zamýšleném cíli. Pro Single Out ani smíšené zavírání se toto procento nezobrazuje. Náhozy 60+ / 100+ / 140+ / 170+ se překrývají, histogram nikoli.</p>
          <p>Datum a den vývoje odpovídají začátku zápasu. Starší hry odehrané před zavedením archivu nejsou automaticky doplněné. Rekordy nemíchejte mezi odlišnými pravidly. Vzájemná bilance u více hráčů ukazuje vaše výhry a výhry daného soupeře; zvítězit mohl také někdo další.</p></DisclosureSection>
      </> : <>
        <SegmentedControl label="Přehled statistik" variant="underline" value={tab==='history'?'history':'overview'} onChange={setTab} options={[{value:'overview',label:'Přehled'},{value:'history',label:'Historie'}]} />
        {tab==='history'?<History matches={history} playerId={chosenId} open={open} status={historyStatus} onStatus={setHistoryStatus}/>:modeStats&&<ModeProfile stats={modeStats} mode={mode}/>}
      </>}
      {selected && <MatchDetails key={`${selected.match.id}:${selected.leg ?? ''}`} {...selected} onReviewed={()=>{detailRequest.current?.abort();const controller=new AbortController();detailRequest.current=controller;void readArchivedMatch(selected.match.id,controller.signal).then(match=>{setSelected({match,leg:selected.leg});setRefresh(n=>n+1);}).catch(e=>{if(!controller.signal.aborted)setError(String(e));});}} close={() => {detailRequest.current?.abort();setSelected(undefined);}} />}
    </>}
    <section className="archive-data card"><h2>Historie a zálohy</h2><p>Archiv zůstává zachovaný při aktualizaci aplikace. JSON export obsahuje úplnou historii všech čtyř her.</p>
      {path && <p className="archive-path">Databáze: <code>{path}</code></p>}
      {matches.length > 0 && <p>První uložený zápas: {date(matches.reduce((a, b) => a.startedAt < b.startedAt ? a : b).startedAt)}.</p>}
      <div className="archive-actions"><button className="ui-button secondary" onClick={() => { void exportRows(); }} disabled={busy || loading}>Exportovat historii</button>
        {mode === 'x01' && <button className="ui-button secondary" disabled={busy || loading || statisticsLoading && needsStatistics || !filterX01Matches(matches,filters).some(m=>m.projection.legs.length)} onClick={() => {setBusy(true);setError('');void (tab==='history'?readArchiveStatistics({mode:'x01',playerIds:[chosenId],from:range.from,until:range.until}).then(rows=>x01Statistics(rows,filters)):Promise.resolve(stats)).then(value=>saveDownload('sipky-x01-legy.csv',x01LegsCsv(value),'text/csv;charset=utf-8')).catch(e=>setError(String(e))).finally(()=>setBusy(false));}} >Exportovat vybrané legy CSV</button>}
        {isTauri() && <><button className="ui-button secondary" disabled={busy || loading} onClick={() => { setBusy(true); setError(''); void backupArchive().then(setBackup).catch(e => setError(String(e))).finally(() => setBusy(false)); }}>Vytvořit zálohu SQLite</button>
          <label className="ui-button secondary archive-import">Obnovit z JSON<input type="file" accept="application/json,.json" disabled={busy || loading} onChange={event => {
            const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
            if (file.size > 128 * 1024 * 1024) { setError('Import je příliš velký (nejvýše 128 MiB).'); return; }
            setBusy(true); setError(''); setImportResult('');
            void file.text().then(importArchive).then(count => { setImportResult(`Historie obnovená: ${count} záznamů. Existující zápasy zůstaly zachované; shodné záznamy se neduplikují.`); setRefresh(n => n + 1); }).catch(e => setError(String(e))).finally(() => setBusy(false));
          }} /></label></>}</div>
      {backup && <InlineNotice tone="success">Záloha uložená: {backup}</InlineNotice>}
      {importResult && <InlineNotice tone="success">{importResult}</InlineNotice>}
      {isTauri() && <p>Obnova z JSON slučuje historii a před změnou vytvoří zálohu současné databáze. SQLite záloha je úplná kopie pro obnovu dat při zavřené aplikaci.</p>}
    </section>
  </div>;
}

function X01Overview({ stats: s, previous, open }: { stats: X01Statistics; previous?: X01Statistics; open: (m: ArchiveSummary, leg?: number) => void }) {
  return <section className="archive-section"><div className="archive-metrics">
    <Metric label="Průměr na tři" value={number(s.average)} note={previous ? `Předchozí výběr: ${number(previous.average)}` : `${s.legs.length} dokončených legů`} />
    <Metric label="Prvních devět" value={number(s.first9)} /><Metric label="Vyhrané zápasy" value={`${s.matchWins} / ${s.matchCount}`} note={pct(s.winPercent)} />
    <Metric label="Vyhrané legy" value={`${s.legsWon} / ${s.legs.length}`} note={pct(s.legWinPercent)} />
    <Metric label="Nejlepší leg" value={s.bestLeg ? `${s.bestLeg.darts} šipek` : '—'} /><Metric label="Nejvyšší zavření" value={number(s.highestCheckout, 0)} />
    <Metric label="Příležitosti na zavření" value={pct(s.checkoutPercent)} note={`${s.checkouts} zavření · ${s.checkoutOpportunities} příležitostí Double Out`} />
    <Metric label="Náhozy 180" value={number(s.highScores.find(h => h.threshold === 180)?.count, 0)} />
  </div>
    {!s.legs.length && <EmptyState compact description="Pro zvolené filtry zatím není dokončený žádný leg. Zkuste Zrušit filtry; jiné skóre či období může výsledky skrývat. Rozehrané a ukončené hry najdete v Historii." />}
    <div className="archive-two-columns"><div className="archive-panel card"><h2>Hra a aktivita</h2><dl className="archive-values">
      <dt>Prohrané zápasy</dt><dd>{s.matchLosses}</dd><dt>Samostatné tréninky</dt><dd>{s.soloGames}</dd><dt>Nedokončené zápasy</dt><dd>{s.incompleteMatches}</dd><dt>Herní dny</dt><dd>{s.days}</dd>
      <dt>Evidované hody · všechny stavy</dt><dd>{number(s.recordedDarts, 0)}</dd><dt>Započtené šipky · dokončené legy</dt><dd>{number(s.countedDarts, 0)}</dd><dt>Uznané body · dokončené legy</dt><dd>{number(s.points, 0)}</dd><dt>Průměr na jednu šipku</dt><dd>{number(s.ppd, 2)}</dd>
      <dt>BUST</dt><dd>{s.busts} · {pct(s.bustPercent)}</dd><dt>Nulové návštěvy</dt><dd>{s.zeroVisits}</dd><dt>Minutí / odražené šipky</dt><dd>{s.misses}</dd></dl></div>
      <div className="archive-panel card"><h2>Zavírání</h2><dl className="archive-values"><dt>Počet vlastních zavření</dt><dd>{s.checkouts}</dd><dt>Průměrné zavření</dt><dd>{number(s.averageCheckout)}</dd>
        <dt>Zavření 100+</dt><dd>{s.checkouts100}</dd>{s.checkoutDarts.map(r => <div className="archive-dl-row" key={r.darts}><dt>Zavření {r.darts} {r.darts === 1 ? 'šipkou' : 'šipkami'}</dt><dd>{r.count}</dd></div>)}
        <dt>Průměr šipek do zavření</dt><dd>{number(s.averageClosingDarts)}</dd><dt>Medián šipek do zavření</dt><dd>{number(s.medianClosingDarts)}</dd></dl></div></div>
    <h2>Náhozy</h2><StatisticsTable label="Četnost náhozů"><thead><tr><th>Nához</th><th className="numeric">Počet</th><th className="numeric">Na leg</th><th className="numeric">Na 100 návštěv</th></tr></thead><tbody>{s.highScores.map(r => <tr key={r.threshold}><th scope="row">{r.threshold}{r.threshold < 180 ? '+' : ''}</th><td className="numeric">{r.count}</td><td className="numeric">{number(r.perLeg, 2)}</td><td className="numeric">{number(r.per100Visits)}</td></tr>)}</tbody></StatisticsTable>
    <ScoreBands stats={s} />
    <h2>Soupeři</h2>{s.opponents.length ? <StatisticsTable label="Vzájemná bilance"><thead><tr><th>Soupeř</th><th className="numeric">Zápasy</th><th className="numeric">Moje výhry</th><th className="numeric">Výhry soupeře</th><th className="numeric">Moje legy</th><th className="numeric">Můj průměr</th></tr></thead><tbody>{s.opponents.map(r => <tr key={r.id}><th scope="row">{r.name}{r.bot ? ' · bot' : ''}</th><td className="numeric">{r.matches}</td><td className="numeric">{r.wins}</td><td className="numeric">{r.losses}</td><td className="numeric">{r.legsWon} / {r.legs}</td><td className="numeric">{number(r.average)}</td></tr>)}</tbody></StatisticsTable> : <EmptyState compact description="Pro tento výběr nejsou zaznamenaní soupeři." />}
    <h2>Poslední dokončené legy</h2><LegTable rows={s.legs.slice(0, 10)} open={open} />
    <h2>Zaznamenané zásahy podle segmentů</h2>{s.segments.length ? <div className="archive-segments">{s.segments.map(r => <span key={r.label}>{r.label}<strong>{r.count}</strong></span>)}</div> : <p>Zatím bez zásahů.</p>}
  </section>;
}
function ScoreBands({ stats }: { stats: X01Statistics }) {
  const max = Math.max(1, ...stats.bands.map(r => r.count));
  return <div className="archive-panel card"><h3>Rozložení náhozů</h3><div className="archive-bands">{stats.bands.map(r => <div key={r.label}><span>{r.label}</span><meter min={0} max={max} value={r.count} aria-label={`Nához ${r.label}: ${r.count}`} /><strong>{r.count}</strong></div>)}</div></div>;
}
function X01Trends({ stats: s, previous }: { stats: X01Statistics; previous?: X01Statistics }) {
  const rows = s.trends, values = rows.map(r => r.average ?? 0), max = Math.max(1, ...values), points = values.map((v, i) => `${rows.length < 2 ? 300 : 20 + i / (rows.length - 1) * 560},${175 - v / max * 145}`).join(' ');
  return <section className="archive-section"><h2>Vývoj průměru</h2>{previous && <div className="archive-metrics"><Metric label="Vybrané období" value={number(s.average)} note={`${s.legs.length} legů`} /><Metric label="Předchozí období" value={number(previous.average)} note={`${previous.legs.length} legů`} /><Metric label="Změna průměru" value={s.average !== null && previous.average !== null ? `${s.average - previous.average >= 0 ? '+' : ''}${number(s.average - previous.average)}` : '—'} /></div>}
    {!rows.length ? <EmptyState compact description="Vývoj se objeví po dokončení prvního legu." /> : <>
      <svg className="archive-chart card" viewBox="0 0 600 210" role="img" aria-label="Vývoj váženého průměru na tři šipky. Přesná data jsou v tabulce pod grafem."><title>Průměr na tři podle dne zahájení zápasu</title>
        <line x1="20" y1="175" x2="580" y2="175" stroke="var(--line)" /><polyline points={points} fill="none" stroke="var(--accent)" strokeWidth="3" />
        {rows.map((r, i) => <circle key={r.day} cx={rows.length < 2 ? 300 : 20 + i / (rows.length - 1) * 560} cy={175 - (r.average ?? 0) / max * 145} r="4" fill="var(--accent)"><title>{r.day}: {number(r.average)} · {r.legs} legů</title></circle>)}
        <text x="20" y="200" fill="currentColor" fontSize="14">{rows[0].day}</text><text x="580" y="200" fill="currentColor" fontSize="14" textAnchor="end">{rows.at(-1)!.day}</text></svg>
      <StatisticsTable label="Denní vývoj X01"><thead><tr><th>Den</th><th className="numeric">Legy</th><th className="numeric">Průměr na 3</th><th className="numeric">Prvních 9</th><th className="numeric">Zavírání</th></tr></thead><tbody>{[...rows].reverse().map(r => <tr key={r.day}><th scope="row">{new Date(`${r.day}T12:00:00`).toLocaleDateString('cs-CZ')}</th><td className="numeric">{r.legs}</td><td className="numeric stat-value">{number(r.average)}</td><td className="numeric">{number(r.first9)}</td><td className="numeric">{pct(r.checkoutPercent)}</td></tr>)}</tbody></StatisticsTable></>}
  </section>;
}
function LegTable({ rows, open }: { rows: LegStatistics[]; open: (m: ArchiveSummary, leg?: number) => void }) {
  return rows.length ? <StatisticsTable label="Legy X01"><thead><tr><th>Datum / pravidla</th><th className="numeric">Leg</th><th className="numeric">Šipky</th><th className="numeric">Průměr na 3</th><th>Výsledek</th><th>Průběh</th></tr></thead><tbody>{rows.map(l => <tr key={`${l.match.id}:${l.leg}`}><th scope="row">{date(l.match.startedAt)}<span className="archive-table-note">{settingsLabel(l.match)}</span></th><td className="numeric">{l.leg}</td><td className="numeric">{l.darts}</td><td className="numeric stat-value">{number(l.average)}</td><td>{l.won ? 'Výhra' : 'Bez výhry'}{l.byBullOff ? ' · rozhoz v legu' : ''}{!l.closingVisit ? ` · zbývá ${l.visits.at(-1)?.remaining ?? (l.match.replay.game.settings as { startScore: number }).startScore}` : ' · zavřeno'}</td><td><button className="text-button" onClick={() => open(l.match, l.leg)}>Podrobnosti</button></td></tr>)}</tbody></StatisticsTable> : <EmptyState compact description="Pro zvolené filtry zatím nejsou dokončené legy." />;
}
function X01Records({ stats: s, open }: { stats: X01Statistics; open: (m: ArchiveSummary, leg?: number) => void }) {
  const records = [{ label: 'Nejlepší zavřený leg', leg: s.bestLeg, value: s.bestLeg ? `${s.bestLeg.darts} šipek` : '—' },
    { label: 'Nejhorší zavřený leg', leg: s.worstLeg, value: s.worstLeg ? `${s.worstLeg.darts} šipek` : '—' },
    { label: 'Nejlepší legový průměr', leg: s.bestAverage, value: number(s.bestAverage?.average) }, { label: 'Nejslabší legový průměr', leg: s.worstAverage, value: number(s.worstAverage?.average) }];
  const highestFinish = [...s.legs].filter(l => l.closingVisit).sort((a, b) => b.closingVisit!.points - a.closingVisit!.points)[0];
  const highestVisitLeg = [...s.legs].sort((a, b) => Math.max(0, ...b.visits.map(v => v.points)) - Math.max(0, ...a.visits.map(v => v.points)))[0];
  return <section className="archive-section"><div className="archive-records">{records.map(r => <div className="archive-panel card" key={r.label}><h3>{r.label}</h3><strong className="archive-record-value">{r.value}</strong>{r.leg && <button className="text-button" onClick={() => open(r.leg!.match, r.leg!.leg)}>Podrobnosti</button>}</div>)}
    <div className="archive-panel card"><h3>Nejvyšší zavření</h3><strong className="archive-record-value">{number(s.highestCheckout, 0)}</strong>{highestFinish && <><p>{highestFinish.closingVisit!.darts.map(dartLabel).join(' · ')}</p><button className="text-button" onClick={() => open(highestFinish.match, highestFinish.leg)}>Podrobnosti</button></>}</div>
    <div className="archive-panel card"><h3>Nejvyšší nához</h3><strong className="archive-record-value">{number(s.highestVisit, 0)}</strong>{highestVisitLeg && <button className="text-button" onClick={() => open(highestVisitLeg.match, highestVisitLeg.leg)}>Podrobnosti</button>}</div></div>
    <h2>Nejlepší zavřené legy</h2><LegTable rows={s.topLegs} open={open} /></section>;
}
function History({ matches, playerId, open, status, onStatus }: { matches: ArchiveSummary[]; playerId: string; open: (m: ArchiveSummary) => void; status: string; onStatus: (value: string) => void }) {
  const [page, setPage] = useState(0), size = 25, max = Math.max(0, Math.ceil(matches.length / size) - 1), current = Math.min(page, max);
  return <section className="archive-section"><div className="archive-tools"><label>Stav hry<select value={status} onChange={e => { onStatus(e.target.value); setPage(0); }}><option value="all">Všechny hry</option><option value="completed">Dokončené</option><option value="incomplete">Nedokončené</option></select></label><p>{matches.length} zápasů</p></div>
    {!matches.length ? <EmptyState compact description="Pro zvolené filtry zatím není uložená žádná hra." /> : <><StatisticsTable label="Historie zápasů"><thead><tr><th>Datum</th><th>Hráči / pravidla</th><th>Výsledek</th><th>Průběh</th></tr></thead><tbody>{matches.slice(current * size, (current + 1) * size).map(m => {
      const index = m.replay.game.players.findIndex(p => p.id === playerId), solo = m.replay.game.players.length === 1;
      return <tr key={m.id}><th scope="row">{date(m.startedAt)}</th><td>{m.replay.game.players.map(p => p.name).join(' · ')}<span className="archive-table-note">{modeLabels[m.replay.mode]} {settingsLabel(m)}</span></td><td>{statusLabel(m)}{excludedFromStatistics(m)&&<span className="archive-table-note">Vyřazeno z výkonnosti: {currentReview(m)?.reason}</span>}{m.status === 'completed' ? solo ? ' · trénink' : m.projection.winners.includes(index) ? m.projection.winners.length > 1 ? ' · sdílená výhra' : ' · výhra' : ' · bez výhry' : ''}</td><td><button className="text-button" onClick={() => open(m)}>Podrobnosti</button></td></tr>;
    })}</tbody></StatisticsTable><div className="archive-pagination"><button className="ui-button secondary" disabled={!current} onClick={() => setPage(current - 1)}>Předchozí</button><span>{current + 1} / {max + 1}</span><button className="ui-button secondary" disabled={current >= max} onClick={() => setPage(current + 1)}>Další</button></div></>}
  </section>;
}
function MatchDetails({ match: m, leg, close,onReviewed }: { match: ArchivedMatch; leg?: number; close: () => void;onReviewed:()=>void }) {
  const ref = useRef<HTMLElement>(null);
  const additional = useMemo(() => m.replay.mode === 'x01' ? x01AdditionalHistory(m.replay.game) : [], [m]);
  useEffect(() => { ref.current?.focus({ preventScroll: true }); ref.current?.scrollIntoView({ behavior: 'instant', block: 'start' }); }, []);
  return <section className="archive-detail card" aria-label="Podrobnosti uloženého zápasu" tabIndex={-1} ref={ref}>
    <div className="page-heading"><div><h2>{modeLabels[m.replay.mode]} · {date(m.startedAt)}{leg ? ` · leg ${leg}` : ''}</h2><p>{statusLabel(m)} · {settingsLabel(m)}</p></div><button className="ui-button secondary" onClick={close}>Zavřít podrobnosti</button></div>
    <ArchiveReviewPanel match={m} onSaved={onReviewed}/>
    {additional.length > 0 && <><h3>Rozhozy a rozhodnutí</h3><StatisticsTable label="Rozhozy uloženého zápasu"><thead><tr><th className="numeric">Leg</th><th>Hráč</th><th>Průběh</th></tr></thead><tbody>{additional.filter(r => !leg || r.leg === leg).map((r, i) => <tr key={i}><th scope="row" className="numeric">{r.leg}</th><td>{r.player}</td><td>{r.text}</td></tr>)}</tbody></StatisticsTable></>}
    {m.replay.mode === 'x01' ? <X01StatisticsContent state={deriveState(m.replay.game)} initialLeg={leg} /> : m.replay.mode === 'cricket' ? <CricketStatisticsContent state={deriveCricket(m.replay.game)} /> : m.replay.mode === 'shooter' ? <ShooterStatisticsContent state={deriveShooter(m.replay.game)} /> : <KillerStatisticsContent state={deriveKiller(m.replay.game)} />}
  </section>;
}
