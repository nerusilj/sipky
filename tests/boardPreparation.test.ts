import test from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as turn} from 'node:timers/promises';
import {LegCalibration,LEG_CALIBRATION_TIMEOUT_MS} from '../src/game/legCalibration.ts';
import type {BoardPreparationCommand} from '../src/game/legCalibration.ts';

const frame=(status='Throw',throws:unknown[]=[])=>({type:'state',data:{status,throws,running:true,connected:true}});
const dart={segmentNumber:20,multiplier:1,segmentName:'S20'};
function setup(){
  let enabled=true,resumes=0;
  const calls:{action:BoardPreparationCommand;finish:()=>void;fail:(e:unknown)=>void}[]=[];
  const gate=new LegCalibration(()=>enabled);
  gate.configure(true,action=>new Promise<void>((finish,fail)=>calls.push({action,finish,fail})));
  gate.syncConnection(true,false);gate.observe(frame());
  return{gate,calls,start:()=>gate.prepare('x01',1,()=>{resumes++;}),resumes:()=>resumes,
    disable:()=>{enabled=false;gate.syncConnection(true,false);}};
}
test('reset musí uspět a mít nový prázdný stav; starý Throw nevyvolá kalibraci',async()=>{
  const s=setup();s.start();await turn();assert.deepEqual(s.calls.map(c=>c.action),['reset']);
  s.calls[0].finish();await turn();assert.equal(s.gate.get()?.phase,'waiting-reset');assert.equal(s.calls.length,1);
  for(const payload of [frame('Takeout'),frame('Throw',[dart]),{type:'state',data:{status:'Throw'}}])s.gate.observe(payload);
  assert.equal(s.calls.length,1);s.gate.observe(frame());assert.deepEqual(s.calls.map(c=>c.action),['reset','calibrate']);
  s.calls[1].finish();await turn();s.gate.observe(frame());assert.equal(s.resumes(),0);
  s.gate.observe(frame('Calibrating'));s.gate.observe(frame());assert.equal(s.resumes(),1);s.gate.cancel('x01');
});
test('nový stav resetu může přijít před HTTP odpovědí, další příkaz počká také na volný kanál',async()=>{
  const s=setup();s.start();await turn();s.gate.syncConnection(true,true);s.gate.observe(frame());
  assert.equal(s.calls.length,1);s.calls[0].finish();await turn();assert.equal(s.calls.length,1);
  s.gate.syncConnection(true,false);await turn();assert.equal(s.calls[1].action,'calibrate');s.gate.cancel('x01');s.calls[1].finish();
});
test('kalibrace před resetem není dokončení nové přípravy',async()=>{
  const s=setup();s.start();await turn();s.gate.observe(frame('Calibrating'));s.gate.observe(frame());s.calls[0].finish();await turn();
  assert.deepEqual(s.calls.map(c=>c.action),['reset','calibrate']);s.calls[1].finish();await turn();s.gate.observe(frame());
  assert.equal(s.resumes(),0);assert.equal(s.gate.get()?.phase,'calibrating');
  s.gate.observe(frame('Calibrating'));s.gate.observe(frame());assert.equal(s.resumes(),1);
});
test('chyba resetu nesmí poslat kalibraci; opakování začíná resetem',async()=>{
  const s=setup();s.start();await turn();s.calls[0].fail('HTTP 409');await turn();
  assert.match(s.gate.get()?.error??'',/Reset terče: HTTP 409/);s.gate.observe(frame());assert.equal(s.calls.length,1);
  s.gate.retry();await turn();assert.deepEqual(s.calls.map(c=>c.action),['reset','reset']);s.gate.cancel('x01');s.calls[1].finish();await turn();
  assert.equal(s.calls.length,2);assert.equal(s.resumes(),0);
});
for(const action of ['skip','cancel','disable','timeout','disconnect'] as const)test('čekající reset po '+action+' nespustí kalibraci',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});const s=setup();s.start();await turn();s.gate.observe(frame());
  if(action==='skip')s.gate.skip();if(action==='cancel')s.gate.cancel('x01');if(action==='disable')s.disable();
  if(action==='timeout')t.mock.timers.tick(LEG_CALIBRATION_TIMEOUT_MS);if(action==='disconnect')s.gate.syncConnection(false,false);
  s.calls[0].finish();await turn();s.gate.observe(frame());await turn();
  assert.equal(s.calls.length,1);assert.equal(s.resumes(),action==='skip'||action==='disable'?1:0);s.gate.cancel('x01');
});
test('nahrazená hra nepoužije odpověď starého resetu pro svou kalibraci',async()=>{
  const s=setup();s.start();await turn();const old=s.calls[0];
  s.start();s.gate.observe(frame());await turn();assert.deepEqual(s.calls.map(c=>c.action),['reset','reset']);
  old.finish();await turn();assert.equal(s.calls.length,2);assert.equal(s.resumes(),0);
  s.calls[1].finish();await turn();assert.equal(s.calls.length,2);
  s.gate.observe(frame());assert.equal(s.calls[2].action,'calibrate');s.gate.cancel('x01');s.calls[2].finish();
});
test('reset se neposílá přes šipky, zastavený terč ani již běžící kalibraci',async()=>{
  const s=setup();s.gate.observe(frame('Calibrating'));s.start();await turn();assert.equal(s.calls.length,0);
  s.gate.observe(frame('Throw',[dart]));s.gate.observe({...frame(),data:{...frame().data,running:false}});assert.equal(s.calls.length,0);
  s.gate.observe(frame());assert.equal(s.calls[0].action,'reset');s.gate.cancel('x01');s.calls[0].finish();
});
test('HTTP odpověď kalibrace může přijít po celém přechodu stavů; pokračování je právě jednou',async()=>{
  const s=setup();s.start();await turn();s.gate.observe(frame());s.calls[0].finish();await turn();
  s.gate.observe(frame('Calibrating'));s.gate.observe(frame());assert.equal(s.resumes(),0);
  s.calls[1].finish();await turn();s.gate.observe(frame());assert.equal(s.resumes(),1);assert.equal(s.gate.get(),undefined);
});
test('přeskočení při zveřejnění fáze zabrání i dosud neodeslanému resetu',async()=>{
  const s=setup();const stop=s.gate.subscribe(()=>{if(s.gate.get()?.phase==='resetting')s.gate.skip();});
  try{s.start();await turn();assert.equal(s.calls.length,0);assert.equal(s.resumes(),1);}finally{stop();s.gate.cancel('x01');}
});
test('opakování odmítnutého resetu funguje i když terč zatím neposlal další událost',async()=>{
  const s=setup();s.start();await turn();s.calls[0].fail('HTTP 409');await turn();
  s.gate.retry();await turn();assert.deepEqual(s.calls.map(c=>c.action),['reset','reset']);
  s.calls[1].finish();await turn();assert.equal(s.calls.length,2,'starý Throw ale nepotvrdí nový reset');
  s.gate.observe(frame());assert.equal(s.calls[2].action,'calibrate');s.gate.cancel('x01');s.calls[2].finish();
});
