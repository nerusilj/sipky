import React from 'react';
import {createRoot} from 'react-dom/client';
import App from '../../src/App.tsx';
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
import KillerStatistics from '../../src/components/KillerStatistics.tsx';
import {MatchTracker} from '../../src/statistics/archiveTracker.ts';
import {savePreview} from '../../src/statistics/archiveStorage.ts';
import {createGame,addDart,commitVisit,makeDart,deriveState} from '../../src/game/x01.ts';
import {createKiller,setKillerVisit,commitKillerVisit,deriveKiller,DEFAULT_KILLER_SETTINGS} from '../../src/game/killer.ts';
import {DEFAULT_SHOOTER_SETTINGS} from '../../src/game/shooter.ts';
import {BOT_PLAYERS} from '../../src/game/bots.ts';
import * as p from '../../src/players/players.ts';
import * as x from '../../src/game/gameStore.ts';
import * as c from '../../src/game/cricketStore.ts';
import * as s from '../../src/game/shooterStore.ts';
import * as k from '../../src/game/killerStore.ts';
import {endAnyGame} from '../../src/game/activeGame.ts';
import {profileBackup} from '../../src/players/profileBackup.ts';
import {readArchive} from '../../src/statistics/archiveStore.ts';
import {setTelevisionAudioOutput} from '../../src/caller/televisionAudio.ts';
import {setTelevisionSoundEnabled,setSoundEnabled} from '../../src/settings.ts';

