import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import PlayerName from './PlayerName.tsx';
import Dartboard from './Dartboard.tsx';
import ShooterDrawWheel from './ShooterDrawWheel.tsx';
import { PencilIcon, VisitDartIcon } from './Icons.tsx';
import { shooterDartLabel, shooterDartPoints, shooterShotSeconds, shooterTargetLabel } from '../game/shooter.ts';
import type { ShooterScore } from '../game/shooterPresentation.ts';
import type { ShooterClock } from '../game/shooterStore.ts';

export function shooterClockText(clock: ShooterClock): string {
  switch (clock.phase) {
    case 'off': return 'Bez časového limitu';
    case 'drawing': return clock.drawStage === 'reveal' ? 'Vylosováno' : 'Losování';
    case 'ready': return 'Připrav se na hod';
    case 'countdown': return 'Připrav se';
    case 'running': return 'Zbývá';
    case 'paused': return 'Pozastaveno';
    case 'timeout': return 'Čas vypršel';
    case 'manual': return 'Pozastaveno';
    case 'offline': return 'Čas čeká na připojení Autodarts';
    case 'blocked': return 'Vyčkej na připravený a prázdný terč';
    case 'takeout': return 'Vytáhni šipky';
    case 'finished': return 'Hra dokončena';
    case 'bot': return 'Hraje bot';
  }
}

export function ShooterPlayers({ score, readOnly = false }: { score: ShooterScore; readOnly?: boolean }) {
  const activePlayer = useRef<HTMLElement>(null);
  useEffect(() => { if (!readOnly) activePlayer.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); }, [score.current, score.finished, readOnly]);
  return <div className={`shooter-players${score.players.length > 4 ? ' shooter-players--many' : ''}`} style={{ '--shooter-player-count': score.players.length, '--shooter-player-rows': Math.ceil(score.players.length / 2) } as CSSProperties} aria-label="Skóre hráčů">{score.players.map((player, i) => {
    const active = !score.finished && i === score.current;
    const attempts = score.attempts[i];
    const hits = score.hitCounts?.[i] ?? score.points[i];
    return <section key={player.id} ref={active ? activePlayer : undefined} className={`shooter-player score-card game-player-card card${active ? ' active shooter-active' : ''}${score.finished && score.winners.includes(i) ? ' shooter-winner' : ''}`}
      aria-current={active ? 'true' : undefined}>
      <div className="score-head"><PlayerName {...player} avatarSeed={player.id} avatarSize={40} className="game-player-name" /></div>
      <div className="player-score-line"><strong className="shooter-player-points game-score-number" aria-label={`${player.name}: ${score.points[i]} bodů`}>{score.points[i]}</strong></div>
      <div className="game-player-stats shooter-player-metrics">
        <span title="Úspěšné zásahy / všechny pokusy"><span className="game-stat-label">Zásahy</span><strong>{hits} / {attempts}</strong></span>
        <span aria-label={`Úspěšnost: ${attempts ? Math.round(hits / attempts * 100) : 0} procent`}><strong>{attempts ? Math.round(hits / attempts * 100) : 0} %</strong></span>
      </div>
    </section>;
  })}</div>;
}

export function ShooterVisit({ score, selected, onSelect }: { score: ShooterScore; selected?: number; onSelect?: (index: number) => void }) {
  return <section className="visit-strip shooter-visit" aria-label="Aktuální hody">
    {[0, 1, 2].map(i => {
      const dart = score.visit[i];
      const current = !score.finished && !score.visitResult.closed && i === score.visit.length;
      return <button key={i} className={`visit-slot${dart ? ' filled' : ' empty'}${dart && score.hits[i] ? ' shooter-hit' : ''}`}
        aria-label={`${i + 1}. pokus: ${dart || current || score.finished ? `cíl ${shooterTargetLabel(score.targets[i])}, ` : ''}${dart ? `${shooterDartLabel(dart)}, body ${shooterDartPoints(dart, score.targets[i], score.settings)}` : current ? 'na řadě' : 'neházeno'}`}
        aria-pressed={selected === i} disabled={!onSelect || !dart && !current} onClick={() => onSelect?.(i)}>
        {dart ? <strong>{shooterDartLabel(dart)}</strong> : <VisitDartIcon />}
        {selected === i && <span className="visit-edit-icon"><PencilIcon size={15} /></span>}
      </button>;
    })}
    <div className="visit-total" aria-label={`Body v kole: ${score.visitResult.points}`}><strong>{score.visitResult.points}</strong></div>
  </section>;
}

export function ShooterTarget({ score, clock, showBoard = true, showConnectionStatus = true }: { score: ShooterScore; clock: ShooterClock; showBoard?: boolean; showConnectionStatus?: boolean }) {
  const completed = score.visitResult.closed || score.finished;
  const drawing = clock.phase === 'drawing';
  const countingDown = clock.phase === 'countdown';
  const randomTime = score.settings.seconds === 'random';
  const seconds = shooterShotSeconds(score);
  const showClock = !drawing && !countingDown && clock.phase !== 'off' && clock.phase !== 'finished' && clock.phase !== 'bot' && (showConnectionStatus || clock.phase !== 'offline');
  return <section className={`shooter-target card${drawing ? ' shooter-target--drawing' : ''}${!showBoard ? ' shooter-target--no-board' : ''}${clock.phase === 'timeout' ? ' shooter-expired' : ''}`} aria-label="Vylosovaný cíl">
    {drawing ? <ShooterDrawWheel score={score} clock={clock} seconds={seconds} /> : <>
      <div className="shooter-target-number" aria-live="polite">
        {(countingDown || score.finished || completed) && <span className="shooter-target-label">{countingDown ? 'Připrav se' : score.finished ? 'Konec hry' : 'Body v kole'}</span>}
        <strong className={`game-score-number${!countingDown && !completed && score.target === 25 ? ' shooter-bull-target' : ''}`}>{countingDown ? Math.max(1, Math.ceil(clock.remainingMs / 1000)) : completed ? score.visitResult.points : score.target === undefined ? '—' : shooterTargetLabel(score.target)}</strong>
        {countingDown && <span className="shooter-countdown-target" aria-label={`Cíl ${shooterTargetLabel(score.target ?? 0)}`}><VisitDartIcon /><span className="game-score-number">{shooterTargetLabel(score.target ?? 0)}</span></span>}
        {!completed && randomTime && <div className="shooter-time-draw" aria-label={`Čas na šipku ${seconds} sekund`}><strong className="game-score-number">{seconds} s</strong></div>}
      </div>
      {showBoard && <div className="shooter-target-board"><Dartboard darts={score.visit.filter(d => !d.timeout && !d.skipped)} target={score.target} /></div>}
    </>}
    {showClock && <div className="shooter-clock" role="status">
      <span>{completed && clock.phase === 'off' ? 'Kolo dokončeno' : shooterClockText(clock)}</span>
      {clock.phase === 'running' && <strong className="game-score-number">{(clock.remainingMs / 1000).toFixed(1).replace('.', ',')}<small> s</small></strong>}
      {clock.phase === 'running' && <progress aria-label="Zbývající čas" max={seconds * 1000} value={clock.remainingMs} />}
    </div>}
  </section>;
}
