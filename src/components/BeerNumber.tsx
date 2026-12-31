import type { CSSProperties } from 'react';
import { memo } from 'react';
import sevenUrl from '../assets/effects/radkovina-number-7.png';
import nineteenUrl from '../assets/effects/radkovina-number-19.png';
import threeUrl from '../assets/effects/radkovina-number-3.png';

const ART: Record<number, string> = { 7: sevenUrl, 19: nineteenUrl, 3: threeUrl };
// Receiver má podklady stáhnout a dekódovat už při připojení, před první oslavou.
let preloadedArt: HTMLImageElement[] | undefined;
export function preloadBeerNumbers(): void {
  if (preloadedArt) return;
  preloadedArt = Object.values(ART).map(src => {
    const image = new Image();
    image.decoding = 'async';
    image.src = src;
    void image.decode().catch(() => { /* Běžné img se při přehrání může načíst znovu. */ });
    return image;
  });
}

const BUBBLES = [31, 42, 53, 65, 37, 59, 72, 46];
const SPRAY = [[-.12, -.17], [-.085, -.235], [-.07, -.16], [-.045, -.19], [-.015, -.255], [.025, -.215], [.06, -.25], [.07, -.155], [.095, -.18], [.13, -.205]];
const TV_SPRAY = SPRAY.filter((_, i) => i % 2 === 0);

// Pevné částice používají stejné JSX / styly i při novém spuštění.
// Mount nové oslavy dál restartuje všechny původní CSS animace.
const fizz = <div className="beer-number-fizz">{BUBBLES.map((x, i) => <i key={i} style={{
  '--bubble-x': `${x}%`, '--bubble-delay': `${i * -.37}s`, '--bubble-size': `${2 + i % 3}px`,
} as CSSProperties} />)}</div>;
function spray(lightweight: boolean) {
  return (lightweight ? TV_SPRAY : SPRAY).map(([dx, dy], i) => <i key={i} style={{
    '--spray-dx': dx * 1.12, '--spray-dy': dy * 1.1, '--spray-delay': `${i * .018}s`, '--spray-size': `${4.2 + i % 3 * 1.05}px`,
  } as CSSProperties} />);
}
const fullSpray = spray(false), tvSpray = spray(true);
function bursts(vents: number[], lightweight: boolean) {
  return vents.map(x => <div key={x} className="beer-number-burst" style={{ '--vent-x': `${x}%` } as CSSProperties}>
    {lightweight ? tvSpray : fullSpray}
  </div>);
}
const fullBurst = bursts([50], false), fullDoubleBurst = bursts([26, 69], false);
const tvBurst = bursts([50], true), tvDoubleBurst = bursts([26, 69], true);

// Stejný podklad tvoří jemný skleněný obrys, stoupající pivo i masku bublinek.
export default memo(function BeerNumber({ number, lightweight = false }: { number: number; lightweight?: boolean }) {
  const art = ART[number];
  return <div className="beer-number" style={{ '--beer-number-art': `url("${art}")` } as CSSProperties}>
    {!lightweight && <div className="beer-number-glow" />}
    <img className="beer-number-glass" src={art} alt="" draggable={false} />
    <div className="beer-number-liquid"><img src={art} alt="" draggable={false} /></div>
    {!lightweight && fizz}
    {lightweight ? number === 19 ? tvDoubleBurst : tvBurst : number === 19 ? fullDoubleBurst : fullBurst}
  </div>;
});
