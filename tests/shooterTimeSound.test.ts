import test, { afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setImmediate as turn } from 'node:timers/promises';
import { shooterTimeSound } from '../src/caller/shooterTimeSound.ts';
import { createShooterTimePipSamples, createShooterGongSamples, SHOOTER_GONG_MS, SHOOTER_TIME_PIP_MS } from '../src/caller/shooterTimeClip.ts';
import { SHOOTER_TIME_WAV_BASE64 } from '../src/caller/shooterTimeEmbedded.ts';
import { caller } from '../src/caller/caller.ts';
import * as store from '../src/game/shooterStore.ts';
import { DEFAULT_SHOOTER_SETTINGS, SHOOTER_SECONDS } from '../src/game/shooter.ts';
import { SHOOTER_DRAW_MS } from '../src/game/shooterDraw.ts';
import { makeDart } from '../src/game/x01.ts';
import { isSoundEnabled, isCallerEnabled, isAutodartsEnabled, setSoundEnabled, setCallerEnabled, setAutodartsEnabled } from '../src/settings.ts';
import { setTelevisionAudioOutput } from '../src/caller/televisionAudio.ts';
import { loadAudioSource } from '../src/caller/audioSource.ts';

const previous = {sound:isSoundEnabled(),caller:isCallerEnabled(),autodarts:isAutodartsEnabled(),audio:Object.getOwnPropertyDescriptor(globalThis,'Audio'),context:Object.getOwnPropertyDescriptor(globalThis,'AudioContext')};
let now=0;
class SourceStub {
  static all:SourceStub[]=[];
  buffer?:{duration:number}; onended:(()=>void)|null=null; plays=0; paused=false; startedAt?:number;
  constructor(){SourceStub.all.push(this);}
  connect(){} disconnect(){}
  start(){this.plays++;this.startedAt=now;}
  stop(){this.paused=true;}
}
class ContextStub {
  static all:ContextStub[]=[];
  state='running';currentTime=4;sampleRate=24000;destination={};
  constructor(){ContextStub.all.push(this);}
  resume=async()=>{this.state='running';};
  createBuffer(_channels:number,length:number,rate:number){const data=new Float32Array(length);return{duration:length/rate,getChannelData:()=>data};}
  createBufferSource(){return new SourceStub();}
}
class AudioStub {
  static all: AudioStub[]=[];
  onended?: () => void; onerror?: () => void; onpause?: () => void;
  ended=false; paused=false; plays=0;
  readonly url:string;
  constructor(url:string) { this.url=url; AudioStub.all.push(this); }
  play() { this.plays++; return Promise.resolve(); }
  pause() { this.paused=true; this.onpause?.(); }
  finish() { this.ended=true; this.onended?.(); }
}
function prepare() {
  store.endShooter(); shooterTimeSound.stop(); setCallerEnabled(false); setSoundEnabled(true); setAutodartsEnabled(false);
  Object.defineProperty(globalThis,'Audio',{configurable:true,value:AudioStub});
  Object.defineProperty(globalThis,'AudioContext',{configurable:true,value:ContextStub});
  mock.method(performance,'now',()=>now); now=0; AudioStub.all=[]; SourceStub.all=[];
}
const players=[{id:'Anna',name:'Anna',color:'#fff'}];
const pips=()=>SourceStub.all.filter(a=>a.buffer?.duration===.11&&a.plays);
function advance(ms:number) { now+=ms; store.tickShooterClock(); }
afterEach(()=>{
  store.endShooter(); shooterTimeSound.stop(); caller.stop(); setTelevisionAudioOutput(); mock.restoreAll();
  for(const context of ContextStub.all)context.state='closed';ContextStub.all=[];
  setSoundEnabled(previous.sound); setCallerEnabled(previous.caller); setAutodartsEnabled(previous.autodarts);
  if(previous.audio)Object.defineProperty(globalThis,'Audio',previous.audio); else Reflect.deleteProperty(globalThis,'Audio');
  if(previous.context)Object.defineProperty(globalThis,'AudioContext',previous.context); else Reflect.deleteProperty(globalThis,'AudioContext');
});

