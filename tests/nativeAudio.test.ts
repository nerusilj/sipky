import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as turn } from 'node:timers/promises';
import { NativeAudioTransport } from '../src/cast/nativeAudio.ts';
import type { NativeAudioReply, NativeAudioRequest } from '../src/cast/nativeAudio.ts';
import type { TvAudioRequest, TvAudioSource } from '../src/cast/audioProtocol.ts';
import { createAudioBlob, releaseAudioBlob } from '../src/caller/audioBlob.ts';
import { playTelevisionAudio, prepareTelevisionAudio, setTelevisionAudioOutput } from '../src/caller/televisionAudio.ts';
import { isTelevisionSoundEnabled, setTelevisionSoundEnabled } from '../src/settings.ts';

const previous = isTelevisionSoundEnabled();
afterEach(() => { setTelevisionAudioOutput(); setTelevisionSoundEnabled(previous); });
const wav = (): TvAudioSource => ({kind:'wav',data:'A'.repeat(128000)});
const request = (id: string, source = wav()): TvAudioRequest => ({id,channel:'caller',source});

test('Jméno předá data JS → Rust jednou, pak krátký klíč; nový transport začne plným přenosem', async () => {
  const sent: NativeAudioRequest[] = [], send = async (value: NativeAudioRequest): Promise<NativeAudioReply> => { sent.push(value); return true; };
  const source = wav(), transport = new NativeAudioTransport(send,()=>{});
  assert.ok(await transport.play(request('first',source))); assert.ok(await transport.play(request('repeat',source)));
  const first = sent[0].source, repeat = sent[1].source; assert.equal(first.kind,'asset'); assert.equal(repeat.kind,'asset');
  assert.ok(first.kind==='asset'&&first.data?.length===128000); assert.ok(repeat.kind==='asset'&&repeat.data===undefined);
  if(first.kind==='asset'&&repeat.kind==='asset')assert.equal(first.key,repeat.key);
  assert.ok(JSON.stringify(sent[1]).length<200); assert.ok(JSON.stringify(sent[0]).length>128000);
  const reconnected = new NativeAudioTransport(send,()=>{}); await reconnected.play(request('new-session',source));
  assert.ok(sent[2].source.kind==='asset'&&sent[2].source.data?.length===128000);
});

test('Pouze jednoznačný native miss obnoví celý WAV se stejným id, kanálem a délkou právě jednou', async () => {
  const sent: NativeAudioRequest[] = []; let miss = false;
  const transport = new NativeAudioTransport(async value => { sent.push(value); return miss&&value.source.kind==='asset'&&!value.source.data?{missing:true}:true; },()=>{});
  const source = wav(); await transport.play(request('warm',source)); miss=true;
  const play = {...request('evicted',source),channel:'checkout' as const,durationMs:350,preload:false}; assert.ok(await transport.play(play));
  assert.equal(sent.length,3); assert.equal(sent[1].id,sent[2].id); assert.equal(sent[2].channel,'checkout'); assert.equal(sent[2].durationMs,350);
  assert.ok(sent[1].source.kind==='asset'&&sent[1].source.data===undefined); assert.ok(sent[2].source.kind==='asset'&&sent[2].source.data===source.data);
  let calls=0; const broken = new NativeAudioTransport(async () => { calls++; return {missing:true}; },()=>{});
  assert.equal(await broken.play(request('broken')),false); assert.equal(calls,1,'plný upload se neopakuje po dalším missing');
});

test('Chyba TV nebo neurčitá chyba IPC se nesmí změnit v opakované přehrání', async () => {
  const sent: NativeAudioRequest[] = []; let failure=false;
  const transport = new NativeAudioTransport(async value => { sent.push(value); return !failure; },()=>{}),source=wav();
  await transport.play(request('warm',source)); failure=true;
  assert.equal(await transport.play(request('failed-tv',source)),false); assert.equal(sent.length,2);
  let calls=0; const errors = new NativeAudioTransport(async () => { calls++; throw Error('spojení přerušeno'); },()=>{});
  await assert.rejects(errors.play(request('error',source))); assert.equal(calls,1);
  await assert.rejects(errors.play(request('later',source))); assert.equal(calls,2,'chyba se neopakuje v témže přehrání');
});

