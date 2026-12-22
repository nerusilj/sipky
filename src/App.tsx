import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { isTauri } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import ConfirmLeaveDialog from './components/ConfirmLeaveDialog.tsx';
import LegCalibrationDialog from './components/LegCalibrationDialog.tsx';
import InlineNotice from './components/InlineNotice.tsx';
import { WindowCloseGuard } from './windowClose.ts';
import type { ComponentType } from 'react';
import Confetti from './components/Confetti.tsx';
import EffectOverlay from './components/EffectOverlay.tsx';
import GameModeCards from './components/GameModeCards.tsx';
import GameSetupHeading from './components/GameSetupHeading.tsx';
import { DartIcon, DevIcon, FullscreenIcon, HomeIcon, PlayersIcon, SettingsIcon, StatsIcon } from './components/Icons.tsx';
import StatisticsPage from './pages/StatisticsPage.tsx';
import ArchiveNotice from './statistics/ArchiveNotice.tsx';
import { hasPendingApplicationWrites, saveAndClose } from './applicationShutdown.ts';
import { boardConnection } from './connection.ts';
import { useShowDev } from './settings.ts';
import flightMotif from './cast/tv-idle-motif.png';
import sipkyWordmark from './cast/tv-wordmark.png';
import DevPage from './pages/DevPage.tsx';
import GamePage from './pages/GamePage.tsx';
import CricketPage from './pages/CricketPage.tsx';
import ShooterPage from './pages/ShooterPage.tsx';
import KillerPage from './pages/KillerPage.tsx';
import { useKiller } from './game/killerStore.ts';
import { useShooterGame } from './game/shooterStore.ts';
import { useCricket } from './game/cricketStore.ts';
import { endAnyGame, isAnyGameRunning } from './game/activeGame.ts';
import type { GameMode } from './game/activeGame.ts';
import { GAME_MODE_LABELS, useLastPlayedMode } from './game/lastPlayed.ts';
import HomePage from './pages/HomePage.tsx';
import PlayersPage from './pages/PlayersPage.tsx';
import SettingsPage from './pages/SettingsPage.tsx';
import { useGame } from './game/gameStore.ts';
import { useAppUpdate } from './appUpdate.ts';
import { useGameFullscreen } from './useGameFullscreen.ts';

type Section = 'home' | 'game' | 'players' | 'statistics' | 'settings' | 'dev';
const NAV: { id: Section; label: string; Icon: ComponentType<{ size?: number }> }[] = [
  { id: 'home', label: 'Domů', Icon: HomeIcon },
  { id: 'game', label: 'Hra', Icon: DartIcon },
  { id: 'players', label: 'Hráči', Icon: PlayersIcon },
  { id: 'statistics', label: 'Statistiky', Icon: StatsIcon },
  { id: 'dev', label: 'DEV', Icon: DevIcon },
];

