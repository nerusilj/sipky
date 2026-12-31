import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as turn } from 'node:timers/promises';
import { TelevisionAudioWarmup, televisionWarmupPlan } from '../src/cast/audioWarmup.ts';
import type { CastSnapshot } from '../src/cast/protocol.ts';
import type { TvAudioRequest } from '../src/cast/audioProtocol.ts';
import { setTelevisionAudioOutput } from '../src/caller/televisionAudio.ts';
import { playerSpeech } from '../src/caller/playerSpeech.ts';
import { createAudioBlob, releaseAudioBlob } from '../src/caller/audioBlob.ts';
import { getCallerVoice, isCallerEnabled, isSoundEnabled, isTelevisionSoundEnabled, setCallerVoice, setCallerEnabled, setSoundEnabled, setTelevisionSoundEnabled } from '../src/settings.ts';

const empty: CastSnapshot = { venue:'QA', boardVisible:false, autodartsEnabled:false };
const previous = { voice:getCallerVoice(), caller:isCallerEnabled(), sound:isSoundEnabled(), television:isTelevisionSoundEnabled() };
const warmups: TelevisionAudioWarmup[] = [];
afterEach(() => { warmups.splice(0).forEach(w => w.stop()); setTelevisionAudioOutput(); setCallerVoice(previous.voice); setCallerEnabled(previous.caller); setSoundEnabled(previous.sound); setTelevisionSoundEnabled(previous.television); });
function prepare() { setCallerVoice('eliska'); setCallerEnabled(true); setSoundEnabled(true); setTelevisionSoundEnabled(true); const w = new TelevisionAudioWarmup(); warmups.push(w); return w; }
test('Plán zahřeje malou sadu a nejvýše osm skutečně vybraných jmen, bez robotů a duplicit', () => {
  const players = [{name:'  Já '}, {name:'Ja\u0301'}, {name:'Robot',bot:true}, ...Array.from({length:12}, (_, i) => ({name:`Hráč ${i}`}))];
  const plan = televisionWarmupPlan(empty, 'martin', true, players);
  assert.equal(plan.files.length, 5); assert.equal(plan.names.length, 8); assert.equal(plan.names[0], 'Já'); assert.ok(!plan.names.includes('Robot'));
  assert.ok(plan.files[0].includes('/martin/')); assert.equal(televisionWarmupPlan(empty,'eliska',false,players).names.length,0);
  const shooter = { ...empty, game:{mode:'shooter',score:{players}} } as unknown as CastSnapshot;
  assert.equal(televisionWarmupPlan(shooter,'eliska',true).files.length,6);
  assert.deepEqual(televisionWarmupPlan(shooter,'eliska',true).names,plan.names);
  const x01 = { ...empty, game:{mode:'x01',players:[{player:{name:'X01'}}]} } as unknown as CastSnapshot;
  const cricket = { ...empty, game:{mode:'cricket',score:{players:[{player:{name:'Cricket'}}]}} } as unknown as CastSnapshot;
  const killer = { ...empty, game:{mode:'killer',score:{players:[{player:{name:'Killer'}}]}} } as unknown as CastSnapshot;
  assert.deepEqual(televisionWarmupPlan(x01,'eliska',true).names,['X01']); assert.deepEqual(televisionWarmupPlan(cricket,'eliska',true).names,['Cricket']); assert.deepEqual(televisionWarmupPlan(killer,'eliska',true).names,['Killer']);
});
test('Příprava probíhá po jedné, opakovaný snímek ji neopakuje a změna hlasu ruší starou práci', async () => {
  const warmup = prepare(), requests: TvAudioRequest[] = [], cancelled: string[] = []; let finish!: (ok: boolean) => void; let plays = 0;
  setTelevisionAudioOutput({ play: async () => { plays++; return true; }, prepare: request => { requests.push(request); return new Promise(resolve => { finish = resolve; }); }, cancel: id => cancelled.push(id) });
  warmup.update(empty); warmup.update(empty); await turn(); assert.equal(requests.length,1);
  finish(true); await turn(); assert.equal(requests.length,2);
  setCallerVoice('martin'); warmup.update(empty); await turn(); assert.deepEqual(cancelled,[requests[1].id]);
  assert.equal(requests.length,3); assert.ok(requests[2].source.kind === 'file' && requests[2].source.path.includes('/martin/'));
  setTelevisionSoundEnabled(false); warmup.update(empty); await turn(); assert.equal(cancelled.length,2); assert.equal(plays,0);
  finish(true); await turn(); assert.equal(requests.length,3);
});
test('Vybraná jména se tiše připraví po souborech; stará TV nevyvolá ani syntézu', async t => {
  const warmup = prepare(), requests: TvAudioRequest[] = [], names: string[] = [], url = createAudioBlob(new Uint8Array(44));
  t.mock.method(playerSpeech,'prepare',async (name: string, voice: string) => { names.push(`${voice}/${name}`); return url; });
  setTelevisionAudioOutput({play:async () => { throw Error('nesmí hrát'); },prepare:async request => { requests.push(request); return true; },cancel() {}});
  try {
    warmup.select([{name:'Radek'},{name:'Radek'},{name:'Bot',bot:true}]); await turn(); await turn();
    assert.equal(requests.length,6); assert.deepEqual(names,['eliska/Radek']); assert.equal(requests.at(-1)?.source.kind,'wav');
    warmup.update(empty); await turn(); assert.equal(requests.length,6);
    warmup.stop(); setTelevisionAudioOutput({play:async () => true,cancel() {}}); warmup.select([{name:'Jiný'}]); await turn();
    assert.deepEqual(names,['eliska/Radek']);
  } finally { releaseAudioBlob(url); }
});
