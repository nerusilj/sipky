import { useEffect, useState } from 'react';
import { KILLER_VARIANTS, DEFAULT_KILLER_SETTINGS } from '../game/killer.ts';
import type { KillerSettings, KillerState } from '../game/killer.ts';
import { KILLER_VARIANT_LABELS, killerLivesText, killerRulesDescription, killerScore, parseKillerSetup } from '../game/killerPresentation.ts';
import { endKiller, enterKillerDart, nextKillerPlayer, rematchKiller, replaceKillerDart, startKiller, undoKillerDart, useKiller } from '../game/killerStore.ts';
import type { Dart } from '../game/x01.ts';
import { legCount, legsText } from '../game/x01Presentation.ts';
import { availableGamePlayers } from '../game/bots.ts';
import { loadLastSetup } from '../game/lastSetup.ts';
import { rememberLastPlayedMode } from '../game/lastPlayed.ts';
import { shuffle } from '../game/order.ts';
import { usePlayers } from '../players/players.ts';
import { useBoardVisible } from '../settings.ts';
import SegmentedControl from '../components/SegmentedControl.tsx';
import SetupPlayersPanel from '../components/SetupPlayersPanel.tsx';
import DisclosureSection from '../components/DisclosureSection.tsx';
import PlayerName from '../components/PlayerName.tsx';
import GamePlayerDialog from '../components/GamePlayerDialog.tsx';
import GameToolbar from '../components/GameToolbar.tsx';
import type { GameToolbarActions } from '../components/GameToolbar.tsx';
import GameControls from '../components/GameControls.tsx';
import ThrowKeypad from '../components/ThrowKeypad.tsx';
import Dartboard from '../components/Dartboard.tsx';
import ConfirmLeaveDialog from '../components/ConfirmLeaveDialog.tsx';
import { KillerScoreboard, KillerVisit } from '../components/KillerScoreboard.tsx';
import KillerStatistics from '../components/KillerStatistics.tsx';
import { CloseIcon, ExitIcon, PlusIcon, TrophyIcon } from '../components/Icons.tsx';
import '../killer.css';

