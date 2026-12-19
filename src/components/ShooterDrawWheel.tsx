import type { CSSProperties } from 'react';
import { memo, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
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
const colors = Object.fromEntries(Object.entries(DARTBOARD_COLORS).map(([name,value])=>[`--wheel-${name}`,value])) as CSSProperties;
const sectors = SHOOTER_WHEEL_TARGETS.map((target, i) => {
  const angle = i * 18;
  return { target, i, angle, normal: point(209, angle), chosen: point(204, angle),
    body: sector(14,180,angle-9,angle+9), triple: sector(104,113,angle-9,angle+9), double: sector(168,180,angle-9,angle+9),
    band: sector(182,234,angle-9,angle+9), outline: sector(14,234,angle-9,angle+9) };
});
const lights = Array.from({length:60},(_,i)=>({...point(238,i*6),major:i%3===0}));
const comet = Array.from({length:16},(_,i)=>({path:arc(238,-90+i*5.6,-85+i*5.6),opacity:Math.pow((i+1)/16,1.6),glow:12+i*.25,core:3+i*.1,coreOpacity:.55+i/34}));
const timerLength = 2 * Math.PI * 274;
// x(t) = t, y(t) = 1 - (1-t)^3: shodná křivka jako shooterWheelAngle / shooterBoardAngle.
const spinTiming: KeyframeAnimationOptions = { duration:SHOOTER_DRAW_SPIN_MS, easing:'cubic-bezier(0.3333333333,1,0.6666666667,1)', fill:'forwards' };
const rotation = (angle:number) => `rotate(${angle}deg)`;
const Backdrop = memo(function Backdrop() {
  return <svg className="shooter-wheel-svg" viewBox="-40 -40 560 560" aria-hidden="true">
    <circle className="shooter-wheel-halo" cx="240" cy="240" r="244" />
    <circle className="shooter-wheel-track" cx="240" cy="240" r="238" />
    <g className="shooter-wheel-lights">{lights.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r={p.major?2:1} className={p.major?'is-major':undefined}/>)}</g>
    <circle className="shooter-wheel-rim" cx="240" cy="240" r="230" />
  </svg>;
});
const Board = memo(function Board({target,revealed}:{target:number|undefined;revealed:boolean}) {
  const ordered = revealed ? [...sectors.filter(s=>s.target!==target),...sectors.filter(s=>s.target===target)] : sectors;
  return <svg className="shooter-wheel-svg" viewBox="-40 -40 560 560" aria-hidden="true"><g className="shooter-wheel-targets">
    {ordered.map(s=>{const chosen=revealed&&s.target===target,p=chosen?s.chosen:s.normal;return <g key={s.target} className={`shooter-wheel-sector${s.i%2?' is-light':''}${chosen?' is-chosen':''}`}>
      <path d={s.body}/><path className="shooter-wheel-triple" d={s.triple}/><path className="shooter-wheel-double" d={s.double}/>
      {chosen&&<path className="shooter-wheel-number-band" d={s.band}/>} {chosen&&<path className="shooter-wheel-result-outline" d={s.outline}/>}
      <text x={p.x} y={p.y} transform={`rotate(${s.angle} ${p.x} ${p.y})`} dominantBaseline="central" textAnchor="middle">{s.target}</text>
    </g>;})}
  </g></svg>;
});
const Sweep = memo(function Sweep({glowId}:{glowId:string}) {
  return <svg className="shooter-wheel-svg" viewBox="-40 -40 560 560" aria-hidden="true">
    <defs><filter id={glowId} filterUnits="userSpaceOnUse" x="-40" y="-40" width="560" height="560">
      <feGaussianBlur stdDeviation="4.5" result="halo"/><feGaussianBlur stdDeviation="1.8" result="glow"/>
      <feMerge><feMergeNode in="halo"/><feMergeNode in="glow"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter></defs>
    <path className="shooter-wheel-beam" d={sector(20,238,-7.8,7.8)} opacity=".2"/>
    <g filter={`url(#${glowId})`}>
      <g className="shooter-wheel-blade"><path className="shooter-wheel-blade-glow" d="M240 216V2"/><path className="shooter-wheel-blade-core" d="M240 216V2"/></g>
      <g className="shooter-wheel-comet">{comet.map((p,i)=><g key={i} opacity={p.opacity}>
        <path d={p.path} strokeWidth={p.glow}/><path className="shooter-wheel-comet-core" d={p.path} strokeWidth={p.core} opacity={p.coreOpacity}/>
      </g>)}<circle className="shooter-wheel-comet-head" cx="240" cy="2" r="7.5"/><circle className="shooter-wheel-comet-head-core" cx="240" cy="2" r="4.5"/></g>
    </g>
  </svg>;
});
interface Spin {
  key:string; rotationKey:number; base:number; boardBase:number; boardEnd:number; target:number;
  sweep:Animation; board?:Animation; collapse?:Animation;
}

