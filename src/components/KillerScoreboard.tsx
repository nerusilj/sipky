import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import PlayerName from './PlayerName.tsx';
import { PencilIcon, VisitDartIcon } from './Icons.tsx';
import type { Dart } from '../game/x01.ts';
import { dartLabel } from '../game/x01.ts';
import { killerLivesText } from '../game/killerPresentation.ts';
import type { KillerScore } from '../game/killerPresentation.ts';
import type { KillerVisit as Visit } from '../game/killer.ts';
import { gamePanelLayout, tvPanelLayout } from '../game/panelLayout.ts';

function Heart({ full }: { full: boolean }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className={full ? 'killer-heart full' : 'killer-heart'}>
    <path d="M12 21S2 15 2 8a5 5 0 0 1 10-1A5 5 0 0 1 22 8c0 7-10 13-10 13Z" />
  </svg>;
}
export function KillerScoreboard({ score, result, pending = false, readOnly = false }: { score: KillerScore; result?: Visit; pending?: boolean; readOnly?: boolean }) {
  const active = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 1260, height: 674 });
  useLayoutEffect(() => {
    const node = list.current, viewport = node?.parentElement;
    if (!node || !viewport) return;
    const update = () => {
      // Výška celé pracovní plochy nezávisí na počtu karet ani na klávesnici.
      const width = Math.max(1, node.clientWidth - 4), height = Math.max(1, (readOnly ? node : viewport).clientHeight - 4);
      setSize(previous => previous.width === width && previous.height === height ? previous : { width, height });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node); observer.observe(viewport);
    return () => observer.disconnect();
  }, [readOnly]);
  const layout = readOnly ? tvPanelLayout(size.width, size.height, score.players.length) : gamePanelLayout(size.width, size.height);
  useEffect(() => { if (!readOnly) active.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); }, [score.active, score.phase, readOnly, layout.columns, layout.tileHeight]);
  return <div ref={list} className="killer-players game-player-list--tiles"
    style={{ '--game-player-columns': Math.min(layout.columns, score.players.length), '--game-tile-width': `${layout.tileWidth}px`, '--game-tile-height': `${layout.tileHeight}px` } as CSSProperties}
    role="region" aria-label="Hráči Killeru" tabIndex={readOnly ? undefined : 0}>
    {score.players.map((p, i) => {
      const current = i === score.active, eliminated = p.lives === 0;
      const needsActivation = !eliminated && p.number !== null && !p.killer;
      const pulseActivation = needsActivation && current && score.phase === 'playing' && !pending && !result?.closed;
      const selectionError = current && result?.kind === 'selection' ? result.selectionError : undefined;
      const activation = score.settings.variant === 'easy' ? `Jakýkoli zásah ${p.number}` : `D${p.number}`;
      const number = <strong className="killer-number game-score-number" aria-label="Vlastní číslo">{p.number ?? '?'}</strong>;
      const legs = <span className="player-legs-badge" aria-label={`Vyhrané legy: ${p.legsWon}`} title="Vyhrané legy"><span>{p.legsWon}</span></span>;
      return <article key={p.player.id} ref={current ? active : undefined}
        className={`killer-player score-card game-player-card card${current ? ' active killer-active' : ''}${eliminated ? ' killer-eliminated' : ''}`}
        aria-current={current ? 'true' : undefined} aria-label={`${p.player.name}, číslo ${p.number ?? 'nevybráno'}, ${killerLivesText(p.lives)}`}>
        <div className="killer-player-heading score-head"><PlayerName {...p.player} avatarSeed={p.player.id} avatarSize={40} className="game-player-name" /></div>
        <div className="killer-player-main">
          <div className="killer-player-score player-score-line"><span className="killer-number-label">Tvoje číslo</span>{number}{legs}</div>
          <div className="killer-player-status"><span className={`killer-status${p.killer && !eliminated ? ' is-killer' : ''}${needsActivation ? ' killer-activation' : ''}${pulseActivation ? ' killer-activation--current' : ''}`}>
            {eliminated ? 'Vyřazen' : p.number === null ? selectionError === 'taken' ? 'Číslo je obsazené' : selectionError === 'miss' ? 'Neplatné číslo' : 'Výběr čísla' : p.killer ? 'Killer aktivní'
              : <><span>Pro aktivaci:</span><strong className={score.settings.variant === 'easy' ? undefined : 'killer-activation-target'}>{activation}</strong></>}</span>
            <div className="killer-lives" aria-label={`${p.lives} z ${score.settings.lives} životů`}>
              {Array.from({ length: score.settings.lives }, (_, index) => <Heart key={index} full={index < p.lives} />)}
            </div>
            <span className="killer-life-count">Životy {p.lives} / {score.settings.lives}</span>
          </div>
        </div>
      </article>;
    })}
  </div>;
}
export function KillerVisit({ darts, result, selected, onSelect, readOnly = false }: {
  darts: Dart[]; result: Visit; selected?: number; onSelect?: (index: number) => void; readOnly?: boolean;
}) {
  const damage = result.damage.reduce((a, b) => a + b, 0), selecting = result.kind === 'selection';
  return <section className="visit-strip killer-visit" aria-label={selecting ? 'Hod pro výběr čísla' : 'Aktuální hody'} aria-live="polite">
    {[0, 1, 2].map(i => {
      const label = darts[i] ? dartLabel(darts[i]) : undefined;
      const content = label ? <strong key={label} className="dart-register">{label}</strong> : <VisitDartIcon />;
      const props = { className: `visit-slot ${label ? 'filled' : 'empty'}`, 'aria-label': `${i + 1}. šipka: ${selecting && i > 0 ? 'nehází se' : label ?? 'neházeno'}` };
      return readOnly ? <div key={i} {...props}>{selecting && i > 0 ? '—' : content}</div>
        : <button key={i} {...props} aria-pressed={selected === i} disabled={!onSelect || selecting && i > 0 || !label && (i !== darts.length || result.closed)} onClick={() => onSelect?.(i)}>
          {selecting && i > 0 ? '—' : content}{selected === i && <span className="visit-edit-icon"><PencilIcon size={15} /></span>}
        </button>;
    })}
    <div className="visit-total" aria-label={selecting ? 'Výběr čísla' : `${damage} odebraných životů${result.activated ? ', aktivace Killera' : ''}${result.restored ? `, obnoveno ${killerLivesText(result.restored)}` : ''}`}>
      <strong>{selecting ? '?' : damage}</strong>{(result.activated || !!result.restored) && <span className="visit-total-detail">{[result.activated ? 'Killer' : '', result.restored ? `+${killerLivesText(result.restored)}` : ''].filter(Boolean).join(' · ')}</span>}
    </div>
  </section>;
}
