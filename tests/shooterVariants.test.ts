import test from 'node:test';
import assert from 'node:assert/strict';
import { addShooterDart, commitShooterVisit, createShooter, DEFAULT_SHOOTER_SETTINGS, deriveShooter, setShooterVisit,
  shooterBotTarget, shooterDartPoints, shooterMiss, shooterRoundTarget, shooterTargets, undoShooter, validShooterSettings } from '../src/game/shooter.ts';
import { parseShooterSetup } from '../src/game/shooterSetup.ts';
import { makeDart } from '../src/game/x01.ts';
import { readCastMessage, shooterDisplay } from '../src/cast/protocol.ts';
import { shooterScore, shooterWheelTarget } from '../src/game/shooterPresentation.ts';

const players = ['A', 'B'].map(name => ({ id: name, name, color: '#fff' }));
const classic = DEFAULT_SHOOTER_SETTINGS;
const message = (game: unknown) => ({ v: 1, seq: 1, type: 'state', snapshot: { venue: 'Test', autodartsEnabled: true, boardVisible: true, game } });
const bullSeed = Array.from({ length: 1000 }, (_, i) => i).find(seed => shooterRoundTarget(seed, 0) === 25)!;

test('Trvalé kolo drží při zvuku a po tahu původní cíl, nový při hlášení neodhalí', () => {
  let game = createShooter({ ...classic, variant: 'dart' }, players, 765);
  const first = deriveShooter(game).target;
  game = addShooterDart(game, shooterMiss());
  let score = shooterScore(deriveShooter(game));
  assert.notEqual(score.target, first);
  assert.equal(shooterWheelTarget(score, 'feedback'), first);
  assert.equal(shooterWheelTarget(score, 'announcing'), undefined);
  assert.equal(shooterWheelTarget(score, 'drawing'), score.target);
  assert.equal(shooterWheelTarget(score, 'off'), score.target);
  assert.equal(shooterWheelTarget(score, 'countdown'), score.target);
  game = setShooterVisit(game, [shooterMiss(), shooterMiss(), shooterMiss()]);
  score = shooterScore(deriveShooter(game));
  assert.equal(score.target, undefined);
  assert.equal(shooterWheelTarget(score, 'takeout'), score.targets[2]);
  const bull = shooterScore(deriveShooter(createShooter(classic, players, bullSeed)));
  assert.equal(shooterWheelTarget(bull, 'off'), 25);
});

test('Shooter: výchozích 15 kol, uložené volby a nový strop 25 kol', () => {
  assert.equal(parseShooterSetup(null).settings.rounds, 15);
  assert.equal(parseShooterSetup('{').settings.rounds, 15);
  for (const rounds of [6, 10, 15, 20, 25] as const) {
    assert.equal(parseShooterSetup(JSON.stringify({ settings: { ...classic, rounds } })).settings.rounds, rounds);
  }
  for (const rounds of [0, 16, 24, 26, 30, 25.5]) {
    const invalid = { ...classic, rounds };
    assert.equal(validShooterSettings(invalid), false);
    assert.equal(parseShooterSetup(JSON.stringify({ settings: invalid })).settings.rounds, 15);
  }
});

test('Shooter: 25. kolo skončí až po všech hráčích, Zpět a TV zachovají délku', () => {
  for (const variant of ['classic', 'dart'] as const) {
    let game = createShooter({ ...classic, variant, rounds: 25 }, players, 19);
    for (let visit = 0; visit < 48; visit++) game = commitShooterVisit(game);
    let state = deriveShooter(game);
    assert.equal(state.finished, false);
    assert.equal(state.round, 25);
    assert.equal(state.current, 0);
    assert.ok(readCastMessage(message(shooterDisplay(state, { phase: 'off', remainingMs: 0 }))));
    game = commitShooterVisit(game);
    state = deriveShooter(game);
    assert.equal(state.finished, false);
    assert.equal(state.current, 1);
    game = commitShooterVisit(game);
    state = deriveShooter(game);
    assert.equal(state.finished, true);
    assert.equal(state.round, 25);
    assert.deepEqual(state.attempts, [75, 75]);
    assert.ok(readCastMessage(message(shooterDisplay(state, { phase: 'finished', remainingMs: 0 }))));
    assert.equal(commitShooterVisit(game), game);
    const restored = deriveShooter(undoShooter(game));
    assert.equal(restored.finished, false);
    assert.equal(restored.round, 25);
    assert.equal(restored.current, 1);
  }
});

