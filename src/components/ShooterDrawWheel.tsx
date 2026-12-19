import type { CSSProperties } from 'react';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { DARTBOARD_COLORS } from '../game/dartboardGeometry.ts';
import { shooterTargetLabel } from '../game/shooter.ts';
import { SHOOTER_DRAW_MS, SHOOTER_DRAW_SPIN_MS, SHOOTER_WHEEL_TARGETS, shooterBoardAngle, shooterWheelAngle } from '../game/shooterDraw.ts';
import type { ShooterClock } from '../game/shooterStore.ts';
import { SHOOTER_SHOT_FEEDBACK_MS } from '../game/shooterShotFeedback.ts';
import type { ShooterShotFeedback } from '../game/shooterShotFeedback.ts';

function point(radius: number, angle: number) {
  const radians = (angle - 90) * Math.PI / 180;
  return { x: 240 + radius * Math.cos(radians), y: 240 + radius * Math.sin(radians) };
}
function sector(inner: number, outer: number, start: number, end: number) {
  const a = point(outer, start), b = point(outer, end), c = point(inner, end), d = point(inner, start);
  return `M${a.x},${a.y}A${outer},${outer} 0 0 1 ${b.x},${b.y}L${c.x},${c.y}A${inner},${inner} 0 0 0 ${d.x},${d.y}Z`;
}
function arc(radius: number, start: number, end: number) {
  const a = point(radius, start), b = point(radius, end);
  return `M${a.x},${a.y}A${radius},${radius} 0 0 1 ${b.x},${b.y}`;
}

