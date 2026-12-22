import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as turn } from 'node:timers/promises';
import { saveAndClose } from '../src/applicationShutdown.ts';
import type { ShutdownServices } from '../src/applicationShutdown.ts';
import { WindowCloseGuard } from '../src/windowClose.ts';
import { ArchiveWriteQueue, MatchTracker } from '../src/statistics/archiveTracker.ts';
import { addDart, createGame, makeDart } from '../src/game/x01.ts';
import type { ArchivedMatch } from '../src/statistics/archiveModel.ts';

test('zavření s pomalým zápisem profilů čeká bez potvrzení zápasu a nezavírá dvakrát', async () => {
  let release!: () => void, pending = true, destroyed = 0;
  const saving = new Promise<void>(resolve => { release = resolve; });
  const storage: ShutdownServices = { prepare: () => () => {}, pending: () => pending, log() {}, async save() { await saving; pending = false; } };
  const guard = new WindowCloseGuard(() => false, assert.fail, () => saveAndClose(async () => { destroyed++; }, storage), assert.fail, () => pending);
  let prevented = 0;
  guard.request({ preventDefault() { prevented++; } }); guard.request({ preventDefault() { prevented++; } });
  await turn(); assert.equal(destroyed, 0); assert.equal(prevented, 2);
  release(); await turn(); assert.equal(destroyed, 1);
});

test('odmítnutý závěrečný archiv zachová hru i novější hody a při retry uloží konec', async () => {
  let fail = false, destroyed = false;
  const rows: ArchivedMatch[] = [];
  const queue = new ArchiveWriteQueue(async match => { if (fail) throw Error('Disk je plný'); rows.push(match); });
  const tracker = new MatchTracker('x01', queue, crypto.randomUUID(), 'test');
  let game = addDart(createGame({ startScore: 301, doubleOut: true, legsToWin: 1 }, [{ id: 'a', name: 'Anna', color: '#ffffff' }]), makeDart(20, 1));
  tracker.begin(game); await queue.flush();
  const storage: ShutdownServices = { prepare: () => tracker.prepareClose(), pending: () => queue.size > 0, log() {}, save: () => queue.flush() };
  fail = true;
  await assert.rejects(saveAndClose(async () => { destroyed = true; }, storage), /Disk je plný/);
  assert.equal(destroyed, false); assert.equal(game.current[0].score, 20);
  game = addDart(game, makeDart(5, 1)); tracker.capture(game, 'manual');
  fail = false; await queue.flush();
  assert.equal(rows.at(-1)!.status, 'active'); assert.equal(rows.at(-1)!.endedAt, null);
  assert.equal(rows.at(-1)!.replay.game.current.length, 2);
  await saveAndClose(async () => { destroyed = true; }, storage);
  assert.equal(destroyed, true); assert.equal(rows.at(-1)!.status, 'aborted');
  assert.equal(rows.at(-1)!.replay.game.current.length, 2);
});

test('selhání destrukce vrátí i již uložený konec do aktivního archivu', async () => {
  const rows: ArchivedMatch[] = [], queue = new ArchiveWriteQueue(async m => { rows.push(m); });
  const tracker = new MatchTracker('x01', queue, crypto.randomUUID(), 'test');
  tracker.begin(createGame({ startScore: 301, doubleOut: true, legsToWin: 1 }, [{ id: 'a', name: 'Anna', color: '#ffffff' }]));
  await assert.rejects(saveAndClose(async () => { throw Error('Window failed'); }, {
    prepare: () => tracker.prepareClose(), pending: () => queue.size > 0, log() {}, save: () => queue.flush(),
  }), /Window failed/);
  await queue.flush(); assert.equal(rows.at(-1)!.status, 'active'); assert.equal(rows.at(-1)!.endedAt, null);
});

test('timeout ukládání nezavře okno po pozdním dokončení původního zápisu', async () => {
  let release!: () => void, destroyed = false, rolledBack = false;
  const storage: ShutdownServices = { prepare: () => () => { rolledBack = true; }, pending: () => false, log() {},
    save: () => new Promise<void>(resolve => { release = resolve; }) };
  await assert.rejects(saveAndClose(async () => { destroyed = true; }, storage, 20), /Ukládání trvá/);
  assert.equal(rolledBack, true); release(); await turn(); assert.equal(destroyed, false);
});

test('nové zápisy vzniklé během ukládání znovu projdou před destrukcí', async () => {
  let pending = true, passes = 0;
  await saveAndClose(async () => { assert.equal(passes, 2); }, {
    prepare: () => () => {}, pending: () => pending, log() {}, async save() { passes++; pending = passes === 1; },
  });
});

test('hod přijatý během neúspěšného zavírání přežije vrácení konce v archivu', async () => {
  let blocked = false, rejectWrite!: (error: Error) => void;
  const rows: ArchivedMatch[] = [], queue = new ArchiveWriteQueue(async match => {
    if (blocked) await new Promise<void>((_resolve, reject) => { rejectWrite = reject; });
    rows.push(match);
  });
  const tracker = new MatchTracker('x01', queue, crypto.randomUUID(), 'test');
  let game = addDart(createGame({ startScore: 301, doubleOut: true, legsToWin: 1 }, [{ id: 'a', name: 'Anna', color: '#ffffff' }]), makeDart(20, 1));
  tracker.begin(game); await queue.flush(); blocked = true;
  const closing = saveAndClose(async () => { assert.fail('Okno se nesmí zavřít'); }, {
    prepare: () => tracker.prepareClose(), pending: () => queue.size > 0, log() {}, save: () => queue.flush(),
  });
  await turn(); game = addDart(game, makeDart(5, 1)); tracker.capture(game, 'board');
  rejectWrite(Error('Disk')); await assert.rejects(closing, /Disk/);
  blocked = false; await queue.flush();
  assert.equal(rows.at(-1)!.status, 'active');
  assert.deepEqual(rows.at(-1)!.replay.game.current.map(d => d.score), [20, 5]);
});