test('Shooter: obě varianty podporují všechny nabízené konce, počty kol a časové limity', () => {
  for (const variant of ['classic', 'dart'] as const) for (const rounds of [5, 6, 9, 10, 12, 15, 20, 25] as const)
    for (const seconds of [0, 10, 15] as const) for (const finish of ['rounds', 'race'] as const) {
      const settings = { variant, finish, rounds, seconds };
      assert.equal(validShooterSettings(settings), true);
      let game = createShooter(settings, players, 19);
      const target = deriveShooter(game).target!;
      game = addShooterDart(game, makeDart(target, target === 25 ? 2 : 3));
      assert.equal(deriveShooter(game).points[0], variant === 'dart' ? 1 : target === 25 ? 4 : 3);
      assert.deepEqual(deriveShooter(game).hitCounts, [1, 0]);
    }
});

test('Shooter Klasický: cíl je stejný pro tři šipky a všechny hráče, mění se až v dalším kole', () => {
  let game = createShooter({ ...classic, rounds: 6 }, Array.from({ length: 8 }, (_, i) => ({ ...players[0], id: String(i) })), 18);
  for (let round = 0; round < 6; round++) {
    const target = deriveShooter(game).target!;
    assert.equal(target, shooterRoundTarget(18, round));
    if (round) assert.notEqual(target, shooterRoundTarget(18, round - 1));
    for (let player = 0; player < 8; player++) {
      assert.deepEqual(deriveShooter(game).targets, [target, target, target]);
      game = addShooterDart(game, makeDart(0, 0));
      assert.equal(deriveShooter(game).target, target);
      game = commitShooterVisit(game);
    }
  }
  assert.equal(deriveShooter(game).finished, true);
  assert.deepEqual(deriveShooter(game).attempts, Array(8).fill(18));
  assert.deepEqual(deriveShooter(game).winners, [0, 1, 2, 3, 4, 5, 6, 7]);
});

test('Shooter Klasický: los obsahuje všech 21 cílů, JSON replay a opravy ani Zpět jej nepřelosují', () => {
  const targets = Array.from({ length: 200 }, (_, i) => shooterRoundTarget(523, i));
  assert.equal(new Set(targets).size, 21);
  assert.ok(targets.every((n, i) => (n >= 1 && n <= 20 || n === 25) && n !== targets[i - 1]));
  let game = createShooter(classic, players, bullSeed);
  const original = deriveShooter(game).targets;
  game = addShooterDart(game, makeDart(25, 2));
  game = setShooterVisit(game, [shooterMiss()]);
  assert.deepEqual(deriveShooter(JSON.parse(JSON.stringify(game))).targets, original);
  game = commitShooterVisit(commitShooterVisit(game));
  assert.notDeepEqual(deriveShooter(game).targets, original);
  game = undoShooter(game);
  assert.deepEqual(deriveShooter(game).targets, original);
});

test('Shooter Klasický: násobky 1/2/3, BULL 2/4, falešné zásahy a odraz nebodují', () => {
  for (const multiplier of [1, 2, 3]) assert.equal(shooterDartPoints(makeDart(12, multiplier), 12, classic), multiplier);
  assert.equal(shooterDartPoints(makeDart(25, 1), 25, classic), 2);
  assert.equal(shooterDartPoints(makeDart(25, 2), 25, classic), 4);
  for (const dart of [makeDart(13, 3), shooterMiss(), shooterMiss('timeout'), shooterMiss('skipped'),
    { ...makeDart(12, 3), bouncer: true }, { ...makeDart(12, 1), score: 36 }]) assert.equal(shooterDartPoints(dart, 12, classic), 0);
  assert.equal(shooterDartPoints({ ...makeDart(25, 2), multiplier: 3, score: 75 }, 25, classic), 0);
  assert.equal(shooterDartPoints(makeDart(25, 2), 12, classic), 0);
  let game = createShooter(classic, players, bullSeed);
  for (let i = 0; i < 3; i++) game = addShooterDart(game, makeDart(25, 2));
  assert.equal(deriveShooter(game).visitResult.points, 12);
  assert.deepEqual(deriveShooter(game).hitCounts, [3, 0]);
  game = setShooterVisit(game, [makeDart(25, 1), shooterMiss('timeout'), shooterMiss('skipped')]);
  const state = deriveShooter(game);
  assert.deepEqual([state.points[0], state.hitCounts[0], state.attempts[0], state.dartsThrown[0]], [2, 1, 3, 1]);
});

