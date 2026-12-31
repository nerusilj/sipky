import { memo, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import PlayerName from '../components/PlayerName.tsx';
import type { BoardStatusDisplay } from '../autodarts/boardStatus.ts';
import Dartboard from '../components/Dartboard.tsx';
import BullOffArena, { BullOffResults } from '../components/BullOffArena.tsx';
import { X01PlayerCard, X01Visit } from '../components/X01Scoreboard.tsx';
import { CricketScoreboard, CricketVisit } from '../components/CricketScoreboard.tsx';
import { ShooterPlayers, ShooterTarget, ShooterVisit } from '../components/ShooterScoreboard.tsx';
import { preloadShooterSweep } from '../components/ShooterDrawWheel.tsx';
import { shooterVariantText } from '../game/shooterPresentation.ts';
import { KillerScoreboard, KillerVisit } from '../components/KillerScoreboard.tsx';
import { KILLER_VARIANT_LABELS } from '../game/killerPresentation.ts';
import { cricketRulesLabel } from '../game/cricketPresentation.ts';
import { TrophyIcon } from '../components/Icons.tsx';
import { legsText } from '../game/x01Presentation.ts';
import { tvPanelLayout } from '../game/panelLayout.ts';
import Confetti from '../components/Confetti.tsx';
import { EffectVisual } from '../components/EffectOverlay.tsx';
import { preloadBeerNumbers } from '../components/BeerNumber.tsx';
import { showConfetti } from '../effects/confetti.ts';
import { effectDurationMs } from '../effects/effects.ts';
import type { ActiveEffect } from '../effects/effects.ts';
import type { GamePlayer } from '../game/x01.ts';
import { CAST_NAMESPACE, CAST_PROTOCOL, readCastMessage } from './protocol.ts';
import type { CastSnapshot } from './protocol.ts';
import { tvViewport } from './layout.ts';
import tvWordmark from './tv-wordmark.png';
import { ReceiverAudio } from './receiverAudio.ts';
import { readTvAudioMessage } from './audioProtocol.ts';
import { ShooterReceiverPresentation } from './shooterReceiverPresentation.ts';
import { sameDisplayValue, sameTvDisplay } from './displayFrame.ts';
import '../styles.css';
import './receiver.css';
import '../shooter.css';
import '../killer.css';
import '../game-themes.css';
import '../game-appearance.css';

interface ReceiverContext {
  addCustomMessageListener(namespace: string, listener: (event: { data: unknown; senderId: string }) => void): void;
  sendCustomMessage(namespace: string, senderId: string, message: object): void;
  addEventListener(event: string, listener: (event: { senderId: string }) => void): void;
  start(options: { disableIdleTimeout: boolean; customNamespaces: Record<string, string> }): void;
}

interface ReceiverFramework {
  CastReceiverContext: { getInstance(): ReceiverContext };
  system: { MessageType: { JSON: string }; EventType: { SENDER_DISCONNECTED: string } };
}

function Winner({ player }: { player: GamePlayer }) {
  return <section className="winner-panel card" role="status">
    <div className="winner-heading">
      <span className="winner-trophy"><TrophyIcon size={30} /></span>
      <div><span className="eyebrow">VÍTĚZ ZÁPASU</span><h2><PlayerName {...player} avatarSeed={player.id} avatarSize={40} /></h2></div>
    </div>
  </section>;
}

function AutodartsStatus({ status }: { status: BoardStatusDisplay }) {
  return <div className="tv-autodarts card" role="status">
    <span>Autodarts</span>
    <strong className="board-detection-status" data-tone={status.tone}>{status.label}</strong>
  </div>;
}

const TvBrand = memo(function TvBrand() {
  return <span className="tv-brand">
    <img src={tvWordmark} alt="Šipky TV" />
    <svg viewBox="0 0 72 68" fill="none" stroke="currentColor" strokeWidth="4.5"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="4" width="65" height="46" rx="8" />
      <path d="M36 50v12M23 62h26" />
    </svg>
  </span>;
});

// Síť posílá nové JSON objekty i při změně pouhého stavu terče. Na TV
// proto porovnáváme malé obsahové projekce; desktopové komponenty se nemění.
const TvDartboard = memo(Dartboard, (a, b) => a.target === b.target && sameDisplayValue(a.darts, b.darts));
const TvX01PlayerCard = memo(X01PlayerCard, (a, b) => sameDisplayValue(a.score, b.score));
const TvCricketScoreboard = memo(CricketScoreboard, (a, b) => a.readOnly === b.readOnly && sameDisplayValue(a.score, b.score));
const TvKillerScoreboard = memo(KillerScoreboard, (a, b) => a.readOnly === b.readOnly && a.pending === b.pending
  && sameDisplayValue(a.score, b.score) && sameDisplayValue(a.result, b.result));
const TvConfetti = memo(Confetti);
const TvEffectVisual = memo(EffectVisual);

type X01PlayersDisplay = Extract<NonNullable<CastSnapshot['game']>, { mode: 'x01' }>['players'];

function X01Players({ players }: { players: X01PlayersDisplay }) {
  const viewport = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 1796, height: 900 });
  useEffect(() => {
    const node = viewport.current;
    if (!node) return;
    const measure = () => {
      const width = node.clientWidth, height = node.clientHeight;
      setSize(previous => previous.width === width && previous.height === height ? previous : { width, height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const layout = tvPanelLayout(size.width, size.height, players.length);
  const style = {
    '--game-columns': layout.columns,
    '--game-tile-width': `${layout.tileWidth}px`,
    '--game-tile-height': `${layout.tileHeight}px`,
    '--game-score-size': `${layout.scoreSize}px`,
  } as CSSProperties;
  return <div className="tv-player-viewport" ref={viewport}>
    <div className="game-players tv-players" style={style}>
      {players.map(score => <TvX01PlayerCard key={score.player.id} score={score} />)}
    </div>
  </div>;
}

function Scoreboard({ snapshot }: { snapshot?: CastSnapshot }) {
  const game = snapshot?.game;
  const boardStatus = snapshot?.autodartsEnabled ? snapshot.boardStatus : undefined;
  const autodarts = boardStatus && <AutodartsStatus status={boardStatus} />;
  if (!game || !snapshot) return <div className="tv-idle">
    {autodarts && <div className="tv-idle-status">{autodarts}</div>}
    <h1><TvBrand /></h1>
    <p>{snapshot ? 'Čekám na zahájení hry' : 'Čekám na připojení'}</p>
  </div>;

  if (game.mode === 'shooter') return <main className="page game tv-game shooter-game" data-game-mode="shooter">
    <div className="game-head"><div className="game-heading"><div><h1>Shooter · {shooterVariantText(game.settings)}</h1></div></div>
      {!game.bull && !game.result && <ShooterVisit score={game.score} />}<div className="tv-header-status"><TvBrand />{autodarts}</div>
    </div>
    {game.score.finished && !game.result && <section className="winner-panel card"><div className="winner-heading"><span className="winner-trophy"><TrophyIcon size={30} /></span><div><span className="eyebrow">{game.score.winners.length > 1 ? 'SPOLEČNÍ VÍTĚZOVÉ' : 'VÍTĚZ HRY'}</span>
      <h2>{game.score.winners.map(i => game.score.players[i].name).join(' · ')}</h2></div></div></section>}
    {game.result ? <BullOffResults state={game.result} caption="SHOOTER · ROZHOZ NA STŘED" /> : game.bull ? <BullOffArena {...game.bull} autodartsEnabled={snapshot.autodartsEnabled} />
      : <div className={`shooter-workspace${game.score.players.length > 1 ? ' shooter-workspace--many' : ''}${game.score.players.length > 4 ? ' shooter-workspace--wide' : ''}`}><ShooterPlayers score={game.score} readOnly /><ShooterTarget score={game.score} clock={game.clock} /></div>}
  </main>;

  if (game.mode === 'killer') return <main className="page game tv-game killer-game" data-game-mode="killer">
    <div className="game-head"><div className="game-heading"><div><h1>Killer · {KILLER_VARIANT_LABELS[game.settings.variant]}</h1>
      <p>{legsText(game.settings.legsToWin)} · leg {game.leg} · {game.score.phase === 'selecting' ? 'výběr čísel' : `kolo ${game.round}`}{game.settings.restoreLives ? ' · obnova životů' : ''}</p></div></div>
      <KillerVisit darts={game.darts} result={game.result} readOnly /><div className="tv-header-status"><TvBrand />{autodarts}</div>
    </div>
    {game.score.winner !== undefined && <Winner player={game.score.players[game.score.winner].player} />}
    <div className={`killer-workspace${snapshot.boardVisible && game.score.winner === undefined ? ' has-killer-side' : ''}`}><TvKillerScoreboard score={game.score} result={game.result} readOnly />
      {snapshot.boardVisible && game.score.winner === undefined && <aside className="tv-board" aria-label="Živý terč"><TvDartboard darts={game.darts} /></aside>}
    </div>
  </main>;

  const x01 = game.mode === 'x01';
  const title = x01 ? game.result ? 'Výsledek rozhozu' : game.bull ? 'Rozhoz na střed'
    : `${game.settings.startScore} ${game.settings.doubleOut ? 'Double Out' : 'Straight Out'}`
    : <>Cricket · {cricketRulesLabel(game.settings)}</>;
  const winner = x01 ? game.players.find(score => score.winner)?.player
    : game.winner === undefined ? undefined : game.score.players[game.winner]?.player;
  const liveBoard = snapshot.boardVisible && !winner;

  return <main className="page game tv-game" data-game-mode={game.mode}>
    <div className="game-head">
      <div className="game-heading"><div><h1>{title}</h1>
        <p>{legsText(game.settings.legsToWin)} · leg {game.leg} · kolo {game.round}
          {x01 && game.settings.maxRounds && game.round <= game.settings.maxRounds ? ` z ${game.settings.maxRounds}` : ''}
          {x01 && game.finishersNeeded > 1 ? ` · zavřít musí ${game.finishersNeeded}` : ''}</p>
      </div></div>
      {x01 ? !game.bull && !game.result && <X01Visit state={game.visit} darts={game.darts} readOnly />
        : <CricketVisit darts={game.darts} marks={game.marks} points={game.points} scoring={game.settings.scoring} readOnly />}
      <div className="tv-header-status">
        <TvBrand />
        {autodarts}
      </div>
    </div>
    {x01 && game.result ? <BullOffResults state={game.result} />
      : x01 && game.bull ? <BullOffArena {...game.bull} autodartsEnabled={snapshot.autodartsEnabled} />
      : <>
        {winner && <Winner player={winner} />}
        <div className="tv-workspace" data-player-count={x01 ? game.players.length : game.score.players.length}>
          {x01 ? <X01Players players={game.players} /> : <TvCricketScoreboard score={game.score} readOnly />}
          {liveBoard && <aside className="tv-board" aria-label="Živý terč"><TvDartboard darts={game.darts} /></aside>}
        </div>
      </>}
  </main>;
}

const TvScoreboard = memo(Scoreboard, (a, b) => sameTvDisplay(a.snapshot, b.snapshot));

function Receiver() {
  const [snapshot, setSnapshot] = useState<CastSnapshot>();
  const [effect, setEffect] = useState<ActiveEffect>();
  const [viewport, setViewport] = useState(() => tvViewport(innerWidth, innerHeight));
  useEffect(() => {
    preloadBeerNumbers();
    preloadShooterSweep();
    const resize = () => setViewport(tvViewport(innerWidth, innerHeight));
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  useEffect(() => {
    const framework = (window as Window & { cast?: { framework: ReceiverFramework } }).cast?.framework;
    if (!framework) return;
    const context = framework.CastReceiverContext.getInstance();
    let active: string | undefined;
    const shooterPresentation = new ShooterReceiverPresentation();
    const audio = new ReceiverAudio(message => { if (active) { try { context.sendCustomMessage(CAST_NAMESPACE, active, message); } catch { /* Odpojený odesílač. */ } } });
    let celebration = 0;
    let effectKey = 0;
    let effectTimer: ReturnType<typeof setTimeout> | undefined;
    const revisions = new Map<string, number>();
    const clearEffect = () => {
      clearTimeout(effectTimer);
      effectKey = 0;
      setEffect(undefined);
    };
    context.addCustomMessageListener(CAST_NAMESPACE, ({ data, senderId }) => {
      const sound = readTvAudioMessage(data);
      if (sound) { if (active === senderId) audio.receive(sound); return; }
      const message = readCastMessage(data);
      if (!message) return;
      const revision = revisions.get(senderId) ?? 0;
      if (message.seq < revision) return;
      if (message.seq > revision) {
        revisions.set(senderId, message.seq);
        if (message.type === 'state') {
          if (active !== senderId) { audio.stop(); clearEffect(); shooterPresentation.reset(); }
          const nextCelebration = message.snapshot.celebration ?? 0;
          if (active === senderId && nextCelebration > celebration) showConfetti();
          const nextEffect = message.snapshot.lastEffect ?? message.snapshot.effect;
          if (nextEffect && nextEffect.key > effectKey) {
            effectKey = nextEffect.key;
            setEffect(nextEffect);
            clearTimeout(effectTimer);
            effectTimer = setTimeout(() => setEffect(undefined), effectDurationMs(nextEffect.id));
          }
          celebration = nextCelebration;
          active = senderId;
          if (message.snapshot.game?.mode === 'shooter') audio.prepare();
          if (message.snapshot.game?.mode === 'shooter') {
            setSnapshot({ ...message.snapshot, game: shooterPresentation.receive(message.snapshot.game, Date.now()) });
          } else { shooterPresentation.reset(); setSnapshot(message.snapshot); }
        } else if (active === senderId) {
          audio.stop();
          active = undefined;
          shooterPresentation.reset();
          clearEffect();
          setSnapshot(undefined);
        }
      }
      try {
        context.sendCustomMessage(CAST_NAMESPACE, senderId, { v: CAST_PROTOCOL, type: 'received', seq: message.seq, audio: 1, audioCache: 1, receiverVersion: document.querySelector<HTMLMetaElement>('meta[name="sipky-tv-version"]')?.content });
      } catch { /* Odesílač může mezitím opustit relaci. */ }
    });
    context.addEventListener(framework.system.EventType.SENDER_DISCONNECTED, ({ senderId }) => {
      revisions.delete(senderId);
      if (active !== senderId) return;
      audio.stop();
      active = undefined;
      shooterPresentation.reset();
      clearEffect();
      setSnapshot(undefined);
    });
    context.start({
      disableIdleTimeout: true,
      customNamespaces: { [CAST_NAMESPACE]: framework.system.MessageType.JSON },
    });
    return () => { audio.dispose(); clearTimeout(effectTimer); };
  }, []);
  return <>
    <div className={snapshot?.game ? 'tv-display' : 'tv-display tv-display--idle'}>
      <div className="tv-stage game-screen" style={{ transform: `translate(-50%, -50%) scale(${viewport.scale})` }}>
        <TvScoreboard snapshot={snapshot} />
      </div>
    </div>
    <TvConfetti lightweight />
    <TvEffectVisual active={effect} lightweight />
  </>;
}

createRoot(document.getElementById('root')!).render(<Receiver />);
