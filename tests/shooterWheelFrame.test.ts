import test from 'node:test';
import assert from 'node:assert/strict';
import { sameShooterWheelFrame } from '../src/game/shooterWheelFrame.ts';
import type { ShooterWheelFrame } from '../src/game/shooterWheelFrame.ts';

const frame = (remainingMs: number, patch: Partial<ShooterWheelFrame> = {}): ShooterWheelFrame => ({
  clock: { phase: 'drawing', drawStage: 'both', remainingMs }, seconds: 5, target: 8, rotationKey: 123, timerKey: '1:0:0', ...patch,
});

test('Kolo nevyžaduje React snímky uprostřed losu, odhalení se nikdy nepřeskočí', () => {
  const start = frame(3600);
  for (let ms = 3500; ms > 400; ms -= 100) assert.equal(sameShooterWheelFrame(start, frame(ms)), true);
  assert.equal(sameShooterWheelFrame(start, frame(400)), false);
  assert.equal(sameShooterWheelFrame(start, frame(3000, { clock: { phase: 'drawing', drawStage: 'reveal', remainingMs: 3000 } })), false);
  assert.equal(sameShooterWheelFrame(frame(400), frame(0)), true, 'čekání na hlášení neotáčí kolo znovu');
});

test('Prstenec zůstává plynulý; přístupná sekunda, červená čtvrtina i nula se aktualizují', () => {
  const running = (ms: number) => frame(ms, { clock: { phase: 'running', remainingMs: ms } });
  assert.equal(sameShooterWheelFrame(running(5000), running(4100)), true);
  assert.equal(sameShooterWheelFrame(running(4100), running(4000)), false);
  assert.equal(sameShooterWheelFrame(running(1300), running(1250)), false);
  assert.equal(sameShooterWheelFrame(running(1200), running(1100)), true);
  assert.equal(sameShooterWheelFrame(running(100), running(0)), false);
});

test('Stejný cíl v novém tahu, nový los a změny pravidel vyžadují nový snímek', () => {
  const a = frame(3600);
  for (const patch of [{ target: 25 }, { seconds: 3 }, { rotationKey: 124 }, { timerKey: '1:1:0' }, { rotateBoard: true }]) {
    assert.equal(sameShooterWheelFrame(a, frame(3600, patch)), false);
  }
  for (const phase of ['announcing', 'feedback', 'off', 'paused', 'manual', 'running', 'finished'] as const) {
    assert.equal(sameShooterWheelFrame(a, frame(0, { clock: { phase, remainingMs: 0 } })), false);
  }
});

test('Zásah, netrefa a odstranění odezvy se neztratí při stabilní časomíře', () => {
  const a = frame(3000), shotFeedback = { id: 1, hit: true, at: 1000 };
  const cue = frame(2900, { clock: { ...a.clock, remainingMs: 2900, shotFeedback } });
  assert.equal(sameShooterWheelFrame(a, cue), false);
  assert.equal(sameShooterWheelFrame(cue, { ...cue, clock: { ...cue.clock, remainingMs: 2800 } }), true);
  assert.equal(sameShooterWheelFrame(cue, a), false);
  for (const patch of [{ id: 2 }, { hit: false }, { at: 2000 }]) {
    assert.equal(sameShooterWheelFrame(cue, { ...cue, clock: { ...cue.clock, shotFeedback: { ...shotFeedback, ...patch } } }), false);
  }
});