const root=createRoot(document.querySelector('#root')!);let serial=0;
const wait=(ms=150)=>new Promise(r=>setTimeout(r,ms));
const until=async(test:()=>boolean)=>{const end=performance.now()+12000;while(!test()){if(performance.now()>end)throw Error('Čekání na stav');await wait(30);}};
const button=(text:string)=>[...document.querySelectorAll<HTMLButtonElement>('button')].find(e=>e.textContent?.trim()===text)!;
const icon=(text:string)=>document.querySelector<HTMLButtonElement>(`button[aria-label="${text}"]`)!;
const report:any={at:new Date().toISOString(),origin:location.origin,cases:[],errors:[]};
window.addEventListener('error',e=>report.errors.push(String(e.error??e.message)));
window.addEventListener('unhandledrejection',e=>report.errors.push(String(e.reason)));
const jobs:Promise<void>[]=[],archives:any[]=[];
function archive(mode:any,game:any){let last:any;const tracker=new MatchTracker(mode,{save(match){last=match;jobs.push(savePreview(match));}},'functional-audit','0.1.36');tracker.begin(game);tracker.end();archives.push(last);return last;}
async function home(){endAnyGame();root.render(<App key={++serial}/>);await wait();}
function choose(select:HTMLSelectElement,value:string){select.value=value;select.dispatchEvent(new Event('change',{bubbles:true}));}
function input(element:HTMLInputElement,value:string){Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(element,value);element.dispatchEvent(new Event('input',{bubbles:true}));}
function fileInput(element:HTMLInputElement,value:unknown){const transfer=new DataTransfer();transfer.items.add(new File([typeof value==='string'?value:JSON.stringify(value)],'synthetic-backup.json',{type:'application/json'}));element.files=transfer.files;element.dispatchEvent(new Event('change',{bubbles:true}));}
const pair=[{id:'killer-a',name:'Eva',color:'#86b9d6'},{id:'killer-b',name:'Adam',color:'#86b9d6'}];
let killer=createKiller({...DEFAULT_KILLER_SETTINGS,restoreLives:true,assignment:'throw'},pair,31);
for(const darts of [[makeDart(1,2)],[makeDart(2,2)],[makeDart(1,2)],[makeDart(2,2),makeDart(1,2),makeDart(1,2)],[makeDart(1,2),makeDart(1,2),makeDart(1,2)]])killer=commitKillerVisit(setKillerVisit(killer,darts));
try{
 await until(()=>p.getPlayersSnapshot().loaded);
 archive('killer',killer);
 for(const id of ['pavel-prvni','pavel-druhy'])archive('x01',createGame({startScore:301,doubleOut:true,legsToWin:1},[{id,name:'Pavel',color:'#86b9d6'}]));
 await Promise.all(jobs);await home();button('Statistiky').click();await wait();
 await until(()=>[...document.querySelectorAll<HTMLOptionElement>('.archive-page>.archive-tools select:first-of-type option')].some(option=>option.value==='pavel-prvni'));
 const people=document.querySelectorAll<HTMLSelectElement>('.archive-page>.archive-tools select')[0];
 const options=[...people.options].map(e=>({label:e.text,value:e.value}));
 report.cases.push({name:'Historické identity stejného jména',options,duplicatePavel:options.filter(e=>e.label.startsWith('Pavel')).length});
 button('Hráči').click();await wait();report.cases.push({name:'Archiv není obnova evidence hráčů',archiveRecords:archives.length,livePlayers:p.getPlayersSnapshot().players.length,text:document.querySelector('.players-page')!.textContent});
 await home();document.querySelector<HTMLButtonElement>('.mode-tile.x01')!.click();await wait();icon('Přidat hráče').click();await wait();
 report.cases.push({name:'Historický hráč není dostupný v nové sestavě',liveRows:document.querySelectorAll('.player-picker-list li').length,picker:document.querySelector('#game-player-dialog')!.textContent});button('Hotovo').click();
 const jana=p.createPlayer('Jana 301');let game=createGame({startScore:301,doubleOut:true,legsToWin:1},[jana]);
 for(const darts of [[makeDart(20,3),makeDart(20,3),makeDart(20,3)],[makeDart(20,3),makeDart(19,3),makeDart(2,2)]]){for(const dart of darts)game=addDart(game,dart);game=commitVisit(game);}
 const finished=deriveState(game);archive('x01',game);await Promise.all(jobs);await home();button('Hráči').click();await wait();icon('Statistiky hráče Jana 301').click();await until(()=>!!document.querySelector('.archive-metric strong'));
 const first=()=>document.querySelector('.archive-metric strong')!.textContent;
 const before=first();const filters=document.querySelector<HTMLDetailsElement>('.archive-filters')!;const summary=filters.querySelector('summary')!.textContent;filters.open=true;
 choose(filters.querySelector('select')!,'301');await wait();
 report.cases.push({name:'Profil 301: výchozí celkový pohled',completedLegs:finished.legResults?.length,winner:finished.winner,before,after:first(),initialSummary:summary});
 const general=document.querySelectorAll<HTMLSelectElement>('.archive-page>.archive-tools select');choose(general[1],'killer');await wait();choose(document.querySelectorAll<HTMLSelectElement>('.archive-page>.archive-tools select')[0],'killer-a');await until(()=>!!button('Historie'));button('Historie').click();await wait();button('Podrobnosti').click();await until(()=>!!document.querySelector('.archive-detail'));
 const archivedText=document.querySelector('.archive-detail')!.textContent!;
 root.render(<KillerStatistics state={deriveKiller(killer)} onClose={()=>{}}/>);await wait();
 const liveText=document.querySelector('.statistics-body')!.textContent!;
 report.cases.push({name:'Význam obnovených životů v archivu Killeru',storedRestored:deriveKiller(killer).history.at(-1)?.restored,archivedText,liveText,archiveSaysRestored:archivedText.includes('Obnoveno'),liveSaysRestored:liveText.includes('Obnoveno')});
 await home();button('Hráči').click();await wait();icon('Statistiky hráče Jana 301').click();await until(()=>!!document.querySelector('.archive-metric strong'));
 button('Historie').click();await wait();button('Podrobnosti').click();await until(()=>!!document.querySelector('.archive-detail'));
 const originalReplay=JSON.stringify((await readArchive()).find(m=>m.replay.game.players.some(p=>p.id===jana.id))!.replay);
 input(document.querySelector<HTMLInputElement>('[aria-label="Důvod změny započítání"]')!,'Izolovaná zkouška');await wait();button('Vyřadit z výkonnostních statistik').click();
 await until(()=>!!button('Vrátit do výkonnostních statistik'));
 const excluded=(await readArchive()).find(m=>m.replay.game.players.some(p=>p.id===jana.id))!;
 await until(()=>!!button('Přehled'));button('Přehled').click();await until(()=>!!document.querySelector('.archive-metric strong'));const excludedAverage=first();
 input(document.querySelector<HTMLInputElement>('[aria-label="Důvod změny započítání"]')!,'Výsledek ověřen');await wait();button('Vrátit do výkonnostních statistik').click();
 await until(()=>!!button('Vyřadit z výkonnostních statistik'));await wait();
 const returned=(await readArchive()).find(m=>m.id===excluded.id)!;await until(()=>!!document.querySelector('.archive-metric strong'));
 report.cases.push({name:'Vratné vyřazení přes detail zápasu',excludedAverage,returnedAverage:first(),events:returned.statisticsReview?.events,replayPreserved:JSON.stringify(returned.replay)===originalReplay});
 for(const mode of ['X01','Cricket','Shooter','Killer']){
  await home();document.querySelector<HTMLButtonElement>(`.mode-tile.${mode.toLowerCase()}`)!.click();await wait();
  const players=[BOT_PLAYERS[0],{id:'human',name:'Člověk',color:'#86b9d6'}];
  const view=mode==='X01'?x.getGameSnapshot:mode==='Cricket'?c.getCricketSnapshot:mode==='Shooter'?s.getShooterSnapshot:k.getKillerSnapshot;
  if(mode==='X01')x.startGame({startScore:301,doubleOut:true,legsToWin:1},players);
  if(mode==='Cricket')c.startCricket({legsToWin:1},players);
  if(mode==='Shooter')s.startShooter({...DEFAULT_SHOOTER_SETTINGS,roulette:false,seconds:0},players,42);
  if(mode==='Killer')k.startKiller(DEFAULT_KILLER_SETTINGS,players,42);
  await until(()=>!!view().game?.current.length);icon('Zpět').click();
  const immediate={paused:view().botPaused,current:view().game?.current.length,visits:view().game?.visits.length};await wait(1400);
  report.cases.push({name:`${mode}: Zpět při tahu bota`,immediate,after:{paused:view().botPaused,current:view().game?.current.length,visits:view().game?.visits.length},next:document.querySelector('.next-control')?.getAttribute('aria-label'),hint:document.querySelector('.bot-paused-note')?.textContent??null});
 }
 for(const variant of ['classic','dart'] as const)for(const roulette of [false,true])for(const seconds of [0,3] as const){
  await home();document.querySelector<HTMLButtonElement>('.mode-tile.shooter')!.click();await wait();
  s.startShooter({...DEFAULT_SHOOTER_SETTINGS,variant,roulette,seconds,timeFromFirstDart:true},[BOT_PLAYERS[0],{id:'human',name:'Člověk',color:'#86b9d6'}],42);
  await until(()=>!!s.getShooterSnapshot().game?.current.length);icon('Zpět').click();await wait(1400);
  const afterUndo={paused:s.getShooterSnapshot().botPaused,darts:s.getShooterSnapshot().game?.current.length};
  icon('Statistiky').click();await wait();icon('Zavřít statistiky').click();await wait(1400);
  document.querySelector<HTMLDetailsElement>('.tool-menu')!.open=true;await wait();button('Nastavení aplikace').click();await wait();button('Zpět do hry').click();await wait(1400);
  const afterReturn={paused:s.getShooterSnapshot().botPaused,darts:s.getShooterSnapshot().game?.current.length};
  const next=document.querySelector<HTMLButtonElement>('.next-control')!;const label=next.getAttribute('aria-label');next.click();
  await until(()=>!!s.getShooterSnapshot().game?.current.length);
  report.cases.push({name:'Shooter: pauza Zpět přes dialog a Nastavení',variant,roulette,seconds,afterUndo,afterReturn,label,explicitResumeWorks:!s.getShooterSnapshot().botPaused});
 }
 await home();icon('Nastavení').click();await wait();
 const panel=[...document.querySelectorAll<HTMLDetailsElement>('.settings-disclosure')].find(e=>e.querySelector('summary')?.textContent?.includes('Záloha hráčů a nastavení'))!;panel.open=true;
 const originalPlayers=JSON.stringify(p.getPlayersSnapshot().players);
 fileInput(panel.querySelector('input[type="file"]')!,'broken');await wait();
 report.cases.push({name:'Poškozená záloha v UI nic nemění',playersPreserved:JSON.stringify(p.getPlayersSnapshot().players)===originalPlayers,error:panel.querySelector('.inline-notice')?.textContent??panel.textContent});
 const backup=profileBackup(p.getPlayersSnapshot().players);backup.players.push({id:crypto.randomUUID(),name:'Přenesený profil',color:'#86b9d6',createdAt:new Date().toISOString()});
 fileInput(panel.querySelector('input[type="file"]')!,backup);await until(()=>!!button('Obnovit hráče a nastavení'));button('Obnovit hráče a nastavení').click();
 await until(()=>p.getPlayersSnapshot().players.some(p=>p.name==='Přenesený profil'));
 report.cases.push({name:'Obnova profilů a nastavení přes UI',players:p.getPlayersSnapshot().players.map(p=>({id:p.id,name:p.name})),beforeBackupExists:!!localStorage.getItem('sipky.profiles.beforeRestore')});
 const valid=profileBackup(p.getPlayersSnapshot().players);localStorage.setItem('sipky.players','broken protected original');try{await p.reloadPlayers();}catch{}await wait();
 fileInput(panel.querySelector('input[type="file"]')!,valid);await until(()=>!!button('Obnovit hráče a nastavení'));
 const guarded=button('Obnovit hráče a nastavení').disabled;panel.querySelector<HTMLInputElement>('[role="switch"]')!.click();await wait();button('Obnovit hráče a nastavení').click();
 await until(()=>p.getPlayersSnapshot().loaded&&!p.getPlayersSnapshot().readOnly);
 report.cases.push({name:'Obnova chráněného registru vyžaduje výslovné nahrazení',guarded,readOnly:p.getPlayersSnapshot().readOnly,rawOriginalPreserved:Object.keys(localStorage).some(key=>key.startsWith('sipky.players.beforeRestore.')&&localStorage.getItem(key)==='broken protected original')});
 await home();document.querySelector<HTMLButtonElement>('.mode-tile.shooter')!.click();await wait();s.startShooter({...DEFAULT_SHOOTER_SETTINGS,roulette:false},[{id:'test',name:'Test',color:'#86b9d6'}],42);await wait();
 setSoundEnabled(true);setTelevisionSoundEnabled(true);setTelevisionAudioOutput({play:async()=>false,cancel(){}});
 const menu=document.querySelector<HTMLDetailsElement>('.tool-menu')!;menu.open=true;await wait();
 const tv=document.querySelector('.tv-sound-control')!;const tvText=tv.textContent;tv.querySelector<HTMLInputElement>('[role="switch"]')!.click();await wait();
 report.cases.push({name:'Rychlé přepnutí TV na PC',before:tvText,after:tv.textContent});setTelevisionAudioOutput();setSoundEnabled(false);
 await home();button('Statistiky').click();await wait();
 for(const mode of ['cricket','shooter','killer']){
  choose(document.querySelectorAll<HTMLSelectElement>('.archive-page>.archive-tools select')[1],mode);await wait();
  choose(document.querySelectorAll<HTMLSelectElement>('.archive-page>.archive-tools select')[0],'human');await until(()=>!!document.querySelector('.archive-metric strong'));
  report.cases.push({name:'Dlouhodobý profil ostatních her',mode,metrics:[...document.querySelectorAll('.archive-metric')].map(e=>e.textContent),hasTrends:!!document.querySelector('[aria-label="Vývoj hráče podle dne"]'),text:document.querySelector('.archive-section')?.textContent});
 }
}catch(error){report.errors.push(error instanceof Error?error.stack:String(error));}
finally{endAnyGame();root.render(<App key={++serial}/>);await wait();document.querySelector('#review')!.textContent=JSON.stringify(report);await fetch('/__functional_report',{method:'POST',body:JSON.stringify(report)});}
