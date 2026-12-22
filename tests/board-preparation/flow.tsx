import{createRoot}from'react-dom/client';
import ConnectionPanel from '../../src/components/ConnectionPanel.tsx';
import LegCalibrationDialog from '../../src/components/LegCalibrationDialog.tsx';
import{legCalibration}from'../../src/game/legCalibration.ts';
import type{BoardPreparationCommand}from'../../src/game/legCalibration.ts';
import{setLegAutoCalibrationEnabled,useLegAutoCalibrationEnabled}from'../../src/settings.ts';
import '../../src/styles.css';import '../../src/controls.css';import '../../src/dialogs.css';import '../../src/notices.css';import '../../src/disclosures.css';import '../../src/scrollbars.css';
const params=new URLSearchParams(location.search),output=document.querySelector('#report')!,report:any={at:new Date().toISOString(),viewport:{width:innerWidth,height:innerHeight},checks:[],errors:[],phases:[]};
window.addEventListener('error',e=>report.errors.push(String(e.error??e.message)));window.addEventListener('unhandledrejection',e=>report.errors.push(String(e.reason)));
const wait=(ms=30)=>new Promise(r=>setTimeout(r,ms));
async function until(test:()=>boolean){const end=performance.now()+8000;while(!test()){if(performance.now()>end)throw Error('Čekání na UI');await wait();}}
function check(ok:boolean,label:string){report.checks.push({ok,label});if(!ok)throw Error(label);}
const button=(text:string)=>[...document.querySelectorAll<HTMLButtonElement>('button')].find(e=>e.textContent?.trim()===text)!;
const frame=(status='Throw')=>({type:'state',data:{status,throws:[],running:true,connected:true}});
function SettingsProbe(){const checked=useLegAutoCalibrationEnabled();return <div className="page settings-page"><div className="page-heading"><h1>Nastavení</h1></div><ConnectionPanel enabled onEnabled={()=>{}} autoReset={false} onAutoReset={()=>{}} autoCalibration={checked} onAutoCalibration={setLegAutoCalibrationEnabled} address="qa-board.invalid:3180" state="connected" onAddress={()=>{}} onConnect={()=>{}} onDisconnect={()=>{}}/><LegCalibrationDialog/></div>;}
function measure(phase:string){const d=document.querySelector<HTMLDialogElement>('dialog[open]'),r=d?.getBoundingClientRect();report.phases.push({phase,dialog:!!d,text:d?.textContent,document:{width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth},bounds:r?{x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom}:undefined});check(document.documentElement.scrollWidth<=innerWidth+1,phase+': bez vodorovného přetečení');if(r)check(r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,phase+': dialog se vejde do okna');}
if(params.has('child')){
 const root=createRoot(document.querySelector('#root')!);let resumes=0;
 const calls:{action:BoardPreparationCommand;finish:()=>void;fail:(e:string)=>void}[]=[];
 legCalibration.configure(true,action=>new Promise<void>((finish,fail)=>calls.push({action,finish,fail})));
 try{
  root.render(<SettingsProbe/>);await until(()=>!!document.querySelector('.settings-disclosure'));
  document.querySelector<HTMLDetailsElement>('.settings-disclosure')!.open=true;await wait();
  const option=[...document.querySelectorAll<HTMLInputElement>('[role="switch"]')].find(e=>e.closest('label')?.textContent?.includes('Resetovat a kalibrovat před každou hrou a legem'))!;
  check(!!option&&!option.checked,'Nastavení nabízí společnou volbu, výchozí vypnutou');option.click();await until(()=>option.checked);
  check(localStorage.getItem('sipky.legAutoCalibrationEnabled')==='true','Volba se ukládá do stávající preference');measure('nastavení');
  legCalibration.syncConnection(true,false);legCalibration.observe(frame());legCalibration.prepare('x01',1,()=>{resumes++;});
  await until(()=>!!document.querySelector('dialog[open]')&&calls.length===1);check(calls[0].action==='reset','První je skutečný reset');measure('resetting');
  calls[0].finish();await until(()=>legCalibration.get()?.phase==='waiting-reset');await wait();check(document.querySelector('dialog')!.textContent!.includes('po resetu'),'Dialog čeká na nový stav resetu');measure('waiting-reset');
  legCalibration.observe(frame());await until(()=>calls.length===2);check(calls[1].action==='calibrate','Druhý příkaz je kalibrace');measure('sending');calls[1].finish();await until(()=>legCalibration.get()?.phase==='calibrating');await wait();measure('calibrating');
  legCalibration.observe(frame());check(resumes===0,'Pouhý Throw není dokončená kalibrace');legCalibration.observe(frame('Calibrating'));legCalibration.observe(frame());await until(()=>!document.querySelector('dialog[open]'));check(resumes===1,'Hra pokračuje až po dokončení obou kroků');
  legCalibration.prepare('shooter',1,()=>{resumes++;});await until(()=>calls.length===3&&!!document.querySelector('dialog[open]'));button('Pokračovat bez přípravy').click();await until(()=>!document.querySelector('dialog[open]'));calls[2].finish();legCalibration.observe(frame());await wait();check(calls.length===3&&resumes===2,'Přeskočený reset neodešle opožděnou kalibraci');
  legCalibration.prepare('cricket',1,()=>{resumes++;});await until(()=>calls.length===4);calls[3].fail('HTTP 409');await until(()=>legCalibration.get()?.phase==='error');await wait();check(document.querySelector('dialog')!.textContent!.includes('Reset terče: HTTP 409'),'Chyba uvádí neúspěšný krok');measure('error');
  button('Zkusit znovu').click();await until(()=>calls.length===5);check(calls[4].action==='reset','Opakování začíná znovu resetem');button('Pokračovat bez přípravy').click();await until(()=>!document.querySelector('dialog[open]'));calls[4].finish();await wait();check(calls.length===5&&resumes===3,'Opakování lze bezpečně zrušit');
 }catch(e){report.errors.push(e instanceof Error?e.stack:String(e));}
 finally{legCalibration.cancel('x01');legCalibration.cancel('shooter');legCalibration.cancel('cricket');setLegAutoCalibrationEnabled(false);root.unmount();parent.postMessage({boardPreparation:report},location.origin);}
}else{
 const children:any[]=[];
 for(const [width,height]of[[1440,900],[1024,768],[800,640],[586,808],[360,800]]){
  const iframe=document.createElement('iframe');iframe.width=String(width);iframe.height=String(height);document.body.append(iframe);
  const result=new Promise<any>(resolve=>window.addEventListener('message',function listen(e){if(e.source===iframe.contentWindow&&e.data?.boardPreparation){window.removeEventListener('message',listen);resolve(e.data.boardPreparation);}}));iframe.src=location.pathname+'?child=1';children.push(await result);iframe.remove();output.textContent='Hotovo '+width+'×'+height;
 }
 report.children=children;output.textContent=JSON.stringify(report);await fetch('/__board_preparation',{method:'POST',body:JSON.stringify(report)});
}
