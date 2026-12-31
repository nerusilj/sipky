import test from 'node:test';
import assert from 'node:assert/strict';
import { addShooterDart, createShooter, DEFAULT_SHOOTER_SETTINGS, deriveShooter } from '../src/game/shooter.ts';
import { shooterCompactTarget, shooterScore } from '../src/game/shooterPresentation.ts';
import { SHOOTER_DRAW_REVEAL_MS } from '../src/game/shooterDraw.ts';
import { makeDart } from '../src/game/x01.ts';

const players = [{ id: 'preview', name: 'Ukázka', color: '#86b9d6' }];
test('Úzký přehled neprozradí los během hlášení hráče nebo před odhalením', () => {
  const score = shooterScore(deriveShooter(createShooter(DEFAULT_SHOOTER_SETTINGS, players, 765)));
  assert.equal(shooterCompactTarget(score, { phase: 'announcing', remainingMs: 0 }), undefined);
  assert.equal(shooterCompactTarget(score, { phase: 'drawing', remainingMs: SHOOTER_DRAW_REVEAL_MS + 1 }), undefined);
  assert.equal(shooterCompactTarget(score, { phase: 'drawing', remainingMs: SHOOTER_DRAW_REVEAL_MS }), score.target);
  assert.equal(shooterCompactTarget(score, { phase: 'drawing', drawStage: 'reveal', remainingMs: 3000 }), score.target);
  assert.equal(shooterCompactTarget(score, { phase: 'running', remainingMs: 2500 }), score.target);
});

test('Úzký přehled po zásahu / při pauze drží stejný cíl jako celé kolo', () => {
  for (let seed = 1; seed <= 20; seed++) {
    let game = createShooter(DEFAULT_SHOOTER_SETTINGS, players, seed);
    const first = deriveShooter(game).target!;
    game = addShooterDart(game, makeDart(first, 1));
    let score = shooterScore(deriveShooter(game));
    assert.equal(shooterCompactTarget(score, { phase: 'feedback', remainingMs: 0 }), first);
    assert.equal(shooterCompactTarget(score, { phase: 'paused', remainingMs: 2000 }), score.target);
    for (let i = 1; i < 3; i++) game = addShooterDart(game, makeDart(0, 0));
    score = shooterScore(deriveShooter(game));
    assert.equal(shooterCompactTarget(score, { phase: 'off', remainingMs: 0 }), score.targets[2]);
  }
});
