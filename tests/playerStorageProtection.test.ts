import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as turn } from 'node:timers/promises';
import { inspectPlayers } from '../src/players/playerList.ts';

// Vlastní IPC; žádné skutečné profily ani souborový systém.
let loaded = '[]', fail = false, hold = false, release!: () => void;
const writes: string[] = [];
(globalThis as any).isTauri = true;
(globalThis as any).window = { __TAURI_INTERNALS__: { invoke: async (command: string, args: { json?: string }) => {
  if (command === 'load_players') return loaded;
  if (command === 'player_speech') return new ArrayBuffer(44);
  if (command === 'restore_players') {if(fail)throw Error('Disk je plný');loaded=args.json!;return 'isolated-backup.json';}
  if (command === 'save_players') {
    if (hold) await new Promise<void>(resolve => { release = resolve; });
    if (fail) throw Error('Disk je plný');
    writes.push(args.json!); return;
  }
  throw Error(command);
} } };

test('platné staré profily se upravovat mohou, ztracené položky a duplicity jsou rozpoznané', () => {
  assert.equal(inspectPlayers('[{"id":"a","name":"Anna"}]').rejected, 0);
  assert.equal(inspectPlayers('[{"id":"a","name":"Anna"},{"id":"a","name":"Duplicitní"},null]').rejected, 2);
  assert.throws(() => inspectPlayers('{}')); assert.throws(() => inspectPlayers('nejson'));
});

test('store zablokuje zápis částečně poškozeného pole a zachová jeho originál', async () => {
  loaded = '[{"id":"a","name":"Anna"},{"id":"recoverable","name":123}]';
  const original = loaded, modulePath = '../src/players/players.ts?protection';
  const store = await import(modulePath); await turn();
  assert.equal(store.getPlayersSnapshot().readOnly, true);
  assert.equal(store.getPlayersSnapshot().players.length, 1);
  assert.match(store.getPlayersSnapshot().error, /neplatných nebo duplicitních/);
  assert.throws(() => store.createPlayer('Nový hráč'), /zablokované/);
  await turn(); assert.equal(writes.length, 0); assert.equal(loaded, original);
});

test('fronta hráčů počká na zápis, zachová poslední seznam při chybě a umí retry', async () => {
  loaded = '[]'; const modulePath = '../src/players/players.ts?pending';
  const store = await import(modulePath); await turn();
  hold = true; store.createPlayer('Anna'); await turn();
  let settled = false;
  const first = store.flushPlayerWrites().then(() => { settled = true; });
  store.createPlayer('Petr'); await turn();
  assert.equal(settled, false); assert.equal(store.hasPendingPlayerWrites(), true);
  hold = false; release(); await first;
  assert.equal(store.hasPendingPlayerWrites(), false);
  assert.deepEqual(JSON.parse(writes.at(-1)!).map((p: any) => p.name), ['Anna', 'Petr']);
  fail = true; store.changePlayerName(store.getPlayersSnapshot().players[0].id, 'Anna N.');
  await assert.rejects(store.flushPlayerWrites(), /Disk je plný/);
  assert.equal(store.hasPendingPlayerWrites(), true);
  fail = false; await store.flushPlayerWrites();
  assert.deepEqual(JSON.parse(writes.at(-1)!).map((p: any) => p.name), ['Anna N.', 'Petr']);
  assert.equal(store.getPlayersSnapshot().error, undefined);
});

test('obnova profilů při chybě zachová živý registr; reload opraví chráněné čtení bez restartu',async()=>{
  loaded='[{"id":"a","name":"Anna"}]';const modulePath='../src/players/players.ts?restore';const store=await import(modulePath);await turn();
  const before=store.getPlayersSnapshot().players;fail=true;
  await assert.rejects(store.restorePlayers([{...before[0],name:'Nová Anna'}]),/Disk je plný/);
  assert.deepEqual(store.getPlayersSnapshot().players,before);assert.equal(store.getPlayersSnapshot().readOnly,false);
  fail=false;await store.restorePlayers([{...before[0],name:'Nová Anna'}]);assert.equal(store.getPlayersSnapshot().players[0].name,'Nová Anna');
  loaded='broken';await assert.rejects(store.reloadPlayers());assert.equal(store.getPlayersSnapshot().readOnly,true);
  loaded='[{"id":"b","name":"Petr"}]';await store.reloadPlayers();assert.equal(store.getPlayersSnapshot().readOnly,false);assert.equal(store.getPlayersSnapshot().players[0].id,'b');
});
