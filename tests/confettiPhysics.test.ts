import test from 'node:test';
import assert from 'node:assert/strict';
import { stepConfetti } from '../src/effects/confettiPhysics.ts';
import type { ConfettiPiece } from '../src/effects/confettiPhysics.ts';

const piece = (): ConfettiPiece => ({ x: 50, y: 800, vx: .5, vy: -.8, velocity: 50, decay: .9, gravity: 3, drift: .1, wobble: 1, wobbleSpeed: .08, tilt: .4, tick: 0, ticks: 240, color: '#fff', scalar: 1, round: false });
test('TV konfety při polovičním kreslení zachovají 60Hz fyziku i délku oslavy', () => {
  const desktop = [piece()], television = [piece()];
  for (let i = 0; i < 120; i++) stepConfetti(desktop, 800, 1);
  for (let i = 0; i < 60; i++) stepConfetti(television, 800, 2);
  assert.deepEqual(television, desktop); assert.equal(television[0].tick, 120);
  for (let i = 0; i < 150; i++) stepConfetti(desktop, 800, 1);
  for (let i = 0; i < 75; i++) stepConfetti(television, 800, 2);
  assert.deepEqual(television, []); assert.deepEqual(desktop, []);
});
test('Konfety kompaktují stejné pole a zachovají pořadí živých částic', () => {
  const first = piece(), last = piece(), pieces = [{ ...piece(), tick: 240 }, first, { ...piece(), y: 900 }, last], original = pieces;
  stepConfetti(pieces, 800, 1); assert.equal(pieces, original); assert.equal(pieces.length, 2);
  assert.equal(pieces[0], first); assert.equal(pieces[1], last); assert.equal(first.tick, 1);
});
