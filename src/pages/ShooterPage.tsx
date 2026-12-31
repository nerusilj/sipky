import { useCallback, useEffect, useRef, useState } from 'react';
import type { Dart } from '../game/x01.ts';
import { parseShooterSetup } from '../game/shooterSetup.ts';
import type { ShooterSettings, ShooterState } from '../game/shooter.ts';
import { SHOOTER_ROUNDS, SHOOTER_SECONDS, shooterMultipliers, shooterRandomSeconds } from '../game/shooter.ts';
import { shooterLengthText, shooterRulesText, shooterScore, shooterTimeText, shooterVariantText } from '../game/shooterPresentation.ts';
import { continueShooterAutomatically, endShooter, enterShooterDart, nextShooterPlayer, pauseShooter, rematchShooter, replaceShooterDart, startShooter, undoShooterDart, useShooter } from '../game/shooterStore.ts';
import { availableGamePlayers } from '../game/bots.ts';
import { loadLastSetup } from '../game/lastSetup.ts';
import { rememberLastPlayedMode } from '../game/lastPlayed.ts';
import { shuffle } from '../game/order.ts';
import { usePlayers } from '../players/players.ts';
import { useAutodartsEnabled } from '../settings.ts';
import { useConnection } from '../connection.ts';
import SegmentedControl from '../components/SegmentedControl.tsx';
import Toggle from '../components/Toggle.tsx';
import SetupPlayersPanel from '../components/SetupPlayersPanel.tsx';
import DisclosureSection from '../components/DisclosureSection.tsx';
import { DialogHeader } from '../components/DialogLayout.tsx';
import { ShooterStatisticsContent } from '../components/GameStatisticsContent.tsx';
import InlineNotice from '../components/InlineNotice.tsx';
import PlayerName from '../components/PlayerName.tsx';
import GamePlayerDialog from '../components/GamePlayerDialog.tsx';
import GameToolbar from '../components/GameToolbar.tsx';
import type { GameToolbarActions } from '../components/GameToolbar.tsx';
import GameControls from '../components/GameControls.tsx';
import ThrowKeypad from '../components/ThrowKeypad.tsx';
import ConfirmLeaveDialog from '../components/ConfirmLeaveDialog.tsx';
import { CloseIcon, ExitIcon, PlusIcon, TrophyIcon } from '../components/Icons.tsx';
import { ShooterPlayers, ShooterTarget, ShooterTargetSummary, ShooterVisit } from '../components/ShooterScoreboard.tsx';
import '../shooter.css';
import BullOffArena, { BullOffResults } from '../components/BullOffArena.tsx';
import { bullThrowNeedsDistance, bullThrowRequiresTakeout } from '../game/bullOffRanking.ts';
import { startShooterBullOff, cancelShooterBullOff, markShooterBullOffMiss, correctShooterBullOffThrow, continueAfterShooterBullOff } from '../game/shooterStore.ts';

const SETUP_KEY = 'sipky.lastShooterSetup';
const playerCount = (n: number) => `${n} ${n === 1 ? 'hráč' : n < 5 ? 'hráči' : 'hráčů'}`;
function loadSetup(): { playerIds: string[]; randomOrder: boolean; settings: ShooterSettings } {
  const fallbackIds = loadLastSetup().playerIds;
  try { return parseShooterSetup(localStorage.getItem(SETUP_KEY), fallbackIds); }
  catch { return parseShooterSetup(null, fallbackIds); }
}

export default function ShooterPage(actions: GameToolbarActions) {
  const { state } = useShooter();
  const [visible, setVisible] = useState(() => !document.hidden);
  useEffect(() => {
    const pause = () => { setVisible(!document.hidden); if (document.hidden) pauseShooter(); };
    document.addEventListener('visibilitychange', pause);
    return () => { document.removeEventListener('visibilitychange', pause); pauseShooter(); };
  }, []);
  return state ? <ShooterBoard state={state} visible={visible} {...actions} /> : <ShooterSetup />;
}