test('Shooter Klasický: závod lze vyhrát překročením 15 bodů, další fyzické hody se při opravě přepočítají', () => {
  let game = createShooter({ ...classic, finish: 'race' }, players.slice(0, 1), bullSeed);
  for (let i = 0; i < 3; i++) game = addShooterDart(game, makeDart(25, 2));
  game = commitShooterVisit(game);
  const target = deriveShooter(game).target!;
  const darts = [makeDart(target, 2), makeDart(target, 3), makeDart(target, 3)];
  game = setShooterVisit(game, darts);
  assert.equal(deriveShooter(game).points[0], 17);
  assert.equal(deriveShooter(game).visit.length, 2);
  game = setShooterVisit(game, [shooterMiss(), shooterMiss(), darts[2]]);
  assert.equal(deriveShooter(game).visit.length, 3);
  assert.equal(deriveShooter(game).points[0], 15);
  game = commitShooterVisit(game);
  assert.equal(deriveShooter(game).finished, true);
  game = undoShooter(game);
  assert.equal(deriveShooter(game).finished, false);
  assert.equal(deriveShooter(game).points[0], 12);
});

test('Shooter: starší sestavy a hry zachovají nový cíl po každé šipce', () => {
  const old = { finish: 'rounds', rounds: 10, seconds: 0 } as const;
  const setup = parseShooterSetup(JSON.stringify({ settings: old, playerIds: ['A', 'A', 'B'], randomOrder: false }));
  assert.deepEqual(setup, { settings: { ...old, variant: 'dart', multipliers: true, roulette: true, randomTimeVersion: 3, targetVersion: 2, rotateBoard: false, timeFromFirstDart: false }, playerIds: ['A', 'B'], randomOrder: false });
  const game = createShooter(old, players, 13);
  assert.deepEqual(deriveShooter(game).targets, shooterTargets(13, 0));
  assert.equal(shooterDartPoints(makeDart(20, 3), 20, game.settings), 1);
  assert.deepEqual(parseShooterSetup(null, ['A']).settings, classic);
  assert.deepEqual(parseShooterSetup('{').settings, classic);
  assert.deepEqual(parseShooterSetup(JSON.stringify({ settings: { ...classic, variant: 'bad' } })).settings, classic);
  for (const variant of ['classic', 'dart'] as const) {
    const value = { settings: { ...classic, variant }, playerIds: ['A'], randomOrder: false };
    assert.deepEqual(parseShooterSetup(JSON.stringify(value)), value);
  }
});

test('Shooter boti: násobky cílí triple a vnitřní BULL, bez násobků single', () => {
  const game = createShooter(classic, players, bullSeed);
  assert.deepEqual(shooterBotTarget(deriveShooter(game)), makeDart(25, 2));
  const next = commitShooterVisit(commitShooterVisit(game));
  const state = deriveShooter(next);
  assert.deepEqual(shooterBotTarget(state), makeDart(state.target!, 3));
  const dart = deriveShooter(createShooter({ ...classic, variant: 'dart', multipliers: false }, players, 1));
  assert.deepEqual(shooterBotTarget(dart), makeDart(dart.target!, 1));
});

test('Shooter TV: BULL, 12 bodů, počty zásahů, kompatibilita a odmítnutí poškozených pravidel', () => {
  const game = createShooter(classic, players, bullSeed);
  const full = { ...game, current: [makeDart(25, 2), makeDart(25, 2), makeDart(25, 2)] };
  const display = shooterDisplay(deriveShooter(full), { phase: 'off', remainingMs: 0 });
  assert.ok(readCastMessage(message(display)));
  assert.ok(!('seed' in display.score) && !('history' in display.score));
  for (const change of [ { hitCounts: undefined }, { hitCounts: [4, 0] }, { hitCounts: [-1, 0] },
    { targets: [25, 25, 20] }, { target: 20 }, { targets: [26, 26, 26] }, { hits: [true, false, true] },
    { visitResult: { ...display.score.visitResult, points: 3 } }, { settings: { ...classic, variant: 'dart' } } ]) {
    assert.equal(readCastMessage(message({ ...display, score: { ...display.score, ...change } })), undefined);
  }
  const old = shooterDisplay(deriveShooter(createShooter({ finish: 'rounds', rounds: 10, seconds: 0 }, players, 1)), { phase: 'off', remainingMs: 0 });
  assert.ok(readCastMessage(message({ ...old, score: { ...old.score, hitCounts: undefined } })));
});