test('Časové znamení a gong mají konečné vzorky bez přebuzení, stejné WAV pro web i desktop',()=>{
  for(const rate of [22050,24000,44100,48000]) for(const [create,duration] of [[createShooterTimePipSamples,SHOOTER_TIME_PIP_MS],[createShooterGongSamples,SHOOTER_GONG_MS]] as const) {
    const samples=create(rate);
    assert.ok(Math.abs(samples.length/rate*1000-duration)<.05);
    assert.equal(samples[0],0); assert.equal(Math.abs(samples.at(-1)!),0);
    assert.ok(samples.every(n=>Number.isFinite(n)&&Math.abs(n)<.8));
    assert.ok(samples.some(n=>Math.abs(n)>.1));
  }
  for(const[path,data]of Object.entries(SHOOTER_TIME_WAV_BASE64)) {
    const wav=readFileSync(new URL('../public'+path,import.meta.url));
    assert.deepEqual(wav,Buffer.from(data,'base64')); assert.equal(wav.readUInt16LE(22),1); assert.equal(wav.readUInt16LE(34),16);
    assert.equal(wav.readUInt32LE(40)/wav.readUInt32LE(28)*1000,path.includes('pip')?110:900);
  }
});

test('Oba nové zvuky fungují z vloženého WAV i v dosavadní Windows EXE bez nového IPC',async()=>{
  for(const path of Object.keys(SHOOTER_TIME_WAV_BASE64)) {
    const source=await loadAudioSource(path,true);
    try { assert.deepEqual(Buffer.from(await (await fetch(source.url)).arrayBuffer()),Buffer.from(SHOOTER_TIME_WAV_BASE64[path],'base64')); }
    finally { source.release(); }
  }
});

test('Poslední 3–2–1 pípne přesně jednou, opakované snímky ani čas nula nepípají',async()=>{
  prepare();
  for(const time of [0,6000,6999,7000,7000,7100,7999,8000,8001,9000,9999,10000]) {
    now=time; shooterTimeSound.update(10000); await turn();
  }
  assert.equal(pips().length,3); assert.ok(pips().every(a=>a.plays===1));
  assert.ok(pips().slice(0,2).every(a=>a.paused));
});

test('Ztišení zastaví pípnutí, po opětovném zapnutí se zmeškané znamení nedohrává',async()=>{
  prepare(); now=7000; shooterTimeSound.update(10000); await turn();
  setSoundEnabled(false); assert.ok(pips()[0].paused);
  now=8000; shooterTimeSound.update(10000); await turn(); assert.equal(pips().length,1);
  setSoundEnabled(true); now=8100; shooterTimeSound.update(10000); await turn(); assert.equal(pips().length,1);
  now=9000; shooterTimeSound.update(10000); await turn(); assert.equal(pips().length,2);
});

test('Zpoždění časovače nevyvolá sérii pípnutí, stop zruší i čekající povolení audia',async()=>{
  prepare(); now=6999; shooterTimeSound.update(10000);
  now=8500; shooterTimeSound.update(10000); await turn(); assert.equal(pips().length,0);
  shooterTimeSound.prepare();const context=ContextStub.all.at(-1)!;context.state='suspended';
  const release:(()=>void)[]=[];context.resume=()=>new Promise<void>(resolve=>release.push(()=>{context.state='running';resolve();}));
  now=9000; shooterTimeSound.update(10000); shooterTimeSound.stop();release.forEach(fn=>fn()); await turn(); assert.equal(pips().length,0);
  shooterTimeSound.update(12000); await turn(); assert.equal(pips().length,1);
});