test('Zrušení při čekání na native miss zabrání pozdnímu plnému přenosu', async () => {
  const sent: NativeAudioRequest[] = [],cancelled:string[]=[]; let release!: (value:NativeAudioReply)=>void;
  const transport = new NativeAudioTransport(async value => { sent.push(value); return sent.length===1?true:new Promise(resolve=>{release=resolve;}); },id=>cancelled.push(id)),source=wav();
  await transport.play(request('warm',source)); const playing=transport.play(request('cancelled',source)); await turn();
  transport.cancel('cancelled'); release({missing:true}); assert.ok(await playing); assert.equal(sent.length,2); assert.deepEqual(cancelled,['cancelled']);
});

test('Souběžné žádosti mají společný klíč; předčasný odkaz lze obnovit bez změny id', async () => {
  const sent:NativeAudioRequest[]=[]; let finishFirst!: (value:NativeAudioReply)=>void;
  const transport=new NativeAudioTransport(async value=>{sent.push(value);if(sent.length===1)return new Promise(resolve=>{finishFirst=resolve;});return value.source.kind==='asset'&&!value.source.data?{missing:true}:true;},()=>{}),source=wav();
  const a=transport.play(request('one',source)),b=transport.play(request('two',source)); assert.ok(await b); finishFirst(true); assert.ok(await a);
  assert.equal(sent.length,3); assert.equal(sent[1].id,'two'); assert.equal(sent[2].id,'two');
  assert.ok(sent.every(v=>v.source.kind==='asset'&&sent[0].source.kind==='asset'&&v.source.key===sent[0].source.key));
});

test('Statické soubory a wheel se nemění, odlišná data nemohou použít starou identitu', async () => {
  const sent:NativeAudioRequest[]=[],transport=new NativeAudioTransport(async value=>{sent.push(value);return true;},()=>{});
  const file=request('file',{kind:'file',path:'/sounds/cs/eliska/score/60.wav'}),wheel=request('wheel',{kind:'wheel',offsetMs:0});
  await transport.play(file);await transport.play(wheel);assert.equal(sent[0],file);assert.equal(sent[1],wheel);
  const source=wav();await transport.play(request('old',source));if(source.kind==='wav')source.data='BBBB';await transport.play(request('changed',source));
  assert.ok(sent[2].source.kind==='asset'&&sent[3].source.kind==='asset'&&sent[2].source.key!==sent[3].source.key&&sent[3].source.data==='BBBB');
});

test('Skutečná příprava blobu sdílí identitu pro preload i přehrání, časovaný originál má jinou', async () => {
  setTelevisionSoundEnabled(true);
  const bytes=new Uint8Array(44);bytes.set([82,73,70,70]);bytes.set([87,65,86,69],8);
  const url=createAudioBlob(bytes),sent:NativeAudioRequest[]=[],transport=new NativeAudioTransport(async value=>{sent.push(value);return true;},()=>{});
  setTelevisionAudioOutput({play:r=>transport.play(r),prepare:r=>transport.play({...r,preload:true}),cancel:id=>transport.cancel(id)});
  try{
    await prepareTelevisionAudio({kind:'local',url})!.finished;await playTelevisionAudio({kind:'local',url},'caller')!.finished;
    await playTelevisionAudio({kind:'local',url},'caller',200)!.finished;
    assert.ok(sent[0].preload);assert.ok(sent[0].source.kind==='asset'&&sent[0].source.data);
    assert.ok(sent[1].source.kind==='asset'&&sent[1].source.data===undefined);
    assert.ok(sent[2].source.kind==='asset'&&sent[2].source.data);
    if(sent[0].source.kind==='asset'&&sent[1].source.kind==='asset'&&sent[2].source.kind==='asset'){
      assert.equal(sent[0].source.key,sent[1].source.key);assert.notEqual(sent[0].source.key,sent[2].source.key);
    }
  }finally{releaseAudioBlob(url);}
});
