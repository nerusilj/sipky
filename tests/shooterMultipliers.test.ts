import test from 'node:test';
import assert from 'node:assert/strict';
import { addShooterDart, commitShooterVisit, createShooter, DEFAULT_SHOOTER_SETTINGS, deriveShooter,
  setShooterVisit, shooterBotTarget, shooterDartPoints, shooterMiss, undoShooter, validShooterSettings } from '../src/game/shooter.ts';
import { parseShooterSetup } from '../src/game/shooterSetup.ts';
import { shooterRulesText } from '../src/game/shooterPresentation.ts';
import { makeDart } from '../src/game/x01.ts';
import { readCastMessage, shooterDisplay } from '../src/cast/protocol.ts';

const players = [{ id: 'test', name: 'Test', color: '#fff' }];
const message = (game: unknown) => ({ v: 1, seq: 1, type: 'state', snapshot: { venue: 'Test', autodartsEnabled: true, boardVisible: true, game } });

test('Shooter: násobky jsou v nové i starší přípravě zapnuté, výslovná volba se pamatuje', () => {
  assert.equal(parseShooterSetup(null).settings.multipliers, true);
  for (const variant of ['classic', 'dart'] as const) {
    const old = { variant, finish: 'rounds', rounds: 10, seconds: 0 } as const;
    assert.equal(parseShooterSetup(JSON.stringify({ settings: old })).settings.multipliers, true);
    for (const multipliers of [false, true]) {
      assert.equal(parseShooterSetup(JSON.stringify({ settings: { ...old, multipliers } })).settings.multipliers, multipliers);
    }
    // Starý herní záznam se na rozdíl od přípravy nepřevádí.
    const restored = JSON.parse(JSON.stringify(createShooter(old, players, 42)));
    assert.equal(shooterDartPoints(makeDart(20, 3), 20, restored.settings), variant === 'classic' ? 3 : 1);
  }
  for (const multipliers of [null, 1, 'true', {}]) {
    assert.equal(validShooterSettings({ ...DEFAULT_SHOOTER_SETTINGS, multipliers }), false);
  }
});

test('Shooter: přepínač v obou variantách řídí čísla, BULL, popis i cílení botů', () => {
  for (const variant of ['classic', 'dart'] as const) for (const multipliers of [false, true]) {
    const settings = { ...DEFAULT_SHOOTER_SETTINGS, variant, multipliers };
    for (const target of [12, 25]) for (const multiplier of target === 25 ? [1, 2] : [1, 2, 3]) {
      assert.equal(shooterDartPoints(makeDart(target, multiplier), target, settings), multipliers ? multiplier * (target === 25 ? 2 : 1) : 1);
    }
    for (const dart of [makeDart(13, 3), shooterMiss(), shooterMiss('timeout'), shooterMiss('skipped'), { ...makeDart(12, 3), bouncer: true }]) {
      assert.equal(shooterDartPoints(dart, 12, settings), 0);
    }
    assert.match(shooterRulesText(settings), multipliers ? /1 \/ 2 \/ 3 body/ : /platí za 1 bod/);
    const state = deriveShooter(createShooter(settings, players, 42));
    assert.deepEqual(shooterBotTarget(state), makeDart(state.target!, multipliers ? state.target === 25 ? 2 : 3 : 1));
  }
});

test('Shooter: násobky mění body, zachovají zásahy a úspěšnost při opravě, replay i Zpět', () => {
  for (const variant of ['classic', 'dart'] as const) for (const multipliers of [false, true]) {
    let game = createShooter({ ...DEFAULT_SHOOTER_SETTINGS, variant, multipliers }, players, 42);
    const targets = deriveShooter(game).targets;
    for (let i = 0; i < 3; i++) game = addShooterDart(game, makeDart(targets[i], targets[i] === 25 ? 2 : i + 1));
    const expected = game.current.reduce((sum, dart, i) => sum + shooterDartPoints(dart, targets[i], game.settings), 0);
    const state = deriveShooter(game);
    assert.deepEqual([state.points[0], state.hitCounts[0], state.attempts[0], state.dartsThrown[0]], [expected, 3, 3, 3]);
    assert.deepEqual(deriveShooter(JSON.parse(JSON.stringify(game))), state);
    const corrected = deriveShooter(setShooterVisit(game, [shooterMiss(), ...game.current.slice(1)]));
    assert.equal(corrected.points[0], expected - shooterDartPoints(game.current[0], targets[0], game.settings));
    assert.equal(corrected.hitCounts[0], 2);
    const undone = deriveShooter(undoShooter(commitShooterVisit(game)));
    assert.equal(undone.points[0], expected - shooterDartPoints(game.current[2], targets[2], game.settings));
    assert.deepEqual(undone.targets, targets);
  }
});

test('Shooter TV: přenese obě bodování a odmítne rozporná pravidla i součet', () => {
  for (const variant of ['classic', 'dart'] as const) for (const multipliers of [false, true]) {
    let game = createShooter({ ...DEFAULT_SHOOTER_SETTINGS, variant, multipliers }, players, 42);
    game = addShooterDart(game, makeDart(deriveShooter(game).target!, 2));
    const display = shooterDisplay(deriveShooter(game), { phase: 'off', remainingMs: 0 });
    assert.ok(readCastMessage(message(display)));
    const score = display.score;
    assert.equal(readCastMessage(message({ ...display, score: { ...score, settings: { ...score.settings, multipliers: !multipliers } } })), undefined);
    assert.equal(readCastMessage(message({ ...display, score: { ...score, visitResult: { ...score.visitResult, points: 99 } } })), undefined);
    if (multipliers) assert.equal(readCastMessage(message({ ...display, score: { ...score, hitCounts: undefined } })), undefined);
  }
});

test('Shooter: oba režimy bodování ukončí závod po dosažení 15 bodů a Zpět výhru vrátí', () => {
  for (const variant of ['classic', 'dart'] as const) for (const multipliers of [false, true]) {
    let game = createShooter({ ...DEFAULT_SHOOTER_SETTINGS, variant, multipliers, finish: 'race' }, players, 42);
    for (let i = 0; i < 50; i++) {
      const state = deriveShooter(game);
      if (state.visitResult.checkout) break;
      if (state.visitResult.closed) game = commitShooterVisit(game);
      else {
        const target = state.target!;
        game = addShooterDart(game, makeDart(target, target === 25 ? 2 : 3));
      }
    }
    assert.equal(deriveShooter(game).visitResult.checkout, true);
    assert.ok(deriveShooter(game).points[0] >= 15);
    const finished = commitShooterVisit(game);
    assert.equal(deriveShooter(finished).finished, true);
    assert.ok(deriveShooter(undoShooter(finished)).points[0] < 15);
  }
});
