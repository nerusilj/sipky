import { dartLabel } from '../game/x01.ts';
import type { Dart } from '../game/x01.ts';
import { BOARD_NUMBERS, DARTBOARD_COLORS as colors, impactPoint, polar, ringSector, segmentHighlight } from '../game/dartboardGeometry.ts';

// Pevné segmenty / dráty / čísla mají totožnou geometrii při každém hodu.
// Sdílené JSX nepřepočítává trigonometrické funkce ani statický SVG podstrom.
const beds = <>
  <circle r="208" fill={colors.surround} />
  {BOARD_NUMBERS.map((number, index) => <g key={number}>
    <path d={ringSector(15.9, 170, index * 18)} fill={index % 2 ? colors.light : colors.dark} />
    <path d={ringSector(99, 107, index * 18)} fill={index % 2 ? colors.green : colors.red} />
    <path d={ringSector(162, 170, index * 18)} fill={index % 2 ? colors.green : colors.red} />
  </g>)}
  <circle r="15.9" fill={colors.green} /><circle r="6.35" fill={colors.red} />
</>;
const wires = <>
  <g fill="none" stroke={colors.wire} strokeWidth=".65">
    {[6.35, 15.9, 99, 107, 162, 170].map(radius => <circle key={radius} r={radius} />)}
    {BOARD_NUMBERS.map((_, index) => { const a = polar(15.9, index * 18 + 9), b = polar(170, index * 18 + 9);
      return <path key={index} d={`M${a.x} ${a.y}L${b.x} ${b.y}`} />; })}
  </g>
  <g fill={colors.numbers} fontSize="21" fontFamily="Arial, sans-serif" textAnchor="middle" dominantBaseline="central">
    {BOARD_NUMBERS.map((number, index) => { const p = polar(190, index * 18); return <text key={number} x={p.x} y={p.y}>{number}</text>; })}
  </g>
</>;

export default function Dartboard({ darts, target }: { darts: readonly Dart[]; target?: number }) {
  const shown = darts.slice(0, 3);
  return <div className="live-dartboard">
    <svg className="live-dartboard-svg" viewBox="-212 -212 424 424" role="img" aria-label="Šipkový terč se zásahy aktuálního kola">
      {beds}
      {target === 25 && <circle r="15.9" fill="var(--game-accent, #ee5836)" fillOpacity=".52" stroke="var(--game-accent-light, #ffbd9c)" strokeWidth="2" aria-label="Cíl BULL" />}
      {target !== undefined && BOARD_NUMBERS.includes(target as typeof BOARD_NUMBERS[number]) && <path
        d={ringSector(15.9, 170, BOARD_NUMBERS.indexOf(target as typeof BOARD_NUMBERS[number]) * 18)}
        fill="var(--game-accent, #ee5836)" fillOpacity=".52" stroke="var(--game-accent-light, #ffbd9c)" strokeWidth="2" aria-label={`Cíl ${target}`} />}
      {wires}
      <g stroke="#fff" fill="#fff" fillOpacity=".17" strokeWidth="1.5">
        {shown.map((dart, index) => {
          const segment = segmentHighlight(dart);
          if (segment) return <g key={index}>
            {dart.multiplier === 1 ? <><path d={ringSector(15.9, 99, segment.angle)} /><path d={ringSector(107, 162, segment.angle)} /></> : <path d={ringSector(segment.inner, segment.outer, segment.angle)} />}
          </g>;
          if (!dart.coords && !dart.bouncer && dart.number === 25) return dart.multiplier === 2
            ? <circle key={index} r="6.35" /> : <circle key={index} r="11.125" fill="none" strokeWidth="9.55" strokeOpacity=".3" />;
          return null;
        })}
      </g>
      {shown.map((dart, index) => {
        const p = impactPoint(dart);
        if (!p || Math.hypot(p.x, p.y) > 223) return null;
        return <g key={index} className="dartboard-impact" data-dart={index + 1}><title>{`${index + 1}. šipka: ${dartLabel(dart)}`}</title>
          <circle className="dartboard-impact-ring" cx={p.x} cy={p.y} r="7" fill="none" stroke="#fff" strokeWidth="1.5" pointerEvents="none" aria-hidden="true" />
          <circle cx={p.x} cy={p.y} r="3.8" fill="#fff" stroke="#10141a" strokeWidth="1.5" />
        </g>;
      })}
    </svg>
  </div>;
}
