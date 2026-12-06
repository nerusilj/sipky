import type { CSSProperties } from 'react';
import { DARTBOARD_COLORS } from '../game/dartboardGeometry.ts';
import { shooterTargetLabel, shooterVariant } from '../game/shooter.ts';
import { SHOOTER_DRAW_MS, SHOOTER_DRAW_SPIN_MS, SHOOTER_WHEEL_TARGETS, shooterWheelAngle, shooterWheelValue } from '../game/shooterDraw.ts';
import type { ShooterScore } from '../game/shooterPresentation.ts';
import type { ShooterClock } from '../game/shooterStore.ts';

function point(radius: number, angle: number) {
  const radians = (angle - 90) * Math.PI / 180;
  return { x: 240 + radius * Math.cos(radians), y: 240 + radius * Math.sin(radians) };
}
function sector(inner: number, outer: number, start: number, end: number) {
  const a = point(outer, start), b = point(outer, end), c = point(inner, end), d = point(inner, start);
  return `M${a.x},${a.y}A${outer},${outer} 0 0 1 ${b.x},${b.y}L${c.x},${c.y}A${inner},${inner} 0 0 0 ${d.x},${d.y}Z`;
}

export default function ShooterDrawWheel({ score, clock, seconds }: { score: ShooterScore; clock: ShooterClock; seconds: number }) {
  const revealed = clock.drawStage === 'reveal' || clock.remainingMs <= SHOOTER_DRAW_MS - SHOOTER_DRAW_SPIN_MS;
  const progress = Math.max(0, Math.min(1, (SHOOTER_DRAW_MS - clock.remainingMs) / SHOOTER_DRAW_SPIN_MS));
  const targets = [...SHOOTER_WHEEL_TARGETS, ...(shooterVariant(score.settings) === 'classic' ? [25] : [])];
  const targetAngle = shooterWheelAngle(targets, score.target ?? targets[0], progress);
  const shownTarget = revealed ? score.target : shooterWheelValue(targets, targetAngle);
  const showSeconds = revealed && seconds > 0;
  const step = 360 / targets.length;
  return <div className={`shooter-draw-wheel${revealed ? ' is-revealed' : ''}`} role="status" aria-live="polite"
    aria-label={revealed ? `Vylosováno: cíl ${shooterTargetLabel(score.target ?? 0)}${seconds ? `, ${seconds} sekund` : ''}` : 'Losuji cíl'}>
    <div className="shooter-draw-heading" aria-hidden="true">{revealed ? 'Vylosováno' : 'Losujeme cíl'}</div>
    <svg className="shooter-wheel-svg" viewBox="0 0 480 480" aria-hidden="true" style={Object.fromEntries(Object.entries(DARTBOARD_COLORS).map(([name,value])=>[`--wheel-${name}`,value])) as CSSProperties}>
      <circle className="shooter-wheel-halo" cx="240" cy="240" r="232" />
      <circle className="shooter-wheel-rim" cx="240" cy="240" r="230" />
      <g className="shooter-wheel-rotor shooter-wheel-targets" style={{ transform: `rotate(${targetAngle}deg)` }}>
        {targets.map((target, i) => {
          const angle = i * step, p = point(216, angle);
          const chosen = revealed && target === score.target;
          return <g key={target} className={`shooter-wheel-sector${i % 2 ? ' is-light' : ''}${chosen ? ' is-chosen' : ''}`}>
            <path d={sector(20, 198, angle - step / 2, angle + step / 2)} />
            <path className="shooter-wheel-triple" d={sector(115, 124, angle - step / 2, angle + step / 2)} />
            <path className="shooter-wheel-double" d={sector(186, 198, angle - step / 2, angle + step / 2)} />
            <text x={p.x} y={p.y} transform={`rotate(${angle} ${p.x} ${p.y})`} dominantBaseline="central" textAnchor="middle">{target === 25 ? 'B' : target}</text>
          </g>;
        })}
      </g>
      <circle className="shooter-wheel-hub" cx="240" cy="240" r="59" />
      <text className={`shooter-wheel-center${shownTarget === 25 ? ' is-bull' : ''}`} x="240" y={showSeconds ? 226 : 244} textAnchor="middle" dominantBaseline="central">{shownTarget === 25 ? 'BULL' : shownTarget}</text>
      {showSeconds && <text className="shooter-wheel-center-time" x="240" y="279" textAnchor="middle">{seconds} s</text>}
      <text className="shooter-wheel-reduced-placeholder" x="240" y="244" textAnchor="middle" dominantBaseline="central">?</text>
      <path className="shooter-wheel-pointer" d="M228 38H252L240 56Z" />
    </svg>
  </div>;
}