test('Všechny pevné limity 3–10 s: pípnutí až po losu, gong na nule a celý další čas až po gongu',async()=>{
  prepare();
  for(const variant of ['classic','dart'] as const) for(const seconds of SHOOTER_SECONDS) {
    store.endShooter(); now=0; AudioStub.all=[];SourceStub.all=[];
    store.startShooter({...DEFAULT_SHOOTER_SETTINGS,variant,seconds,timeFromFirstDart:true},players,765);
    await turn(); assert.equal(pips().length,0);
    advance(SHOOTER_DRAW_MS); await turn();
    if(seconds>3){advance((seconds-3)*1000);await turn();}
    advance(1000);await turn(); advance(1000);await turn();
    assert.equal(pips().length,3);
    advance(1000);await turn(); assert.equal(store.getShooterSnapshot().clock.phase,'feedback');
    assert.equal(store.getShooterSnapshot().game?.current[0].timeout,true);
    const gong=AudioStub.all.at(-1)!; assert.ok(gong.url.endsWith('shooter-timeout.wav'));
    assert.equal(AudioStub.all.filter(a=>a.url.endsWith('miss.wav')).length,0);
    store.tickShooterClock();await turn();assert.equal(AudioStub.all.at(-1),gong);
    gong.finish();await turn();
    store.continueShooterAutomatically();
    if(variant==='dart')advance(SHOOTER_DRAW_MS);
    assert.equal(store.getShooterSnapshot().clock.phase,'running');
    assert.equal(store.getShooterSnapshot().clock.remainingMs,seconds*1000);
  }
});

test('Hod / pauza / konec zastaví znamení, neomezený hod a bot nepípají',async()=>{
  prepare();
  for(const action of ['hit','pause','end'] as const){
    store.startShooter({...DEFAULT_SHOOTER_SETTINGS,seconds:3,timeFromFirstDart:true},players,765);
    advance(SHOOTER_DRAW_MS);await turn(); const pip=pips().at(-1)!; assert.ok(pip);
    if(action==='hit')store.enterShooterDart(makeDart(store.getShooterSnapshot().state!.target!,1));
    else if(action==='pause')store.pauseShooter();else store.endShooter();
    assert.ok(pip.paused);store.endShooter();
  }
  for(const rules of [{...DEFAULT_SHOOTER_SETTINGS,seconds:0 as const},{...DEFAULT_SHOOTER_SETTINGS,seconds:3 as const,timeFromFirstDart:false}]){
    store.startShooter(rules,players,765);advance(SHOOTER_DRAW_MS);const count=pips().length;
    advance(60000);await turn();assert.equal(pips().length,count);store.endShooter();
  }
  store.startShooter({...DEFAULT_SHOOTER_SETTINGS,seconds:3,timeFromFirstDart:true},[{...players[0],bot:'easy'}],765);
  advance(SHOOTER_DRAW_MS);await turn();assert.equal(store.getShooterSnapshot().clock.phase,'bot');
  const count=pips().length;advance(1000);await turn();assert.equal(pips().length,count);
});

test('Časové znamení se směruje na TV stejným WAV bez současného přehrání na hostu',async()=>{
  prepare(); const requests:unknown[]=[]; const cancelled:string[]=[];
  const {setTelevisionSoundEnabled,isTelevisionSoundEnabled}=await import('../src/settings.ts');const old=isTelevisionSoundEnabled();
  try{
    setTelevisionSoundEnabled(true);
    mock.method(globalThis,'fetch',async()=>new Response(Buffer.from(SHOOTER_TIME_WAV_BASE64['/sounds/game/shooter-time-pip.wav'],'base64')));
    setTelevisionAudioOutput({play:async request=>{requests.push(request);return true;},cancel:id=>{cancelled.push(id);}});
    now=7000;shooterTimeSound.update(10000);await turn();
    assert.equal(requests.length,1);assert.equal(pips().length,0);
    assert.equal((requests[0] as {source:{kind:string}}).source.kind,'wav');
  }finally{setTelevisionAudioOutput();setTelevisionSoundEnabled(old);}
});