function ShooterSetup() {
  const { players, loaded } = usePlayers();
  const [last] = useState(loadSetup);
  const [selected, setSelected] = useState(last.playerIds.slice(0, 8));
  const [settings, setSettings] = useState(last.settings);
  const [random, setRandom] = useState(last.randomOrder), [picker, setPicker] = useState(false);
  const available = availableGamePlayers(players);
  const chosen = selected.flatMap(id => available.filter(p => p.id === id));
  function start() {
    if (!chosen.length) return;
    startShooter(settings, random ? shuffle(chosen) : chosen);
    try { localStorage.setItem(SETUP_KEY, JSON.stringify({ playerIds: chosen.map(p => p.id), randomOrder: random, settings })); } catch { /* Volitelné uložení. */ }
    rememberLastPlayedMode('shooter');
  }
  return <div className="page game-setup shooter-setup" data-game-mode="shooter">
    <SetupPlayersPanel loaded={loaded} count={chosen.length} selectedPlayers={chosen} randomOrder={random} onRandomOrder={setRandom}>
        {chosen.map(player => <div className="setup-member" key={player.id}>
          <PlayerName {...player} avatarSeed={player.id} avatarSize={32} />
          <button className="icon-button setup-remove-player" aria-label={`Odebrat hráče ${player.name} ze hry`} onClick={() => setSelected(ids => ids.filter(id => id !== player.id))}><CloseIcon size={18} /></button>
        </div>)}
        <button className="ui-button setup-add-player" aria-label="Přidat hráče" title="Přidat hráče" disabled={chosen.length >= 8} onClick={() => setPicker(true)}><PlusIcon size={22} /><span className="setup-add-player-label">Přidat hráče</span></button>
    </SetupPlayersPanel>
    {picker && <GamePlayerDialog selected={chosen.map(p => p.id)} limit={8} onClose={() => setPicker(false)}
      onAdd={id => setSelected(ids => { const present = ids.filter(id => available.some(p => p.id === id)); return present.includes(id) || present.length >= 8 ? present : [...present, id]; })} />}
    <DisclosureSection title="Pravidla hry" actionLabel="Upravit" className="card setup-section setup-rules-panel" bodyClassName="setup-rules"
      overview={<span className="setup-rules-description">{shooterVariantText(settings)} · {shooterLengthText(settings)} · {shooterTimeText(settings)}</span>}>
      <div className="rule-group">Varianta<SegmentedControl<NonNullable<ShooterSettings['variant']>> label="Varianta Shooteru" value={settings.variant ?? 'dart'}
        onChange={variant => setSettings(s => ({ ...s, variant }))} options={[{ value: 'classic', label: 'Klasický' }, { value: 'dart', label: 'Nový cíl po šipce' }]} /></div>
      <Toggle checked={shooterMultipliers(settings)} onChange={multipliers => setSettings(s => ({ ...s, multipliers }))}
        description="Zapnuto: single / double / triple za 1 / 2 / 3 body, vnější / vnitřní BULL za 2 / 4 body. Vypnuto: každý zásah cíle za 1 bod.">Více bodů za double a triple</Toggle>
      <div className="rule-group">Konec hry<SegmentedControl<ShooterSettings['finish']> label="Konec Shooteru" value={settings.finish}
        onChange={finish => setSettings(s => ({ ...s, finish }))} options={[{ value: 'rounds', label: 'Na počet kol' }, { value: 'race', label: 'První na 15 bodů' }]} /></div>
      {settings.finish === 'rounds' && <div className="rule-group">Počet kol<SegmentedControl<ShooterSettings['rounds']> className="shooter-rounds-choice" label="Počet kol" value={settings.rounds}
        onChange={rounds => setSettings(s => ({ ...s, rounds }))} options={SHOOTER_ROUNDS.map(value => ({ value, label: `${value} kol` }))} /></div>}
      <div className="rule-group">Čas na šipku<SegmentedControl<ShooterSettings['seconds']> className="shooter-time-choice" label="Čas na šipku" value={settings.seconds}
        onChange={seconds => setSettings(s => ({ ...s, seconds }))} options={[{ value: 0, label: 'Bez limitu' }, { value: 'random', label: 'Náhodný čas' }, ...SHOOTER_SECONDS.map(value => ({ value, label: `${value} s` }))]} /></div>
      <Toggle checked={!!settings.timeFromFirstDart} disabled={!settings.seconds} onChange={timeFromFirstDart => setSettings(s => ({ ...s, timeFromFirstDart }))}
        description="Zapnuto: limit platí pro všechny tři šipky každého tahu. Vypnuto: první šipka je bez limitu.">Čas od první šipky</Toggle>
      <Toggle checked={!!settings.rotateBoard} onChange={rotateBoard => setSettings(s => ({ ...s, rotateBoard, ...(rotateBoard ? { roulette: true } : {}) }))}
        description="Terč se otáčí proti světelnému meči a zastaví v náhodné poloze. Při házení zůstává stát.">Otáčení terče při losování</Toggle>
      {!!settings.seconds && <p className="shooter-rule-note">{settings.timeFromFirstDart ? 'Časový limit platí pro všechny tři šipky každého tahu.' : 'První šipka každého tahu je bez časového limitu. Čas se počítá pouze u druhé a třetí šipky.'} Platí to i při zadávání z klávesnice. {settings.seconds === 'random' ? `Losuje se ${shooterRandomSeconds(settings).join(' / ')} sekund. ${settings.variant === 'classic' ? 'Cíl i limit mají všichni hráči v kole společný.' : 'Před každou další šipkou se losuje nový cíl i čas.'} ` : ''}Po vypršení se pokus počítá za 0 bodů a hra pokračuje automaticky. S připojeným terčem nejdřív vytáhněte šipky. Zapsané hody lze následně opravit.</p>}
    </DisclosureSection>
    <p className="small shooter-rules-description">{shooterRulesText(settings)} {settings.finish === 'rounds' ? 'Po posledním kole vítězí nejvyšší skóre; remízu lze rozhodnout rozstřelem na střed.' : 'Vítězí první hráč s alespoň 15 body, ihned po rozhodující šipce.'}</p>
    <div className="setup-start"><span className="muted">{chosen.length ? `${shooterLengthText(settings)} · ${playerCount(chosen.length)} · ${shooterTimeText(settings)}` : 'Vyberte alespoň jednoho hráče.'}</span>
      <button className="ui-button primary-game setup-start-button" disabled={!chosen.length || !loaded} onClick={start}>Začít hru</button></div>
  </div>;
}

