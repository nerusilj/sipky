import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as turn } from 'node:timers/promises';

test('příprava pošle přes Tauri reset a kalibraci v pořadí, bez servisních resetů během čekání', async t => {
  const commands: unknown[][] = [];
  Object.defineProperty(globalThis, 'isTauri', { configurable: true, value: true });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {
    setInterval: () => 0,
    __TAURI_INTERNALS__: { invoke: async (name: string, args: unknown) => {
      if (name === 'send_board_command') commands.push([name, args]);
      return name === 'player_speech' ? new ArrayBuffer(0) : undefined;
    } },
  } });
  const { boardConnection } = await import('../src/connection.ts');
  const { startGame, endGame, getGameSnapshot } = await import('../src/game/gameStore.ts');
  const { legCalibration } = await import('../src/game/legCalibration.ts');
  const { setLegAutoCalibrationEnabled, setTakeoutAutoResetEnabled, setSoundEnabled } = await import('../src/settings.ts');
  const sockets: { onopen?: () => void; onmessage?: (event: { data: string }) => void }[] = [];
  t.mock.method(globalThis, 'WebSocket', function () {
    const socket = { close() {} }; sockets.push(socket); return socket;
  });
  let status = 'Throw';
  t.mock.method(globalThis, 'fetch', async (url: string) => url.endsWith('/api/version')
    ? new Response('2.1.0') : Response.json({ status, throws: [], running: true }));
  const state = (next: string) => { status = next; sockets[0].onmessage!({ data: JSON.stringify({ type: 'state', data: { status, throws: [], running: true } }) }); };
  t.mock.timers.enable({ apis: ['setTimeout'] });
  try {
    setSoundEnabled(false); setLegAutoCalibrationEnabled(true); setTakeoutAutoResetEnabled(true);
    boardConnection.connect('board.local:3181'); sockets[0].onopen!(); await turn();
    state('takeoutInProgress');
    startGame({ startScore: 101, doubleOut: false, legsToWin: 2 }, [{ id: 'a', name: 'A', color: '#ffffff' }]);
    t.mock.timers.tick(6000); await turn(); assert.equal(commands.length, 0);
    state('Throw'); await turn();
    assert.deepEqual(commands, [
      ['send_board_command', { address: 'board.local:3181', action: 'reset' }],
      ['send_board_command', { address: 'board.local:3181', action: 'calibrate' }],
    ]);
    assert.equal(legCalibration.get()?.phase, 'calibrating');
    state('Calibrating'); state('Throw'); await turn();
    assert.equal(legCalibration.get(), undefined); assert.equal(getGameSnapshot().game?.current.length, 0);
    assert.equal(boardConnection.get().commandResult?.action, 'calibrate');
  } finally {
    endGame(); boardConnection.disconnect(); setLegAutoCalibrationEnabled(false); setTakeoutAutoResetEnabled(false);
    Reflect.deleteProperty(globalThis, 'window');
    Reflect.deleteProperty(globalThis, 'isTauri');
  }
});
