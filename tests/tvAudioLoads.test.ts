import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as turn } from 'node:timers/promises';
import { SharedAudioLoads } from '../src/cast/sharedAudioLoads.ts';

test('Sdílená práce má nejvýše dva dekodéry a čekající hlášení předbíhá přípravu', async () => {
  const loads = new SharedAudioLoads<number>(), started: string[] = [], release = new Map<string, () => void>();
  const run = (key: string) => async () => { started.push(key); return new Promise<number>(resolve => release.set(key, () => resolve(1))); };
  const signal = new AbortController().signal;
  const a = loads.get('a', run('a'), signal, true), b = loads.get('b', run('b'), signal, true);
  const background = loads.get('background', run('background'), signal, true), foreground = loads.get('foreground', run('foreground'), signal);
  assert.deepEqual(started, ['a', 'b']); release.get('a')!(); await turn(); assert.deepEqual(started, ['a', 'b', 'foreground']);
  release.get('b')!(); await turn(); assert.deepEqual(started, ['a', 'b', 'foreground', 'background']);
  release.get('foreground')!(); release.get('background')!(); await Promise.all([a, b, foreground, background]); loads.dispose();
});

test('Sdílení oddělí zrušení zájemců, poslední zruší síť a dovolí čistý opakovaný pokus', async () => {
  const loads = new SharedAudioLoads<number>(), one = new AbortController(), two = new AbortController(); let calls = 0, signal!: AbortSignal, release!: (value: number) => void;
  const run = async (value: AbortSignal) => { calls++; signal = value; return new Promise<number>(resolve => { release = resolve; }); };
  const a = loads.get('same', run, one.signal), b = loads.get('same', run, two.signal);
  const cancelled = assert.rejects(a); one.abort(); await cancelled; assert.equal(signal.aborted, false); assert.equal(calls, 1);
  release(4); assert.equal(await b, 4); await turn();
  const last = new AbortController(), c = loads.get('same', run, last.signal), lastCancelled = assert.rejects(c); last.abort(); await lastCancelled;
  assert.equal(signal.aborted, true); release(8); await turn();
  assert.equal(await loads.get('same', async () => 9, two.signal), 9); loads.dispose();
});

test('Omezená fronta a dispose uvolní i čekající konzumenty bez dokončení nativního decode', async () => {
  const loads = new SharedAudioLoads<number>(), signal = new AbortController().signal;
  const jobs = Array.from({ length: 16 }, (_, i) => loads.get(String(i), async () => new Promise<number>(() => {}), signal, true));
  const settled = Promise.allSettled(jobs);
  await assert.rejects(loads.get('overflow', async () => 1, signal)); loads.dispose();
  assert.ok((await settled).every(value => value.status === 'rejected'));
  await assert.rejects(loads.get('closed', async () => 1, signal));
});
