import { wedge } from './Icons.tsx';
import { memo } from 'react';

// Pořadí čísel na terči po směru hodin od dvacítky nahoře.
export const BOARD_ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
// Poloměry polí v mm (vnější okraj doublu = 170 mm).
const R = { outerBull: 16, trebleIn: 99, trebleOut: 107, doubleIn: 162, doubleOut: 170, numbers: 192 };

export interface HighlightedBed { number: number; multiplier: number }
const art = new Map<string, ReturnType<typeof boardSectorsArt>>();
const ART_LIMIT = 8;

// Omezená cache čisté geometrie, bez React elementů / vláken komponent.
// Klíč vychází z hodnot, ne z identity případně změněného pole.
export function prepareBoardSectors(highlight: HighlightedBed[]): ReturnType<typeof boardSectorsArt> {
  const key = highlight.map(bed => `${bed.number}:${bed.multiplier}`).join('|');
  const cached = art.get(key);
  if (cached) { art.delete(key); art.set(key, cached); return cached; }
  const value = boardSectorsArt(highlight);
  if (art.size >= ART_LIMIT) art.delete(art.keys().next().value!);
  art.set(key, value); return value;
}

function arc(r: number, a0: number, a1: number): string {
  const point = (deg: number) => { const t = (deg - 90) * Math.PI / 180; return `${(r * Math.cos(t)).toFixed(2)} ${(r * Math.sin(t)).toFixed(2)}`; };
  return `M${point(a0)}A${r} ${r} 0 0 1 ${point(a1)}`;
}

// Výřez terče kolem zvýrazněných čísel; zvýrazněná pole blikají (single = vnitřní i vnější single).
function boardSectorsArt(highlight: HighlightedBed[]) {
  const angleOf = (n: number) => { const i = BOARD_ORDER.indexOf(n); return (i > 10 ? i - 20 : i) * 18; };
  const angles = highlight.map(bed => angleOf(bed.number));
  const center = (Math.min(...angles) + Math.max(...angles)) / 2;
  // Zvýrazněná čísla a jedno sousední z každé strany.
  const from = Math.min(...angles) - 18, to = Math.max(...angles) + 18;
  const sectors = BOARD_ORDER.map(n => ({ n, a: angleOf(n) })).filter(s => s.a >= from && s.a <= to);
  const lit = (n: number, multiplier: number) => highlight.some(bed => bed.number === n && bed.multiplier === multiplier);
  const beds = (n: number, a: number, dark: boolean) => [
    { key: 's1', r0: R.outerBull, r1: R.trebleIn, m: 1, fill: dark ? '#1c2026' : '#2b3038' },
    { key: 't', r0: R.trebleIn, r1: R.trebleOut, m: 3, fill: dark ? '#7a3a12' : '#13584f' },
    { key: 's2', r0: R.trebleOut, r1: R.doubleIn, m: 1, fill: dark ? '#1c2026' : '#2b3038' },
    { key: 'd', r0: R.doubleIn, r1: R.doubleOut, m: 2, fill: dark ? '#7a3a12' : '#13584f' },
  ].map(bed => ({ key: `${n}${bed.key}`, d: wedge(bed.r0, bed.r1, a - 9, a + 9), fill: bed.fill, lit: lit(n, bed.m) }));
  const label = (a: number) => {
    const rad = (a - 90) * Math.PI / 180;
    return { x: R.numbers * Math.cos(rad), y: R.numbers * Math.sin(rad) };
  };
  return { center, background: wedge(0, 208, from - 9, to + 9),
    sectors: sectors.map(({ n, a }) => ({ n, a, lit: highlight.some(bed => bed.number === n), label: label(a), beds: beds(n, a, BOARD_ORDER.indexOf(n) % 2 === 0) })),
    wires: [R.outerBull, R.trebleIn, R.trebleOut, R.doubleIn, R.doubleOut].map(r => ({ r, d: arc(r, from - 9, to + 9) })),
  };
}

export default memo(function BoardSectors({ highlight }: { highlight: HighlightedBed[] }) {
  const geometry = prepareBoardSectors(highlight);
  return <svg className="board-sectors" viewBox="-150 -212 300 236" aria-hidden="true">
    <g transform={`rotate(${-geometry.center})`}>
      <path d={geometry.background} fill="#0b0d10" />
      {geometry.sectors.map(s => <g key={s.n} className={s.lit ? '' : 'sector-dim'}>{s.beds.map(bed => <path key={bed.key} d={bed.d} fill={bed.fill}
        stroke="#0b0d10" strokeWidth="2.2" strokeLinejoin="round" className={bed.lit ? 'bed-lit' : undefined} />)}</g>)}
      <g stroke="#c9ced6" strokeOpacity="0.35" strokeWidth="1" fill="none">
        {geometry.wires.map(wire => <path key={wire.r} d={wire.d} />)}
      </g>
      <circle r={R.outerBull} fill="#13584f" /><circle r="6.4" fill="#7a3a12" />
      {geometry.sectors.map(s => <text key={s.n} x={s.label.x} y={s.label.y} transform={`rotate(${s.a} ${s.label.x} ${s.label.y})`}
        className={s.lit ? 'sector-number lit' : 'sector-number'}>{s.n}</text>)}
    </g>
  </svg>;
});
