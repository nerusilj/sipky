import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import PlayerName from './PlayerName.tsx';
import ShooterDrawWheel from './ShooterDrawWheel.tsx';
import { PencilIcon, VisitDartIcon } from './Icons.tsx';
import ClockOffIcon from './ClockOffIcon.tsx';
import MissedDartIcon from './MissedDartIcon.tsx';
import { shooterDartLabel, shooterDartPoints, shooterShotSeconds, shooterTargetLabel, shooterVariant } from '../game/shooter.ts';
import type { ShooterScore } from '../game/shooterPresentation.ts';
import { shooterCompactTarget, shooterWheelTarget } from '../game/shooterPresentation.ts';
import type { ShooterClock } from '../game/shooterStore.ts';
import { gamePanelLayout, tvPanelLayout } from '../game/panelLayout.ts';

export function shooterClockText(clock: ShooterClock): string {
  switch (clock.phase) {
    case 'off': return 'Bez časového limitu';
    case 'announcing': return '';
    case 'feedback': return '';
    case 'drawing': return clock.drawStage === 'reveal' ? 'Vylosováno' : 'Losování';
    case 'ready': return '';
    case 'countdown': return '';
    case 'running': return 'Zbývá';
    case 'paused': return '';
    case 'timeout': return 'Čas vypršel';
    case 'manual': return '';
    case 'offline': return 'Čas čeká na připojení Autodarts';
    case 'blocked': return 'Vyčkej na připravený a prázdný terč';
    case 'takeout': return 'Vytáhni šipky';
    case 'finished': return 'Hra dokončena';
    case 'bot': return '';
  }
}

export const ShooterPlayers = memo(function ShooterPlayers({ score, readOnly = false }: { score: ShooterScore; readOnly?: boolean }) {
  const activePlayer = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 1260, height: 674 });
  useLayoutEffect(() => {
    const viewport = readOnly ? list.current : list.current?.parentElement;
    if (!viewport) return;
    const update = () => {
      const width = Math.max(1, viewport.clientWidth - (readOnly ? 4 : 0)), height = Math.max(1, viewport.clientHeight - 4);
      setSize(previous => previous.width === width && previous.height === height ? previous : { width, height });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [readOnly]);
  const layout = readOnly ? tvPanelLayout(size.width, size.height, score.players.length) : gamePanelLayout(size.width, size.height);
  useEffect(() => { if (!readOnly) activePlayer.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); }, [score.current, score.finished, readOnly]);
  return <div ref={list} className={`shooter-players game-player-list--tiles${score.players.length > 1 ? ' shooter-players--many' : ''}${score.players.length > 6 ? ' shooter-players--crowded' : ''}`} style={{ '--game-player-columns': readOnly ? layout.columns : Math.min(2, score.players.length), '--game-tile-width': `${layout.tileWidth}px`, '--game-tile-height': `${layout.tileHeight}px` } as CSSProperties} aria-label="Skóre hráčů">{score.players.map((player, i) => {
    const active = !score.finished && i === score.current;
    const attempts = score.attempts[i];
    const hits = score.hitCounts?.[i] ?? score.points[i];
    return <section key={player.id} ref={active ? activePlayer : undefined} className={`shooter-player score-card game-player-card card${active ? ' active shooter-active' : ''}${score.finished && score.winners.includes(i) ? ' shooter-winner' : ''}`}
      aria-current={active ? 'true' : undefined}>
      <div className="score-head"><PlayerName {...player} avatarSeed={player.id} avatarSize={40} className="game-player-name" /></div>
      <div className="player-score-line"><strong className="shooter-player-points game-score-number" aria-label={`${player.name}: ${score.points[i]} bodů`}>{score.points[i]}</strong></div>
      <div className="game-player-stats game-player-stat-strip shooter-player-metrics">
        <span title="Úspěšné zásahy / všechny pokusy" aria-label={`${hits} zásahů z ${attempts} pokusů`}><strong>{hits} / {attempts}</strong></span>
        <span aria-label={`Úspěšnost: ${attempts ? Math.round(hits / attempts * 100) : 0} procent`}><strong>{attempts ? Math.round(hits / attempts * 100) : 0} %</strong></span>
      </div>
    </section>;
  })}</div>;
});

export function ShooterProgress({ score }: { score: ShooterScore }) {
  const rounds = score.settings.finish === 'rounds';
  const lastRound = rounds && score.round === score.settings.rounds && !score.finished;
  const description = rounds ? `Kolo ${score.round} z ${score.settings.rounds}${lastRound ? ' — poslední kolo' : ''}` : `Kolo ${score.round} — první na 15 bodů`;
  return <div className={`shooter-progress${lastRound ? ' shooter-progress--last' : ''}`} role="status" aria-label={description} title={description}>
    <strong className="game-score-number" aria-hidden="true">{score.round}{rounds && <> / {score.settings.rounds}</>}</strong>
    {lastRound && <span className="shooter-progress-caption" aria-hidden="true">Poslední kolo</span>}
    {!rounds && <span className="shooter-progress-caption" aria-hidden="true">Do 15 bodů</span>}
  </div>;
}