const SETUP_KEY = 'sipky.lastKillerSetup';
const playerCount = (n: number) => `${n} ${n >= 2 && n <= 4 ? 'hráči' : 'hráčů'}`;
export default function KillerPage(actions: GameToolbarActions) {
  const { state } = useKiller();
  return state ? <KillerBoard state={state} {...actions} /> : <KillerSetup />;
}
function KillerSetup() {
  const { players, loaded } = usePlayers();
  const [last] = useState(() => {
    let json: string | null = null;
    try { json = localStorage.getItem(SETUP_KEY); } catch { /* Úložiště je volitelné. */ }
    return json ? parseKillerSetup(json) : { playerIds: loadLastSetup().playerIds, randomOrder: true, ...DEFAULT_KILLER_SETTINGS };
  });
  const [selected, setSelected] = useState(last.playerIds.slice(0, 8));
  const [settings, setSettings] = useState<KillerSettings>({ variant: last.variant, lives: last.lives, assignment: last.assignment, legsToWin: last.legsToWin, restoreLives: last.restoreLives === true });
  const [random, setRandom] = useState(last.randomOrder), [picker, setPicker] = useState(false);
  const available = availableGamePlayers(players), chosen = selected.flatMap(id => available.filter(p => p.id === id));
  function start() {
    if (!loaded || chosen.length < 2) return;
    startKiller(settings, random ? shuffle(chosen) : chosen);
    try { localStorage.setItem(SETUP_KEY, JSON.stringify({ playerIds: chosen.map(p => p.id), randomOrder: random, ...settings })); } catch { /* Volitelné uložení. */ }
    rememberLastPlayedMode('killer');
  }
  return <div className="page game-setup killer-setup" data-game-mode="killer">
    <div className="page-heading game-setup-heading"><div><h2>Nová hra Killer</h2><p>Staňte se Killerem, ubírejte soupeřům životy a zůstaňte poslední ve hře.</p></div></div>
    <SetupPlayersPanel loaded={loaded} count={chosen.length} randomOrder={random} onRandomOrder={setRandom}>
      {chosen.map(player => <div className="setup-member" key={player.id}>
        <PlayerName {...player} avatarSeed={player.id} avatarSize={32} />
        <button className="icon-button setup-remove-player" aria-label={`Odebrat hráče ${player.name} ze hry`} onClick={() => setSelected(ids => ids.filter(id => id !== player.id))}><CloseIcon size={18} /></button>
      </div>)}
      <button className="ui-button setup-add-player" aria-label="Přidat hráče" title="Přidat hráče" disabled={chosen.length >= 8} aria-haspopup="dialog" onClick={() => setPicker(true)}><PlusIcon size={22} /><span className="setup-add-player-label">Přidat hráče</span></button>
    </SetupPlayersPanel>
    {picker && <GamePlayerDialog selected={chosen.map(p => p.id)} limit={8} onClose={() => setPicker(false)} onAdd={id => setSelected(ids => {
      const current = ids.filter(id => available.some(p => p.id === id)); return current.includes(id) || current.length >= 8 ? current : [...current, id];
    })} />}
    <DisclosureSection title="Pravidla hry" actionLabel="Upravit" className="card setup-section setup-rules-panel" bodyClassName="setup-rules"
      overview={<><span className="setup-rules-description">{KILLER_VARIANT_LABELS[settings.variant]} · {killerLivesText(settings.lives)} · {settings.assignment === 'random' ? 'Náhodná čísla' : 'Čísla hodem'} · {legsText(settings.legsToWin)} · {settings.restoreLives ? 'Obnova životů zapnutá' : 'Bez obnovy životů'}</span>
        <span className="setup-rules-secondary">Další leg začíná další hráč v pořadí. Čísla se přidělují znovu pro každý leg.</span></>}>
      <div className="rule-group">Varianta<SegmentedControl label="Varianta Killeru" value={settings.variant} onChange={variant => setSettings(s => ({ ...s, variant }))}
        options={KILLER_VARIANTS.map(value => ({ value, label: KILLER_VARIANT_LABELS[value] }))} /></div>
      <div className="rule-group">Životy<SegmentedControl<KillerSettings['lives']> label="Počet životů" value={settings.lives} onChange={lives => setSettings(s => ({ ...s, lives }))}
        options={([3, 5, 7] as const).map(value => ({ value, label: value }))} /></div>
      <div className="rule-group">Obnova životů<SegmentedControl label="Obnova životů" value={settings.restoreLives ? 'on' : 'off'} onChange={value => setSettings(s => ({ ...s, restoreLives: value === 'on' }))}
        options={[{ value: 'off', label: 'Vypnuto' }, { value: 'on', label: 'Zapnuto' }]} /></div>
      <div className="rule-group">Přidělení čísel<SegmentedControl<KillerSettings['assignment']> label="Přidělení čísel" value={settings.assignment} onChange={assignment => setSettings(s => ({ ...s, assignment }))}
        options={[{ value: 'random', label: 'Náhodně' }, { value: 'throw', label: 'Hodem' }]} /></div>
      <div className="rule-group">Konec zápasu<SegmentedControl label="Konec zápasu" value={settings.legsToWin} onChange={legsToWin => setSettings(s => ({ ...s, legsToWin }))}
        options={[0, 1, 2, 3, 4, 5].map(value => ({ value, label: value === 0 ? '∞ Dokola' : value }))} /></div>
    </DisclosureSection>
    <p className="small killer-setup-description" aria-live="polite">{killerRulesDescription(settings)} {settings.assignment === 'throw'
      ? 'Před každým legem každý hodí jednu šipku na volné číslo 1–20 a vytáhne ji. Obsazené číslo, střed a minutí se opakují.'
      : 'Každý hráč dostane jiné náhodné číslo 1–20.'} Hraje se třemi šipkami na tah, bez limitu kol.</p>
    <div className="setup-start"><span className="muted">{chosen.length >= 2 ? `${legsText(settings.legsToWin)} · ${playerCount(chosen.length)}${random ? ' · náhodné pořadí' : ''}` : 'Vyberte alespoň dva hráče.'}</span>
      <button className="ui-button primary-game setup-start-button" disabled={!loaded || chosen.length < 2} onClick={start}>Začít hru</button></div>
  </div>;
}
function KillerBoard({ state, ...actions }: { state: KillerState } & GameToolbarActions) {
  const { game, completing, boardPhase, botPaused } = useKiller();
  const boardVisible = useBoardVisible();
  const [manual, setManual] = useState(false), [multiplier, setMultiplier] = useState(1);
  const [selected, setSelected] = useState<{ identity: string; index: number }>();
  const [end, setEnd] = useState(false), [skip, setSkip] = useState(false), [stats, setStats] = useState(false);
  const finished = state.winner !== undefined, botTurn = !!state.players[state.current].bot && !finished;
  const identity = `${state.leg}:${state.current}:${state.history.length}`;
  useEffect(() => { setSelected(undefined); setMultiplier(1); setSkip(false); }, [identity]);
  const darts = finished ? state.visit : game?.current ?? state.visit;
  const editIndex = botTurn ? undefined : selected?.identity === identity && selected.index < darts.length ? selected.index : !state.visitResult.closed ? darts.length : undefined;
  const choose = (index: number) => { setManual(true); setSelected({ identity, index }); setMultiplier(darts[index]?.multiplier || 1); };
  const hit = (dart: Dart) => {
    if (editIndex === undefined) return;
    if (editIndex < darts.length) replaceKillerDart(editIndex, dart); else enterKillerDart(dart);
    setSelected(undefined);
  };
  const score = killerScore(state);
  return <div className="page game killer-game" data-game-mode="killer">
    <div className="game-head"><div className="game-heading">
      <button className="icon-button game-exit" aria-label={finished ? 'Nová hra' : 'Konec hry'} onClick={() => finished ? endKiller() : setEnd(true)}><ExitIcon size={25} /></button>
      <div><h1>Killer · {KILLER_VARIANT_LABELS[state.settings.variant]}</h1>
        <p>{legsText(state.settings.legsToWin)} · leg {state.leg} · {state.phase === 'selecting' ? 'výběr čísel' : `kolo ${state.round}`}{state.settings.restoreLives ? ' · obnova životů' : ''}</p></div>
    </div>
      <KillerVisit darts={darts} result={state.visitResult} selected={manual ? editIndex : undefined} onSelect={!finished && !botTurn && !completing ? choose : undefined} />
      <div className="game-head-actions"><GameToolbar {...actions} layoutOptions={false} statisticsOpen={stats} onStatistics={() => setStats(true)} /></div>
    </div>
    {finished && <section className="winner-panel card" role="status" aria-label="Výsledek zápasu">
      <div className="winner-heading"><span className="winner-trophy"><TrophyIcon size={30} /></span><div><span className="eyebrow">VÍTĚZ ZÁPASU</span><h2><PlayerName {...state.players[state.winner!]} avatarSeed={state.players[state.winner!].id} avatarSize={40} /></h2></div></div>
      <div className="winner-results">{state.players.map((p, i) => <div className="winner-result" key={p.id}><PlayerName name={p.name} /><strong>{state.legsWon[i]}<small>{legCount(state.legsWon[i]).split(' ')[1]}</small></strong></div>)}</div>
      <div className="winner-actions"><button className="ui-button primary" onClick={rematchKiller}>Odveta</button><button className="ui-button" onClick={endKiller}>Nová hra</button></div>
    </section>}
    <div className="killer-workspace">
      <KillerScoreboard score={score} result={state.visitResult} pending={!!completing || boardPhase === 'takeout'} />
      {!finished && (manual ? <aside className="killer-side" aria-label="Ruční zadání"><ThrowKeypad disabled={editIndex === undefined || botTurn || !!completing} completing={!!completing} multiplier={multiplier} onMultiplier={setMultiplier} onHit={hit} /></aside>
        : boardVisible && <aside id="game-board-panel" className="killer-side" aria-label="Živý terč"><Dartboard darts={darts} /></aside>)}
    </div>
    <div className="game-controls-anchor">
      {botTurn && botPaused && <p className="bot-paused-note" role="status">Bot pozastavený · pokračujte tlačítkem vpravo</p>}
      {skip && <div className="skip-confirm card" role="alert"><p>Zapsat kolo bez zásahu?</p><button className="ui-button primary" onClick={() => { setSkip(false); nextKillerPlayer(); }}>Zapsat bez zásahu</button><button className="ui-button" onClick={() => setSkip(false)}>Zrušit</button></div>}
      <GameControls canUndo={!!game?.visits.length || !!darts.length} onUndo={() => { undoKillerDart(); setManual(true); setSelected(undefined); }}
        onKeyboard={!finished && !botTurn ? () => { setManual(!manual); setSelected(undefined); setMultiplier(1); } : undefined} keyboardOpen={manual}
        nextLabel={botTurn && botPaused ? 'Pokračovat s botem' : 'Další hráč'} nextDisabled={!!completing || botTurn && !botPaused || state.phase === 'selecting' && !darts.length && !botTurn}
        onNext={!finished ? () => botTurn || darts.length ? nextKillerPlayer() : setSkip(!skip) : undefined} confirmSkip={skip} />
    </div>
    {end && <ConfirmLeaveDialog action="endGame" onCancel={() => setEnd(false)} onConfirm={endKiller} />}
    {stats && <KillerStatistics state={state} onClose={() => setStats(false)} />}
  </div>;
}