export default function ShooterDrawWheel({ clock, seconds, target, rotateBoard = false, rotationKey = 0, timerKey = '' }: { clock: ShooterClock; seconds: number; target: number | undefined; rotateBoard?: boolean; rotationKey?: number; timerKey?: string }) {
  const glowId = `shooter-wheel-glow-${useId().replace(/:/g, '')}`;
  const boardLayer = useRef<HTMLDivElement>(null), sweepLayer = useRef<HTMLDivElement>(null), sweepArt = useRef<HTMLDivElement>(null);
  const timer = useRef<SVGCircleElement>(null);
  const motion = useRef({spinning:false,key:'',base:0,angle:0,boardBase:0,boardAngle:0,target:undefined as number|undefined});
  const spin = useRef<Spin | undefined>(undefined);
  const countdown = useRef<{key:string;animation:Animation} | undefined>(undefined);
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
    const timeout = setTimeout(() => setShotPulse(undefined), remaining);
    return () => clearTimeout(timeout);
  }, [clock.shotFeedback?.id]);
  const spinning = clock.phase === 'drawing';
  const shownTarget = clock.phase === 'announcing' ? motion.current.target : target;
  const revealed = shownTarget !== undefined && (!spinning || clock.drawStage === 'reveal' || clock.remainingMs <= SHOOTER_DRAW_MS - SHOOTER_DRAW_SPIN_MS);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const timed = clock.phase === 'running' && seconds > 0;
  const timeLeft = Math.max(0, Math.min(1, clock.remainingMs / (seconds * 1000 || 1)));
  const selecting = spinning && !revealed;
  const bullChosen = revealed && shownTarget === 25;

  // Jediná animace pro celý los. Nové TV snapshoty ji každých 100 ms nerestartují.
  // Otáčí se HTML vrstvy, statický SVG terč / světelný filtr se do Reactu nevrací po snímcích.
  useLayoutEffect(() => {
    const m=motion.current, running=spin.current;
    if(running){
      const p=Math.max(0,Math.min(1,Number(running.sweep.currentTime??0)/SHOOTER_DRAW_SPIN_MS));
      m.angle=shooterWheelAngle(SHOOTER_WHEEL_TARGETS,running.target,p,true,running.base,running.boardEnd);
      m.boardAngle=running.board?shooterBoardAngle(running.rotationKey,p,running.boardBase):0;
    }
    const key=`${rotationKey}:${shownTarget}:${rotateBoard}:${reducedMotion}`;
    if(spinning&&(!m.spinning||m.key!==key)){m.base=m.angle;m.boardBase=m.boardAngle;}
    m.spinning=spinning;m.key=key;
    const stop=()=>{spin.current?.sweep.cancel();spin.current?.board?.cancel();spin.current?.collapse?.cancel();spin.current=undefined;};
    if(selecting&&!reducedMotion&&shownTarget!==undefined&&sweepLayer.current){
      if(!running||running.key!==key){
        stop();
        const selected=shownTarget===25?20:shownTarget;
        const boardEnd=rotateBoard?shooterBoardAngle(rotationKey,1,m.boardBase):0;
        const end=shooterWheelAngle(SHOOTER_WHEEL_TARGETS,selected,1,true,m.base,boardEnd);
        const elapsed=Math.max(0,Math.min(SHOOTER_DRAW_SPIN_MS,SHOOTER_DRAW_MS-clock.remainingMs));
        const sweep=sweepLayer.current.animate([{transform:rotation(-m.base)},{transform:rotation(-end)}],spinTiming);
        sweep.currentTime=elapsed;
        const board=rotateBoard?boardLayer.current?.animate([{transform:rotation(m.boardBase)},{transform:rotation(boardEnd)}],spinTiming):undefined;
        if(board)board.currentTime=elapsed;
        if(!rotateBoard&&boardLayer.current)boardLayer.current.style.transform=rotation(0);
        const collapse=shownTarget===25?sweepArt.current?.animate([{transform:'scale(1)',opacity:.85},{transform:'scale(0)',opacity:.595}],{duration:SHOOTER_DRAW_SPIN_MS*.2,delay:SHOOTER_DRAW_SPIN_MS*.8,fill:'both'}):undefined;
        if(collapse)collapse.currentTime=elapsed;
        spin.current={key,rotationKey,base:m.base,boardBase:m.boardBase,boardEnd,target:selected,sweep,board,collapse};
      }
    }else{
      if(clock.phase!=='announcing'&&shownTarget!==undefined){
        const end=rotateBoard&&!reducedMotion?shooterBoardAngle(rotationKey,1,m.boardBase):0;
        m.angle=shooterWheelAngle(SHOOTER_WHEEL_TARGETS,shownTarget===25?20:shownTarget,1,true,m.base,end);
        m.boardAngle=end;
      }
      if(boardLayer.current)boardLayer.current.style.transform=rotation(m.boardAngle);
      if(sweepLayer.current)sweepLayer.current.style.transform=rotation(-m.angle);
      stop();
    }
    if(revealed)m.target=shownTarget;
  }, [clock.phase,clock.remainingMs,selecting,revealed,shownTarget,rotateBoard,rotationKey,reducedMotion,spinning]);

  // Prstenec má vlastní drobnou SVG animaci; ani odpočet nepřekresluje čísla / terč.
  useLayoutEffect(()=>{
    const key=`${timerKey}:${seconds}:${reducedMotion}`;
    if(!timed||reducedMotion||!timer.current){countdown.current?.animation.cancel();countdown.current=undefined;return;}
    if(countdown.current?.key===key)return;
    countdown.current?.animation.cancel();
    const remaining=Math.max(1,clock.remainingMs),start=Math.min(1,remaining/(seconds*1000));
    const at=(fraction:number)=>({strokeDasharray:`${fraction*timerLength} ${timerLength}`,strokeDashoffset:String(-(1-fraction)*timerLength)});
    const animation=timer.current.animate([{...at(start),opacity:1,offset:0},{...at(start*.000001),opacity:1,offset:.999999},{...at(0),opacity:0,offset:1}],{duration:remaining,fill:'forwards'});
    countdown.current={key,animation};
  },[timed,timerKey,seconds,reducedMotion,clock.remainingMs]);
  useEffect(()=>()=>{
    spin.current?.sweep.cancel();spin.current?.board?.cancel();spin.current?.collapse?.cancel();countdown.current?.animation.cancel();
    spin.current=undefined;countdown.current=undefined;
  },[]);

  return <div className={`shooter-draw-wheel${spinning?' is-spinning':''}${selecting?' is-selecting':''}${revealed?' is-revealed':''}${shownTarget===undefined?' is-concealed':''}`} role="status" aria-live="polite"
    aria-label={clock.phase==='announcing'?'Hlášení hráče':revealed?`Cíl ${shooterTargetLabel(shownTarget!)}`:'Losuji cíl'} style={colors}>
    <div className="shooter-wheel-artwork">
      <Backdrop/>
      <div ref={boardLayer} className="shooter-wheel-layer shooter-wheel-board"><Board target={shownTarget} revealed={revealed}/></div>
      {selecting&&!reducedMotion&&<div ref={sweepLayer} className="shooter-wheel-layer shooter-wheel-sweep"><div ref={sweepArt} className="shooter-wheel-sweep-art"><Sweep glowId={glowId}/></div></div>}
      <svg className="shooter-wheel-svg shooter-wheel-overlay" viewBox="-40 -40 560 560" aria-hidden="true">
        <g className={`shooter-wheel-bull${bullChosen?' is-chosen':''}`} transform="translate(240 240)">
          <circle className="shooter-wheel-bull-outer" r={bullChosen?54:20}/><circle className="shooter-wheel-bull-inner" r={bullChosen?24:8}/>
          {bullChosen&&<text className="shooter-wheel-bull-result" dominantBaseline="central" textAnchor="middle">BULL</text>}
        </g>
        <circle className="shooter-wheel-pulse" cx="240" cy="240" r="238"/>
        {timed&&<g className={`shooter-wheel-timer${timeLeft<=.25?' is-urgent':''}`} transform="rotate(-90 240 240)">
          <circle className="shooter-wheel-timer-track" cx="240" cy="240" r="274"/>
          {timeLeft>0&&<circle ref={timer} className="shooter-wheel-timer-remaining" cx="240" cy="240" r="274" strokeDasharray={`${timeLeft*timerLength} ${timerLength}`} strokeDashoffset={-(1-timeLeft)*timerLength}/>}
        </g>}
        {shotPulse&&!['paused','manual','offline','blocked'].includes(clock.phase)&&<g key={shotPulse.id} className={`shooter-wheel-shot-feedback${shotPulse.hit?' is-hit':' is-miss'}`}>
          <circle className="shooter-wheel-shot-halo" cx="240" cy="240" r="274"/><circle className="shooter-wheel-shot-edge" cx="240" cy="240" r="274"/>
        </g>}
      </svg>
    </div>
    {timed&&<span className="sr-only" role="progressbar" aria-live="off" aria-label="Zbývající čas na hod" aria-valuemin={0} aria-valuemax={seconds} aria-valuenow={Math.ceil(clock.remainingMs/1000)}/>}
  </div>;
}
