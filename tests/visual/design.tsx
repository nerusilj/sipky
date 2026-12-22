import React from 'react';
import {createRoot} from 'react-dom/client';
import App from '../../src/App.tsx';
// Stejné pořadí sdílených stylů jako main.tsx; CSS jednotlivých stránek importují stránky.
import '../../src/styles.css';
import '../../src/controls.css';
import '../../src/dialogs.css';
import '../../src/notices.css';
import '../../src/disclosures.css';
import '../../src/tables.css';
import '../../src/content-states.css';
import '../../src/scrollbars.css';
import '../../src/game-themes.css';
import '../../src/game-appearance.css';
const params=new URLSearchParams(location.search);
const players=Array.from({length:8},(_,i)=>({id:`design-${i}`,name:i===0?'Alexandr Štěpán Novotný':i===1?'ABCDEFGHIJKLMNOPQRSTUVWX':`Ukázkový hráč ${i+1}`,color:'#86b9d6',createdAt:'2026-12-21T00:00:00Z'}));
localStorage.setItem('sipky.players',JSON.stringify(players));
for(const name of ['autodartsEnabled','soundEnabled','effectsEnabled','confettiEnabled','legAutoCalibrationEnabled'])localStorage.setItem(`sipky.${name}`,'false');
localStorage.setItem('sipky.showDev','true');
const x=await import('../../src/game/gameStore.ts');
const c=await import('../../src/game/cricketStore.ts');
const s=await import('../../src/game/shooterStore.ts');
const k=await import('../../src/game/killerStore.ts');
const {DEFAULT_SHOOTER_SETTINGS}=await import('../../src/game/shooter.ts');
const {DEFAULT_KILLER_SETTINGS}=await import('../../src/game/killer.ts');
const {endAnyGame}=await import('../../src/game/activeGame.ts');
const {setGameView,setShowDev}=await import('../../src/settings.ts');
setGameView('tiles');setShowDev(true);
const root=createRoot(document.querySelector('#root')!);
let serial=0;
const wait=(ms=120)=>new Promise(r=>setTimeout(r,ms));
const until=async(test:()=>boolean)=>{const end=performance.now()+12000;while(!test()){if(performance.now()>end)throw Error('Čekání na načtení obsahu');await wait(30);}};
const button=(text:string)=>[...document.querySelectorAll<HTMLButtonElement>('button')].find(e=>e.textContent?.trim()===text);
const icon=(label:string)=>document.querySelector<HTMLElement>(`button[aria-label="${label}"],summary[aria-label="${label}"]`);
async function show(name:string){
 setGameView('tiles');
 endAnyGame();root.render(<App key={++serial}/>);await wait();
 if(name==='home')return;
 if(['players','profile','statistics','statisticsFilters','dev','settings'].includes(name)){
  if(name==='settings')icon('Nastavení')!.click();
  else button(name==='dev'?'DEV':name.startsWith('statistics')?'Statistiky':'Hráči')!.click();
  await wait();
  if(name.startsWith('statistics'))await until(()=>!!document.querySelector('.archive-metrics'));
  if(name==='profile')button('Přidat hráče')!.click();
  if(name==='settings')document.querySelectorAll<HTMLDetailsElement>('.settings-disclosure').forEach(e=>e.open=true);
  if(name==='statisticsFilters'){
   const section=document.querySelector<HTMLDetailsElement>('.archive-filters')!;section.open=true;await wait();
   const input=section.querySelector<HTMLSelectElement>('select')!;input.value='301';input.dispatchEvent(new Event('change',{bubbles:true}));await wait();
   section.open=false;await wait();
   report.checks.push({label:'Filtr 301 přetrvá při zavření a má čitelný souhrn',ok:input.value==='301'&&section.querySelector('summary')!.textContent!.includes('301')});
   section.open=true;
   document.querySelectorAll<HTMLDetailsElement>('.archive-method').forEach(e=>e.open=true);
  }
  await wait();return;
 }
 const [mode,kind,countText]=name.split(':');
 if(kind==='rows'||kind==='focus')setGameView(kind);
 const card=document.querySelector<HTMLButtonElement>(`.mode-tile.${mode.toLowerCase()}`);if(!card)throw Error('Missing mode '+mode);
 card.click();await wait();
 if(kind==='setup'){document.querySelectorAll<HTMLDetailsElement>('.setup-rules-panel').forEach(e=>e.open=true);await wait();return;}
 if(kind==='picker'){icon('Přidat hráče')!.click();await wait();button('Přidat')?.click();await wait();return;}
 const count=Number(countText)||2;
 if(mode==='X01')x.startGame({startScore:301,doubleOut:true,legsToWin:1},players.slice(0,count));
 if(mode==='Cricket')c.startCricket({legsToWin:1},players.slice(0,count));
 if(mode==='Shooter')s.startShooter({...DEFAULT_SHOOTER_SETTINGS,roulette:false,seconds:0,rounds:5},players.slice(0,count),42);
 if(mode==='Killer')k.startKiller(DEFAULT_KILLER_SETTINGS,players.slice(0,count),42);
 await wait();
 if(kind==='stats'){icon('Statistiky')!.click();await wait();}
 if(kind==='keyboard'){icon('Klávesnice')!.click();await wait();}
 if(kind==='menu'){icon('Zobrazení a volby hry')!.click();await wait();}
 if(kind==='end'){icon('Konec hry')!.click();await wait();}
 if(kind==='timed'){
  s.endShooter();s.startShooter({...DEFAULT_SHOOTER_SETTINGS,seconds:3,timeFromFirstDart:true,roulette:true},players.slice(0,count),42);
  await wait(3800);
  const before=s.getShooterSnapshot();
  const summary=document.querySelector<HTMLElement>('.shooter-target-summary')!;
  const visible=summary.getBoundingClientRect().height>0;
  report.checks.push({label:'Časovaný Shooter má správný cíl a čas i po posunu',ok:before.clock.phase==='running'&&(!visible||(summary.textContent!.includes(String(before.state!.target))&&!!summary.querySelector('.shooter-summary-time')))});
  const workspace=document.querySelector<HTMLElement>('.shooter-workspace')!;const top=summary.getBoundingClientRect().top;workspace.scrollTop=workspace.scrollHeight;await wait();
  report.checks.push({label:'Úzký přehled neopustí obrazovku při posunu pracovní plochy',ok:!visible||(Math.abs(summary.getBoundingClientRect().top-top)<1&&summary.getBoundingClientRect().bottom<=innerHeight)});
  icon('Statistiky')!.click();await wait();const phase=s.getShooterSnapshot().clock.phase;
  const identity=JSON.stringify(s.getShooterSnapshot().game);
  s.tickShooterClock(performance.now()+5000);await wait(250);
  // Bez Autodarts má pozastavená hodina záměrně fázi offline; podstatné je nulové běžení a žádný timeout.
  report.checks.push({label:'Statistiky pozastaví časovaný Shooter',ok:['paused','offline'].includes(phase)&&s.getShooterSnapshot().clock.phase===phase&&s.getShooterSnapshot().clock.remainingMs===0&&identity===JSON.stringify(s.getShooterSnapshot().game)&&!!document.querySelector('dialog[open]'),detail:{phase,after:s.getShooterSnapshot().clock.phase}});
  icon('Zavřít statistiky')!.click();await wait();
 }
}
function item(e:Element){const cs=getComputedStyle(e),r=e.getBoundingClientRect();return {tag:e.tagName,text:(e.getAttribute('aria-label')||e.textContent||'').trim().slice(0,100),class:e.getAttribute('class'),x:+r.x.toFixed(1),y:+r.y.toFixed(1),width:+r.width.toFixed(1),height:+r.height.toFixed(1),font:cs.fontFamily,choice:cs.getPropertyValue('--choice-color').trim(),size:cs.fontSize,weight:cs.fontWeight,color:cs.color,background:cs.backgroundColor,border:cs.border,borderBottom:cs.borderBottom,radius:cs.borderRadius,overflowX:cs.overflowX,overflowY:cs.overflowY,scrollWidth:e.scrollWidth,clientWidth:e.clientWidth,scrollHeight:e.scrollHeight,clientHeight:e.clientHeight};}
const selectors=['h1','h2','.page-heading p','summary','.ui-button','input:not([type=checkbox])','select','.game-player-name','.game-score-number','.score-remaining','.game-player-stats','.game-player-stats strong','.game-player-card','.player-picker-list li','.player-picker-search','.roster-list .player-card','.roster-list .player-tag','.player-avatar','.inline-notice','.archive-import','.game-tools','dialog[open]','.game-body','.content','.cricket-scroll','.archive-metrics','.archive-filters','.archive-tools','.archive-page>.segmented','.tool-popover','.game-controls','.setup-rules label','.setup-rules .field-label'];
selectors.push('.shell','#root','body','.score-head .player-tag.plain','.score-card','.score-head .player-avatar','.player-leg-summary','.game-player-stat-strip','.segmented','button.icon-button','.player-picker-list .ui-button','.player-picker-list .player-avatar','.data-table','.setup-rules .rule-group');
selectors.push('.shooter-target-summary','.shooter-summary-target','.shooter-summary-time','.shooter-workspace','.shooter-target','.player-picker-list .player-tag.plain','.section-disclosure-heading');
function measure(name:string){return {name,viewport:{width:innerWidth,height:innerHeight},body:{width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,height:document.documentElement.clientHeight,scrollHeight:document.documentElement.scrollHeight},elements:Object.fromEntries(selectors.map(selector=>[selector,[...document.querySelectorAll(selector)].filter(e=>e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0).slice(0,26).map(item)]))};}
const report:any={at:new Date().toISOString(),userAgent:navigator.userAgent,viewport:{width:innerWidth,height:innerHeight},cases:[],checks:[],errors:[]};
window.addEventListener('error',e=>report.errors.push(String(e.error??e.message)));
window.addEventListener('unhandledrejection',e=>report.errors.push(String(e.reason)));
try{
 if(params.has('frame')){root.unmount();const frame=document.createElement('iframe');frame.width=params.get('width')||'800';frame.height=params.get('height')||'640';frame.src=location.pathname+'?case='+encodeURIComponent(params.get('frame')!);document.body.append(frame);}
 else if(params.has('case')){await show(params.get('case')!);report.cases.push(measure(params.get('case')!));document.querySelector('#audit')!.textContent=`${params.get('case')} · ${innerWidth}×${innerHeight} · izolovaná data`;await fetch('/__design_case',{method:'POST',body:JSON.stringify(report)});}
 else if(params.has('child')){
  const cases=['home','players','profile','settings','statistics','statisticsFilters','dev','X01:setup','Cricket:setup','Shooter:setup','Killer:setup','X01:picker',...['X01','Cricket','Shooter','Killer'].flatMap(m=>[`${m}:game:2`,`${m}:game:8`,`${m}:stats`,`${m}:keyboard:2`,`${m}:menu`,`${m}:end`]),'X01:rows:8','X01:focus:8','Shooter:game:1','Shooter:game:4','Shooter:keyboard:1','Shooter:keyboard:4','Shooter:keyboard:8','Shooter:timed:8'];
  for(const name of cases){await show(name);report.cases.push(measure(name));}
  endAnyGame();parent.postMessage({designChild:report},location.origin);
 }else{
  const children=[];
  for(const [width,height] of [[1440,900],[1024,768],[800,640],[586,808]]){
   const frame=document.createElement('iframe');frame.width=String(width);frame.height=String(height);document.body.append(frame);
   const result=new Promise(resolve=>window.addEventListener('message',function listen(event){if(event.source===frame.contentWindow&&event.data?.designChild){window.removeEventListener('message',listen);resolve(event.data.designChild);}}));
   frame.src=location.pathname+'?child=1';children.push(await result);frame.remove();
   document.querySelector('#audit')!.textContent=`Hotovo ${width}×${height}`;
  }
  report.children=children;await fetch('/__design_report',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(report)});await show('home');document.querySelector('#audit')!.textContent='Audit hotov · 4 viewporty';
 }
}catch(error){report.errors.push(String(error));document.querySelector('#audit')!.textContent=String(error);if(params.has('child'))parent.postMessage({designChild:report},location.origin);else await fetch('/__design_report',{method:'POST',body:JSON.stringify(report)});}