export default function App() {
  const [section, setSection] = useState<Section>('home');
  const [statisticsPlayer, setStatisticsPlayer] = useState<string>();
  const [mode, setMode] = useState<GameMode>();
  const [pendingMode, setPendingMode] = useState<GameMode>('x01');
  const [setupRevision, setSetupRevision] = useState(0);
  const [leave, setLeave] = useState<'close' | 'newGame'>();
  const [closeError, setCloseError] = useState<string>();
  const [closingApp, setClosingApp] = useState(false);
  const closingRef = useRef(false);
  const closeGuard = useRef<WindowCloseGuard | undefined>(undefined);
  const content = useRef<HTMLElement>(null);
  const update = useAppUpdate();
  const { installingRef } = update;
  const showDev = useShowDev();
  const lastPlayedMode = useLastPlayedMode();
  const nav = NAV.filter(item => item.id !== 'dev' || showDev);
  // Po skrytí sekce DEV se z ní odejde na Domů.
  const current: Section = section === 'dev' && !showDev ? 'home' : section;
  const { game } = useGame();
  const { game: cricket } = useCricket();
  const shooter = useShooterGame();
  const { game: killer } = useKiller();
  const hasGame = !!game || !!cricket || !!shooter || !!killer;
  const gameScreen = current === 'game' && hasGame;
  useLayoutEffect(() => {
    if (content.current) { content.current.scrollTop = 0; content.current.scrollLeft = 0; }
  }, [current, mode, setupRevision, gameScreen]);
  const fullscreen = useGameFullscreen(gameScreen);
  const gameTitle = hasGame ? 'Zpět do hry'
    : lastPlayedMode ? `Příprava poslední hry: ${GAME_MODE_LABELS[lastPlayedMode]}` : 'Vybrat herní režim';
  const openLastGame = () => {
    if (hasGame) { setSection('game'); return; }
    if (!lastPlayedMode) { setMode(undefined); setSection('game'); return; }
    setSetupRevision(revision => revision + 1);
    setMode(lastPlayedMode); setSection('game');
  };

  // Připojení k terči navazujeme po spuštění aplikace.
  useEffect(() => boardConnection.start(), []);

  useEffect(() => {
    if (!isTauri()) {
      const warn = (event: BeforeUnloadEvent) => {
        if (isAnyGameRunning() || hasPendingApplicationWrites()) { event.preventDefault(); event.returnValue = ''; }
      };
      window.addEventListener('beforeunload', warn);
      return () => window.removeEventListener('beforeunload', warn);
    }
    let disposed = false;
    let unlisten: (() => void) | undefined;
    const appWindow = getCurrentWindow();
    const guard = new WindowCloseGuard(isAnyGameRunning, open => {
      setCloseError(undefined); setLeave(open ? 'close' : undefined);
    }, async () => {
      closingRef.current = true; setClosingApp(true);
      try { await saveAndClose(() => appWindow.destroy()); }
      finally { closingRef.current = false; if (!disposed) setClosingApp(false); }
    // I klidná aplikace zapíše závěrečné app-close před zničením okna.
    }, setCloseError, () => true);
    closeGuard.current = guard;
    void appWindow.onCloseRequested(event => {
      if (disposed || installingRef.current) { event.preventDefault(); return; }
      guard.request(event);
    })
      .then(stop => { if (disposed) stop(); else unlisten = stop; })
      .catch(() => { if (!disposed) setCloseError('Ochranu při zavírání aplikace se nepodařilo zapnout.'); });
    return () => { disposed = true; unlisten?.(); };
  }, [installingRef]);

  const newGame = (nextMode: GameMode) => {
    if (installingRef.current || closingRef.current) return;
    setPendingMode(nextMode);
    setCloseError(undefined);
    if (isAnyGameRunning()) { setLeave('newGame'); return; }
    endAnyGame(); setMode(nextMode); setSection('game');
  };

  const fullscreenLabel = fullscreen.active ? 'Obnovit okno' : 'Celá obrazovka';
  const gameActions = {
    onSettings: () => setSection('settings'),
    fullscreenButton: fullscreen.available && <button type="button" className="icon-button" aria-label={fullscreenLabel}
      title={fullscreenLabel} disabled={fullscreen.pending} onClick={fullscreen.toggle}>
      <FullscreenIcon size={24} active={fullscreen.active} />
    </button>,
  };

  return <div className={`shell ${gameScreen ? 'game-screen' : ''}`}>
    {!gameScreen && <><header className="topbar">
      <div className="brand">
        <img className="brand-flight" src={flightMotif} alt="" />
        <img className="brand-wordmark" src={sipkyWordmark} alt="Šipky" />
      </div>
      <button className={`icon-button topbar-settings ${current === 'settings' ? 'active' : ''}`} disabled={update.installing || closingApp} onClick={() => setSection('settings')} aria-label="Nastavení" title="Nastavení"
        aria-current={current === 'settings' ? 'page' : undefined}><SettingsIcon size={20} /></button>
    </header>
    <nav className="sidebar" aria-label="Hlavní navigace">
      {nav.map(({ id, label, Icon }) => <button key={id} className={`nav-item ${current === id ? 'active' : ''} ${id === 'dev' ? 'nav-dev' : ''}`}
        aria-current={current === id ? 'page' : undefined} title={id === 'game' ? gameTitle : undefined}
        disabled={update.installing || closingApp}
        onClick={() => id === 'game' ? openLastGame() : setSection(id)}><Icon /><span>{label}</span></button>)}
    </nav></>}
    <main className="content" ref={content} inert={closingApp} aria-busy={closingApp || undefined}>
      {current === 'home' && <HomePage onPlay={newGame} onSettings={() => setSection('settings')} update={update} gameRunning={isAnyGameRunning()} />}
      {current === 'game' && !hasGame && <div className="game-setup-navigation">
        <GameSetupHeading mode={mode} />
        <GameModeCards compact selected={mode} onSelect={newGame} disabled={update.installing} />
      </div>}
      {current === 'game' && mode && (mode === 'killer' ? <KillerPage key={setupRevision} {...gameActions} /> : mode === 'shooter' ? <ShooterPage key={setupRevision} {...gameActions} /> : mode === 'cricket' ? <CricketPage key={setupRevision} {...gameActions} /> : <GamePage key={setupRevision} {...gameActions} />)}
      {current === 'players' && <PlayersPage onStatistics={id => { setStatisticsPlayer(id); setSection('statistics'); }} />}
      {current === 'statistics' && <StatisticsPage initialPlayerId={statisticsPlayer} />}
      {current === 'settings' && <SettingsPage onGame={hasGame ? () => setSection('game') : undefined} update={update} gameRunning={isAnyGameRunning()} />}
      {current === 'dev' && <DevPage onSettings={() => setSection('settings')} />}
    </main>
    <Confetti />
    <EffectOverlay />
    <LegCalibrationDialog />
    <ArchiveNotice />
    {leave && <ConfirmLeaveDialog key={leave} action={leave} error={closeError}
      onCancel={() => { closeGuard.current?.cancel(); setLeave(undefined); setSection('game'); }}
      onConfirm={async () => {
        if (leave === 'close') await closeGuard.current?.confirm();
        else { endAnyGame(); setMode(pendingMode); setSection('game'); setLeave(undefined); }
      }} />}
    {((closeError && !leave) || fullscreen.error) && <div className="app-notice-stack">
      {closeError && !leave && <InlineNotice tone="error">{closeError}</InlineNotice>}
      {fullscreen.error && <InlineNotice tone="error">{fullscreen.error}</InlineNotice>}
    </div>}
  </div>;
}