export const ShooterVisit = memo(function ShooterVisit({ score, selected, onSelect }: { score: ShooterScore; selected?: number; onSelect?: (index: number) => void }) {
  return <section className="visit-strip shooter-visit" aria-label="Aktuální hody">
    <ShooterProgress score={score} />
    {[0, 1, 2].map(i => {
      const dart = score.visit[i];
      const label = dart ? shooterDartLabel(dart) : undefined;
      const missed = label === 'MIMO';
      const current = !score.finished && !score.visitResult.closed && i === score.visit.length;
      return <button key={i} className={`visit-slot${dart ? ' filled' : ' empty'}${dart && score.hits[i] ? ' shooter-hit' : ''}`}
        aria-label={`${i + 1}. pokus: ${dart || current || score.finished ? `cíl ${shooterTargetLabel(score.targets[i])}, ` : ''}${dart ? `${label}, body ${shooterDartPoints(dart, score.targets[i], score.settings)}` : current ? 'na řadě' : 'neházeno'}`}
        title={dart?.timeout ? 'Čas vypršel' : missed ? 'Mimo terč' : undefined} aria-pressed={selected === i} disabled={!onSelect || !dart && !current} onClick={() => onSelect?.(i)}>
        {dart?.timeout ? <strong className="shooter-throw-symbol"><ClockOffIcon /></strong> : missed ? <strong className="shooter-throw-symbol"><MissedDartIcon /></strong> : dart ? <strong>{label}</strong> : <VisitDartIcon />}
        {selected === i && <span className="visit-edit-icon"><PencilIcon size={15} /></span>}
      </button>;
    })}
    <div className="visit-total" aria-label={`Body v kole: ${score.visitResult.points}`}><strong>{score.visitResult.points}</strong></div>
  </section>;
});

export function ShooterTarget({ score, clock, showConnectionStatus = true }: { score: ShooterScore; clock: ShooterClock; showConnectionStatus?: boolean }) {
  const completed = score.visitResult.closed || score.finished;
  const drawing = clock.phase === 'drawing';
  const sounding = clock.phase === 'feedback';
  const announcing = clock.phase === 'announcing';
  const target = shooterWheelTarget(score, clock.phase);
  const dartIndex = Math.max(0, Math.min(2, score.visit.length - Number(clock.phase === 'feedback' || completed)));
  const rotationKey = score.round * 100003 + (shooterVariant(score.settings) === 'classic' ? 0 : (score.current * 3 + dartIndex) * 1009) + (target ?? 0) * 37;
  const seconds = shooterShotSeconds(score);
  const suspended = ['paused', 'manual', 'ready', 'countdown'].includes(clock.phase) || !showConnectionStatus && clock.phase === 'offline';
  const showClock = !suspended && !drawing && !sounding && !announcing && clock.phase !== 'running' && clock.phase !== 'off' && clock.phase !== 'finished' && clock.phase !== 'bot' && (showConnectionStatus || clock.phase !== 'offline');
  const clockLabel = score.finished ? 'Hra dokončena' : completed && clock.phase === 'off' ? 'Kolo dokončeno' : clock.phase === 'off' ? '' : shooterClockText(clock);
  return <section className={`shooter-target shooter-target--wheel card${drawing ? ' shooter-target--drawing' : ''}${clock.phase === 'timeout' ? ' shooter-expired' : ''}`} aria-label="Vylosovaný cíl">
    <ShooterDrawWheel clock={clock} seconds={seconds} target={target} rotateBoard={score.settings.rotateBoard} rotationKey={rotationKey} timerKey={`${score.round}:${score.current}:${dartIndex}`} />
    {(showClock || score.finished || completed && !suspended && !drawing && !sounding && !announcing) && <div className="shooter-clock shooter-wheel-status" role="status">
      {clockLabel && <span>{clockLabel}</span>}
    </div>}
  </section>;
}

/** Mimo posuvnou pracovní plochu, pouze pro úzké PC okno. TV dál používá celé kolo. */
export function ShooterTargetSummary({ score, clock }: { score: ShooterScore; clock: ShooterClock }) {
  const target = shooterCompactTarget(score, clock);
  const running = clock.phase === 'running';
  const label = clock.phase === 'announcing' ? 'Hlášení hráče…' : clock.phase === 'drawing' && target === undefined ? 'Losování…' : '';
  const status = !['off', 'ready', 'manual', 'paused', 'offline'].includes(clock.phase) ? shooterClockText(clock) : '';
  return <section className="shooter-target-summary card" data-phase={clock.phase} aria-label="Cíl a čas">
    <span className="shooter-summary-target">{target !== undefined ? <><span>Cíl</span><strong className="game-score-number">{shooterTargetLabel(target)}</strong></> : <span role="status">{label || 'Čekání na cíl'}</span>}</span>
    {running ? <span className="shooter-summary-time" aria-label={`Zbývá ${Math.max(0, Math.ceil(clock.remainingMs / 1000))} sekund`}><strong className="game-score-number">{Math.max(0, Math.ceil(clock.remainingMs / 1000))}</strong><span>s</span></span>
      : !label && status && <span className="shooter-summary-status" role="status">{status}</span>}
  </section>;
}