function ShooterBoard({ state, visible, ...actions }: { state: ShooterState; visible: boolean } & GameToolbarActions) {
  const { game, clock, physicalEmpty, boardPhase, boardNotice, botPaused, bullOffBusy, bullOffResultOpen } = useShooter();
  const connection = useConnection();
  const autodartsEnabled = useAutodartsEnabled();
  const [manual, setManual] = useState(false), [multiplier, setMultiplier] = useState(1);
  const [selected, setSelected] = useState<number>();
  const [end, setEnd] = useState(false), [stats, setStats] = useState(false), [skip, setSkip] = useState(false);
  const score = shooterScore(state), botTurn = !!state.players[state.current].bot && !state.finished;
  const tie = state.tieBreak, bull = tie?.bullOff, bullDart = tie?.visit[0];
  const waitingForBull = !!bullDart && boardPhase !== 'manual' && bullThrowRequiresTakeout(bullDart);
  useEffect(() => { setSelected(undefined); setMultiplier(1); setSkip(false); }, [state.history.length]);
  const editIndex = selected !== undefined && selected < state.visit.length ? selected : !state.visitResult.closed ? state.visit.length : undefined;
  const editing = selected !== undefined && selected < state.visit.length;
  useEffect(() => {
    if (visible && !end && !stats && !skip && !editing) continueShooterAutomatically();
  }, [visible, end, stats, skip, editing, clock.phase, physicalEmpty, boardPhase, boardNotice, botPaused, state.history.length, state.visit.length]);
  const choose = useCallback((index: number) => { if (index < state.visit.length) pauseShooter(); setManual(true); setSelected(index); setMultiplier(state.visit[index]?.multiplier || 1); }, [state.visit]);
  const hit = (dart: Dart) => {
    if (editIndex === undefined) return;
    if (editIndex < state.visit.length) replaceShooterDart(editIndex, dart); else enterShooterDart(dart);
    setSelected(undefined);
  };
  const drawing = ['drawing', 'announcing', 'feedback'].includes(clock.phase);
  const physicalInput = autodartsEnabled && connection.state === 'connected' && boardPhase !== 'manual';
  return <div className="page game shooter-game" data-game-mode="shooter">
    <div className="game-head">
      <div className="game-heading"><button className="icon-button game-exit" aria-label={state.finished ? 'Nová hra' : 'Konec hry'} onClick={() => { pauseShooter(); if (state.finished) endShooter(); else setEnd(true); }}><ExitIcon size={25} /></button>
        <div><h1>{bullOffResultOpen ? 'Shooter · Výsledek rozhozu' : bull ? 'Shooter · Rozhoz na střed' : `Shooter · ${shooterVariantText(state.settings)}`}</h1></div>
      </div>
      {!bull && !bullOffResultOpen && <ShooterVisit score={score} selected={manual ? editIndex : undefined} onSelect={!state.finished && !botTurn && !drawing ? choose : undefined} />}
      <div className="game-head-actions"><GameToolbar {...actions} onSettings={() => { pauseShooter(); actions.onSettings(); }} layoutOptions={false} boardOption={false} statisticsOpen={stats} onStatistics={() => { pauseShooter(); setStats(true); }} /></div>
    </div>
    {!bull && !bullOffResultOpen && !state.finished && <ShooterTargetSummary score={score} clock={clock} />}
    {boardNotice && <InlineNotice className="game-inline-notice">{boardNotice}</InlineNotice>}
    {state.finished && !bullOffResultOpen && <section className="winner-panel card" role="status" aria-label="Výsledek zápasu">
      <div className="winner-heading"><span className="winner-trophy"><TrophyIcon size={30} /></span><div><span className="eyebrow">{state.winners.length > 1 ? 'SPOLEČNÍ VÍTĚZOVÉ' : 'VÍTĚZ HRY'}</span><h2>{state.winners.map(i => state.players[i].name).join(' · ')}</h2></div></div>
      <div className="winner-results">{state.players.map((player, i) => <div className="winner-result" key={player.id}><PlayerName name={player.name} /><strong>{state.points[i]}<small>bodů</small></strong></div>)}</div>
      <div className="winner-actions">{state.winners.length > 1 && <button className="ui-button primary" disabled={!autodartsEnabled} title={!autodartsEnabled ? 'Rozhoz vyžaduje zapnuté Autodarts jako v X01' : undefined} onClick={startShooterBullOff}>Rozstřel na střed</button>}<button className="ui-button primary" onClick={rematchShooter}>Odveta</button><button className="ui-button" onClick={endShooter}>Nová hra</button></div>
    </section>}
    {bullOffResultOpen && tie?.lastBullOffResult ? <BullOffResults state={tie} onContinue={continueAfterShooterBullOff} caption="SHOOTER · ROZHOZ NA STŘED" continueLabel="Zobrazit výsledek hry" />
      : bull && tie ? <BullOffArena state={tie} autodartsEnabled={autodartsEnabled} phase={boardPhase} busy={!!bullOffBusy} onCorrect={correctShooterBullOffThrow} />
      : <div className={`shooter-workspace${manual && !state.finished ? ' shooter-with-keypad' : ''}`}>
      <ShooterPlayers score={score} />
      <ShooterTarget score={score} clock={clock} showConnectionStatus={false} />
      {manual && !state.finished && <aside className="shooter-keypad"><ThrowKeypad disabled={editIndex === undefined || botTurn || editIndex >= state.visit.length && (drawing || !!(state.settings.seconds || state.settings.roulette) && !['off', 'running'].includes(clock.phase))} completing={false} multiplier={multiplier} onMultiplier={setMultiplier} onHit={hit} /></aside>}
    </div>}
    {!bullOffResultOpen && <div className="game-controls-anchor">
      {botTurn && botPaused && <p className="bot-paused-note">Bot pozastavený · pokračujte tlačítkem vpravo</p>}
      {skip && <div className="skip-confirm card" role="alert"><p>Zapsat zbývající pokusy bez zásahu?</p><button className="ui-button primary" onClick={() => { setSkip(false); nextShooterPlayer(); }}>Potvrdit kolo</button><button className="ui-button" onClick={() => setSkip(false)}>Zrušit</button></div>}
      <GameControls canUndo={!!game?.visits.length || !!game?.current.length || !!game?.tieBreak} onUndo={() => { undoShooterDart(); setSelected(undefined); if (!tie) setManual(true); }}
        onMiss={bull && !bullDart && !botTurn ? markShooterBullOffMiss : undefined} missDisabled={!!bullOffBusy || boardPhase !== 'ready'}
        onCancelBullOff={bull ? cancelShooterBullOff : undefined} cancelBullOffTitle="Zrušit rozstřel a vrátit výsledek remízy"
        onKeyboard={!tie && !state.finished && !botTurn ? () => { setManual(!manual); setSelected(undefined); } : undefined} keyboardOpen={!tie && manual}
        confirmSkip={skip}
        onNext={!state.finished && (!bull || !!bullDart || botTurn && botPaused) ? () => { if (tie || botTurn || state.visitResult.closed || skip) nextShooterPlayer(); else { pauseShooter(); setSkip(true); } } : undefined}
        nextLabel={botTurn && botPaused ? 'Pokračovat s botem' : 'Další hráč'}
        nextDisabled={bull ? !!bullOffBusy || (botTurn ? !botPaused : waitingForBull) || !!bullDart && bullThrowNeedsDistance(bullDart) : drawing || (botTurn ? !botPaused : physicalInput && !physicalEmpty)} />
    </div>}
    {end && <ConfirmLeaveDialog action="endGame" onCancel={() => setEnd(false)} onConfirm={endShooter} />}
    {stats && <ShooterStatistics state={state} onClose={() => setStats(false)} />}
  </div>;
}

function ShooterStatistics({ state, onClose }: { state: ShooterState; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { const node = dialog.current; node?.showModal(); return () => node?.close(); }, []);
  return <dialog ref={dialog} id="game-statistics" className="app-dialog statistics-dialog" aria-labelledby="shooter-stats-title" onCancel={e => { e.preventDefault(); onClose(); }}>
    <DialogHeader titleId="shooter-stats-title" title="Statistiky hry" eyebrow="SHOOTER" closeLabel="Zavřít statistiky" onClose={onClose} />
    <div className="dialog-body statistics-body">
    <ShooterStatisticsContent state={state} />
    </div>
  </dialog>;
}
