import { useEffect, useRef } from 'react';
import PlayerName from './PlayerName.tsx';
import { PencilIcon, VisitDartIcon } from './Icons.tsx';
import type { Dart } from '../game/x01.ts';
import { dartLabel } from '../game/x01.ts';
import { killerHint, killerLivesText } from '../game/killerPresentation.ts';
import type { KillerScore } from '../game/killerPresentation.ts';
import type { KillerVisit as Visit } from '../game/killer.ts';

function Heart({ full }: { full: boolean }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className={full ? 'killer-heart full' : 'killer-heart'}>
    <path d="M12 21S2 15 2 8a5 5 0 0 1 10-1A5 5 0 0 1 22 8c0 7-10 13-10 13Z" />
  </svg>;
}
export function KillerScoreboard({ score, readOnly = false }: { score: KillerScore; readOnly?: boolean }) {
  const active = useRef<HTMLElement>(null);
  useEffect(() => { if (!readOnly) active.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); }, [score.active, score.phase, readOnly]);
  return <div className="killer-players" role="region" aria-label="Hráči Killeru" tabIndex={readOnly ? undefined : 0}>
    {score.players.map((p, i) => {
      const current = i === score.active, eliminated = p.lives === 0;
      return <article key={p.player.id} ref={current ? active : undefined}
        className={`killer-player score-card game-player-card card${current ? ' active killer-active' : ''}${eliminated ? ' killer-eliminated' : ''}`}
        aria-current={current ? 'true' : undefined} aria-label={`${p.player.name}, číslo ${p.number ?? 'nevybráno'}, ${killerLivesText(p.lives)}`}>
        <div className="killer-player-heading score-head"><PlayerName {...p.player} avatarSeed={p.player.id} avatarSize={40} className="game-player-name" />
          <span className="player-legs-badge" aria-label={`Vyhrané legy: ${p.legsWon}`} title="Vyhrané legy"><span>{p.legsWon}</span></span></div>
        <div className="killer-player-main player-score-line"><strong className="killer-number game-score-number" aria-label="Vlastní číslo">{p.number ?? '?'}</strong>
          <div className="killer-player-status"><span className={`killer-status${p.killer && !eliminated ? ' is-killer' : ''}`}>
            {eliminated ? 'Vyřazen' : p.number === null ? 'Výběr čísla' : p.killer ? 'Killer' : 'Čeká na aktivaci'}</span>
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
export function KillerGuide({ score, result, pending }: { score: KillerScore; result?: Visit; pending?: boolean }) {
  const targets = score.active === undefined || !score.players[score.active].killer ? []
    : score.players.filter((p, i) => i !== score.active && p.lives > 0);
  return <section className="killer-guide card" aria-label="Pokyn pro hráče" aria-live="polite">
    <p>{result?.kind === 'selection' && result.darts.length
      ? result.selectionError === 'taken' ? 'Číslo je obsazené. Po vytažení šipky zkuste jiné.'
        : result.selectionError === 'miss' ? 'Zasáhněte volné číslo 1–20. Po vytažení šipky zkuste znovu.'
          : `Vybrané číslo: ${result.selection}. ${pending ? 'Potvrzuji…' : 'Vytáhněte šipku.'}`
      : result?.checkout && score.winner === undefined ? 'Poslední soupeř je vyřazen. Potvrzuji vítězný hod…'
        : result?.closed && score.winner === undefined ? 'Tah je dokončený. Vytáhněte šipky nebo potvrďte Další hráč.'
        : killerHint(score)}</p>
    {targets.length > 0 && score.winner === undefined && <div className="killer-targets" aria-label="Čísla soupeřů">
      {targets.map(p => <span key={p.player.id}><strong>{score.settings.variant === 'double' ? 'D' : ''}{p.number}</strong>{p.player.name}</span>)}
    </div>}
  </section>;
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
    <div className="visit-total" aria-label={selecting ? 'Výběr čísla' : `${damage} odebraných životů${result.activated ? ', aktivace Killera' : ''}`}>
      <strong>{selecting ? '?' : damage}</strong>{result.activated && <span className="visit-total-detail">Killer</span>}
    </div>
  </section>;
}