export default function ShooterDrawWheel({ clock, seconds, target, rotateBoard = false, rotationKey = 0 }: { clock: ShooterClock; seconds: number; target: number | undefined; rotateBoard?: boolean; rotationKey?: number }) {
  const glowId = `shooter-wheel-glow-${useId().replace(/:/g, '')}`;
  const motion = useRef({ spinning: false, base: 0, angle: 0, boardBase: 0, boardAngle: 0, target: undefined as number | undefined });
  const [frame, setFrame] = useState({ clock, elapsed: 0 });
  const lastFeedback = useRef(clock.shotFeedback?.id);
  const [shotPulse, setShotPulse] = useState<ShooterShotFeedback>();
  useEffect(() => {
    const cue = clock.shotFeedback;
    if (!cue) { setShotPulse(undefined); return; }
    if (cue.id === lastFeedback.current) return;
    lastFeedback.current = cue.id;
    const remaining = Math.min(SHOOTER_SHOT_FEEDBACK_MS, SHOOTER_SHOT_FEEDBACK_MS - (Date.now() - cue.at));
    if (remaining <= 0) { setShotPulse(undefined); return; }
    setShotPulse(cue);
    const timer = setTimeout(() => setShotPulse(undefined), remaining);
    return () => clearTimeout(timer);
  }, [clock.shotFeedback?.id]);
  const spinning = clock.phase === 'drawing';
  const shownTarget = clock.phase === 'announcing' ? motion.current.target : target;
  const revealed = shownTarget !== undefined && (!spinning || clock.drawStage === 'reveal' || clock.remainingMs <= SHOOTER_DRAW_MS - SHOOTER_DRAW_SPIN_MS);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const timed = clock.phase === 'running' && seconds > 0;
  // Store / TV posílají čas po 100 ms; světlo i časový prstenec mezi nimi plynule pokračují.
  useEffect(() => {
    if ((!timed && (!spinning || revealed)) || reducedMotion) return;
    const startedAt = performance.now();
    let request: number;
    const update = () => {
      const elapsed = performance.now() - startedAt;
      setFrame({ clock, elapsed });
      if (elapsed < clock.remainingMs - (timed ? 0 : SHOOTER_DRAW_MS - SHOOTER_DRAW_SPIN_MS)) request = requestAnimationFrame(update);
    };
    request = requestAnimationFrame(update);
    return () => cancelAnimationFrame(request);
  }, [clock, spinning, revealed, reducedMotion, timed]);
  const elapsed = frame.clock === clock ? frame.elapsed : 0;
  const timeLeft = Math.max(0, Math.min(1, (clock.remainingMs - elapsed) / (seconds * 1000 || 1)));
  const timerLength = 2 * Math.PI * 274;
  const progress = spinning ? Math.max(0, Math.min(1, (SHOOTER_DRAW_MS - clock.remainingMs + elapsed) / SHOOTER_DRAW_SPIN_MS)) : 1;
  const targets = SHOOTER_WHEEL_TARGETS;
  const base = spinning && !motion.current.spinning ? motion.current.angle : motion.current.base;
  // BULL nemá výseč: světlo dokončí oběh u 20 a v poslední pětině se stáhne do středu.
  const boardBase = spinning && !motion.current.spinning ? motion.current.boardAngle : motion.current.boardBase;
  const boardEndAngle = rotateBoard && !reducedMotion ? shooterBoardAngle(rotationKey, 1, boardBase) : 0;
  // Výběr obíhá po směru i při protisměrném pohybu terče a skončí u jeho cíle.
  const targetAngle = clock.phase === 'announcing' || shownTarget === undefined ? motion.current.angle : shooterWheelAngle(targets, shownTarget === 25 ? 20 : shownTarget, progress, true, base, boardEndAngle);
  const boardAngle = !rotateBoard || reducedMotion ? 0 : clock.phase === 'announcing' || shownTarget === undefined ? motion.current.boardAngle : shooterBoardAngle(rotationKey, progress, boardBase);
  useLayoutEffect(() => { motion.current = { spinning, base, angle: targetAngle, boardBase, boardAngle, target: revealed ? shownTarget : motion.current.target }; }, [spinning, base, targetAngle, boardBase, boardAngle, revealed, shownTarget]);
  const selecting = spinning && !revealed;
  const collapse = shownTarget === 25 ? Math.max(0, Math.min(1, (progress - .8) / .2)) : 0;
  const bullChosen = revealed && shownTarget === 25;
  const step = 360 / targets.length;
  // Zvětšená výseč i číslo se kreslí nad sousedy, středový BULL má stále vlastní vrstvu.
  const orderedTargets = revealed ? [...targets].sort((a, b) => Number(a === shownTarget) - Number(b === shownTarget)) : targets;
  return <div className={`shooter-draw-wheel${spinning ? ' is-spinning' : ''}${selecting ? ' is-selecting' : ''}${revealed ? ' is-revealed' : ''}${shownTarget === undefined ? ' is-concealed' : ''}`} role="status" aria-live="polite"
    aria-label={clock.phase === 'announcing' ? 'Hlášení hráče' : revealed ? `Cíl ${shooterTargetLabel(shownTarget!)}` : 'Losuji cíl'}>
    <svg className="shooter-wheel-svg" viewBox="-40 -40 560 560" aria-hidden="true" style={Object.fromEntries(Object.entries(DARTBOARD_COLORS).map(([name,value])=>[`--wheel-${name}`,value])) as CSSProperties}>
      <defs><filter id={glowId} filterUnits="userSpaceOnUse" x="-40" y="-40" width="560" height="560">
        <feGaussianBlur stdDeviation="4.5" result="halo" />
        <feGaussianBlur stdDeviation="1.8" result="glow" />
        <feMerge><feMergeNode in="halo" /><feMergeNode in="glow" /><feMergeNode in="SourceGraphic" /></feMerge>
      </filter></defs>
      <circle className="shooter-wheel-halo" cx="240" cy="240" r="244" />
      <circle className="shooter-wheel-track" cx="240" cy="240" r="238" />
      <g className="shooter-wheel-lights">{Array.from({ length: 60 }, (_, i) => {
        const p = point(238, i * 6);
        return <circle key={i} cx={p.x} cy={p.y} r={i % 3 ? 1 : 2} className={i % 3 ? undefined : 'is-major'} />;
      })}</g>
      <circle className="shooter-wheel-rim" cx="240" cy="240" r="230" />
      <g className="shooter-wheel-board" transform={`rotate(${boardAngle} 240 240)`}>
      <g className="shooter-wheel-targets">
        {orderedTargets.map(target => {
          const i = targets.indexOf(target);
          const chosen = revealed && target === shownTarget;
          const angle = i * step, p = point(chosen ? 204 : 209, angle);
          return <g key={target} className={`shooter-wheel-sector${i % 2 ? ' is-light' : ''}${chosen ? ' is-chosen' : ''}`}>
            <path d={sector(14, 180, angle - step / 2, angle + step / 2)} />
            <path className="shooter-wheel-triple" d={sector(104, 113, angle - step / 2, angle + step / 2)} />
            <path className="shooter-wheel-double" d={sector(168, 180, angle - step / 2, angle + step / 2)} />
            {chosen && <path className="shooter-wheel-number-band" d={sector(182, 234, angle - step / 2, angle + step / 2)} />}
            {chosen && <path className="shooter-wheel-result-outline" d={sector(14, 234, angle - step / 2, angle + step / 2)} />}
            <text x={p.x} y={p.y} transform={`rotate(${angle} ${p.x} ${p.y})`} dominantBaseline="central" textAnchor="middle">{target}</text>
          </g>;
        })}
      </g>
      {selecting && !reducedMotion && <g className="shooter-wheel-sweep" transform={`rotate(${-targetAngle - boardAngle} 240 240)`}>
        <path className="shooter-wheel-beam" d={sector(20, 238, -7.8, 7.8)} opacity={(.12 + .08 * (1 - progress)) * (1 - collapse)} />
        <g filter={`url(#${glowId})`}>
        <g className="shooter-wheel-blade" opacity={.85 * (1 - collapse)}
          transform={`translate(240 240) scale(${1 - collapse}) translate(-240 -240)`}>
          <path className="shooter-wheel-blade-glow" d="M240 216V2" />
          <path className="shooter-wheel-blade-core" d="M240 216V2" />
        </g>
        <g className="shooter-wheel-comet" opacity={.85 * (1 - collapse * .3)}
          transform={`translate(240 240) scale(${1 - collapse}) translate(-240 -240)`}>
          {Array.from({ length: 16 }, (_, i) => <g key={i} opacity={Math.pow((i + 1) / 16, 1.6)}>
            <path d={arc(238, -90 + i * 5.6, -85 + i * 5.6)} strokeWidth={12 + i * .25} />
            <path className="shooter-wheel-comet-core" d={arc(238, -90 + i * 5.6, -85 + i * 5.6)} strokeWidth={3 + i * .1} opacity={.55 + i / 34} />
          </g>)}
          <circle className="shooter-wheel-comet-head" cx="240" cy="2" r="7.5" />
          <circle className="shooter-wheel-comet-head-core" cx="240" cy="2" r="4.5" />
        </g>
        </g>
      </g>}
      </g>
      <g className={`shooter-wheel-bull${bullChosen ? ' is-chosen' : ''}`} transform="translate(240 240)">
        <circle className="shooter-wheel-bull-outer" r={bullChosen ? 54 : 20} />
        <circle className="shooter-wheel-bull-inner" r={bullChosen ? 24 : 8} />
        {bullChosen && <text className="shooter-wheel-bull-result" dominantBaseline="central" textAnchor="middle">BULL</text>}
      </g>
      <circle className="shooter-wheel-pulse" cx="240" cy="240" r="238" />
      {timed && <g className={`shooter-wheel-timer${timeLeft <= .25 ? ' is-urgent' : ''}`} transform="rotate(-90 240 240)">
        <circle className="shooter-wheel-timer-track" cx="240" cy="240" r="274" />
        {timeLeft > 0 && <circle className="shooter-wheel-timer-remaining" cx="240" cy="240" r="274"
          strokeDasharray={`${timeLeft * timerLength} ${timerLength}`} strokeDashoffset={-(1 - timeLeft) * timerLength} />}
      </g>}
      {shotPulse && !['paused', 'manual', 'offline', 'blocked'].includes(clock.phase) && <g key={shotPulse.id}
        className={`shooter-wheel-shot-feedback${shotPulse.hit ? ' is-hit' : ' is-miss'}`}>
        <circle className="shooter-wheel-shot-halo" cx="240" cy="240" r="274" />
        <circle className="shooter-wheel-shot-edge" cx="240" cy="240" r="274" />
      </g>}
    </svg>
    {timed && <span className="sr-only" role="progressbar" aria-live="off" aria-label="Zbývající čas na hod" aria-valuemin={0} aria-valuemax={seconds} aria-valuenow={Math.ceil(clock.remainingMs / 1000)} />}
  </div>;
}
