import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_KILLER_SETTINGS, KILLER_VARIANTS, addKillerDart, commitKillerVisit, createKiller, deriveKiller, killerBotTarget, killerNumbers, killerTotals, setKillerVisit, undoKiller, validKillerSettings } from '../src/game/killer.ts';
import type { KillerGame, KillerSettings } from '../src/game/killer.ts';
import { KILLER_VARIANT_LABELS, killerHint, killerRulesDescription, killerScore, parseKillerSetup } from '../src/game/killerPresentation.ts';
import { makeDart } from '../src/game/x01.ts';
import type { Dart } from '../src/game/x01.ts';
import { BoardGameInput } from '../src/game/boardInput.ts';
import { CAST_PROTOCOL, killerDisplay, readCastMessage } from '../src/cast/protocol.ts';
import { parseLastPlayedMode } from '../src/game/lastPlayed.ts';

const players = Array.from({ length: 8 }, (_, i) => ({ id: String(i), name: `Hráč ${i + 1}`, color: '#ffffff' }));
const S = (n: number) => makeDart(n, 1), D = (n: number) => makeDart(n, 2), T = (n: number) => makeDart(n, 3), M = () => makeDart(0, 0);
const play = (game: KillerGame, darts: Dart[] = []) => commitKillerVisit(setKillerVisit(game, darts));
function assigned(settings: Partial<KillerSettings> = {}, count = 2) {
  let game = createKiller({ ...DEFAULT_KILLER_SETTINGS, assignment: 'throw', ...settings }, players.slice(0, count), 1234);
  for (let i = 0; i < count; i++) game = play(game, [S(i + 1)]);
  return game;
}

test('Killer: výchozí pravidla, 2–8 různých hráčů, validace pravidel i seedu', () => {
  assert.deepEqual(DEFAULT_KILLER_SETTINGS, { variant: 'classic', lives: 3, assignment: 'random', legsToWin: 1, restoreLives: false });
  for (const bad of [null, {}, { ...DEFAULT_KILLER_SETTINGS, lives: 4 }, { ...DEFAULT_KILLER_SETTINGS, variant: 'hidden' }, { ...DEFAULT_KILLER_SETTINGS, legsToWin: 6 }, { ...DEFAULT_KILLER_SETTINGS, assignment: 'manual' }]) assert.equal(validKillerSettings(bad), false);
  for (const list of [[], players.slice(0, 1), [...players, players[0]], [players[0], players[0]]]) assert.throws(() => createKiller(DEFAULT_KILLER_SETTINGS, list));
  for (const seed of [-1, 0x100000000, .5, NaN]) assert.throws(() => createKiller(DEFAULT_KILLER_SETTINGS, players, seed));
});

test('Killer: náhodná čísla 1–20 jsou odlišná, stabilní po replayi a opravách', () => {
  for (let seed = 0; seed < 80; seed++) {
    const game = createKiller(DEFAULT_KILLER_SETTINGS, players, seed), original = deriveKiller(game).numbers;
    assert.equal(new Set(original).size, 8); assert.ok(original.every(n => n! >= 1 && n! <= 20));
    assert.deepEqual(deriveKiller(JSON.parse(JSON.stringify(game))).numbers, original);
    assert.deepEqual(deriveKiller(setKillerVisit(game, [S(12)])).numbers, original);
    assert.deepEqual(deriveKiller(undoKiller(play(game, [S(12)]))).numbers, original);
  }
  assert.notDeepEqual(killerNumbers(123, 1, 8), killerNumbers(123, 2, 8));
});

for (const variant of KILLER_VARIANTS) for (const lives of [3, 5, 7] as const) {
  test(`Killer ${variant} / ${lives}: aktivace, útok, výhra, statistiky, Zpět`, () => {
    let game = assigned({ variant, lives });
    const activate = variant === 'easy' ? S(1) : D(1), attack = variant === 'double' ? D(2) : S(2);
    assert.equal(deriveKiller(setKillerVisit(game, [S(2)])).lives[1], lives, 'před aktivací nelze útočit');
    game = play(game, [activate]); game = play(game);
    for (let hits = 0; hits < lives;) {
      const count = Math.min(3, lives - hits), darts = Array.from({ length: count }, () => attack);
      const live = setKillerVisit(game, darts), state = deriveKiller(live);
      assert.equal(state.lives[1], lives - hits - count);
      hits += count;
      if (hits === lives) {
        assert.equal(state.visitResult.checkout, true); assert.equal(state.winner, undefined);
        const won = commitKillerVisit(live), final = deriveKiller(won);
        assert.equal(final.winner, 0); assert.deepEqual(final.legsWon, [1, 0]);
        assert.equal(killerTotals(final, 0).damage, lives); assert.equal(killerTotals(final, 0).eliminated, 1);
        assert.equal(killerTotals(final, 0).darts, lives + 1);
        assert.equal(addKillerDart(won, S(2)), won); assert.equal(commitKillerVisit(won), won);
        const back = deriveKiller(undoKiller(won));
        assert.equal(back.winner, undefined); assert.equal(back.lives[1], 1); assert.equal(back.legsWon[0], 0);
      } else { game = play(game, darts); game = play(game); }
    }
    assert.match(killerRulesDescription(game.settings), variant === 'easy' ? /libovolné části svého/ : /doublu svého/);
    assert.ok(KILLER_VARIANT_LABELS[variant]);
  });
}

test('Killer: aktivace a útok v témže tahu, vlastní číslo ani násobky nepřidávají životy', () => {
  const game = assigned();
  const state = deriveKiller(setKillerVisit(game, [D(1), T(2), D(2)]));
  assert.equal(state.killers[0], true); assert.equal(state.visitResult.activated, true);
  assert.deepEqual(state.lives, [3, 1]); assert.deepEqual(state.visitResult.damage, [0, 2]);
  const self = deriveKiller(setKillerVisit(game, [D(1), D(1), T(1)]));
  assert.deepEqual(self.lives, [3, 3]); assert.equal(self.killers[0], true);
  assert.equal(deriveKiller(setKillerVisit(game, [T(1)])).killers[0], false);
});

test('Killer Double: single a triple neaktivují ani neútočí, odražená šipka neplatí', () => {
  let game = assigned({ variant: 'double' });
  assert.equal(deriveKiller(setKillerVisit(game, [S(1), T(1), { ...D(1), bouncer: true }])).killers[0], false);
  game = play(game, [D(1)]); game = play(game);
  const state = deriveKiller(setKillerVisit(game, [S(2), T(2), { ...D(2), bouncer: true }]));
  assert.deepEqual(state.lives, [3, 3]); assert.deepEqual(state.visitResult.damage, [0, 0]);
});

test('Killer: zranění neruší aktivaci a ani vlastní zásah nevrací ztracené životy', () => {
  for (const variant of KILLER_VARIANTS) {
    let game = assigned({ variant });
    const activate = (n: number) => variant === 'easy' ? S(n) : D(n);
    const attack = (n: number) => variant === 'double' ? D(n) : S(n);
    game = play(game, [activate(1)]);
    game = play(game, [activate(2), attack(1), attack(1)]);
    const injured = deriveKiller(game);
    assert.deepEqual(injured.lives, [1, 3], variant);
    assert.deepEqual(injured.killers, [true, true], variant);
    const counterattack = deriveKiller(setKillerVisit(game, [attack(2), D(1), T(1)]));
    assert.deepEqual(counterattack.lives, [1, 2], variant);
    assert.deepEqual(counterattack.visitResult.damage, [0, 1], variant);
    assert.equal(counterattack.visitResult.activated, false, variant);
  }
});

test('Killer hodem: další leg vybírá čísla v otočeném pořadí celé sestavy', () => {
  let game = assigned({ legsToWin: 0 }, 3);
  game = play(game, [D(1), S(2), S(2)]);
  game = play(game); game = play(game);
  game = play(game, [S(2), S(3), S(3)]);
  game = play(game);
  game = play(game, [S(3)]);
  const next = deriveKiller(game);
  assert.equal(next.leg, 2);
  assert.deepEqual(next.order, [1, 2, 0]);
  assert.deepEqual(next.numbers, [null, null, null]);
  for (const [player, number] of [[1, 12], [2, 13], [0, 11]]) {
    assert.equal(deriveKiller(game).current, player);
    game = play(game, [D(number)]);
  }
  const ready = deriveKiller(game);
  assert.equal(ready.phase, 'playing'); assert.equal(ready.current, 1);
  assert.deepEqual(ready.numbers, [11, 12, 13]);
  assert.deepEqual(ready.killers, [false, false, false]);
  assert.deepEqual(ready.lives, [3, 3, 3]);
  assert.deepEqual(ready.legsWon, [1, 0, 0]);
});

test('Killer: vyřazení se přeskakují, pořadí a kola se počítají jen při oběhnutí sestavy', () => {
  let game = assigned({}, 4);
  game = play(game, [D(1), S(2), S(2)]); game = play(game); game = play(game); game = play(game);
  assert.equal(deriveKiller(game).round, 2);
  game = play(game, [S(2), S(2), S(3)]);
  let state = deriveKiller(game);
  assert.equal(state.current, 2); assert.equal(state.lives[1], 0); assert.equal(state.lives[2], 2);
  assert.deepEqual(state.history.at(-1)?.eliminated, [1]); assert.deepEqual(state.history.at(-1)?.damage, [0, 1, 1, 0]);
  game = play(game); game = play(game); state = deriveKiller(game);
  assert.equal(state.current, 0); assert.equal(state.round, 3);
});

test('Killer: oprava ruší vyřazení i aktivaci a další šipky se celé přepočítají', () => {
  let game = assigned();
  game = play(game, [D(1), S(2), S(2)]); game = play(game);
  const win = setKillerVisit(game, [T(2), S(2), S(2)]);
  assert.equal(deriveKiller(win).visit.length, 1);
  assert.deepEqual(deriveKiller(setKillerVisit(win, [S(12), S(12), S(12)])).lives, [3, 1]);
  const activation = assigned();
  assert.deepEqual(deriveKiller(setKillerVisit(activation, [S(1), S(2), S(2)])).lives, [3, 3]);
  assert.deepEqual(deriveKiller(setKillerVisit(activation, [D(1), S(2), S(2)])).lives, [3, 1]);
});

test('Killer hodem: střed, mimo, bouncer, poškozený hod a obsazené číslo se opakují', () => {
  let game = createKiller({ ...DEFAULT_KILLER_SETTINGS, assignment: 'throw' }, players.slice(0, 3));
  assert.equal(commitKillerVisit(game), game);
  for (const bad of [M(), S(25), D(25), { ...S(1), bouncer: true }, { ...S(3), score: 99 }]) {
    game = play(game, [bad]); const state = deriveKiller(game);
    assert.equal(state.current, 0); assert.equal(state.phase, 'selecting'); assert.deepEqual(state.numbers, [null, null, null]);
    assert.equal(state.history.at(-1)?.selectionError, 'miss');
  }
  game = play(game, [T(12), S(4)]); assert.deepEqual(deriveKiller(game).numbers, [12, null, null]);
  game = play(game, [D(12)]); assert.equal(deriveKiller(game).current, 1); assert.equal(deriveKiller(game).history.at(-1)?.selectionError, 'taken');
  game = play(game, [D(5)]); game = play(game, [S(20)]);
  const state = deriveKiller(game);
  assert.equal(state.phase, 'playing'); assert.equal(state.current, 0); assert.deepEqual(state.numbers, [12, 5, 20]);
  assert.deepEqual(state.killers, [false, false, false]); assert.equal(killerTotals(state, 0).darts, 0);
  const back = deriveKiller(undoKiller(game));
  assert.equal(back.phase, 'selecting'); assert.deepEqual(back.numbers, [12, 5, null]); assert.equal(back.current, 2);
});

for (const assignment of ['random', 'throw'] as const) test(`Killer ${assignment}: další leg resetuje životy a aktivaci, střídá začátek; Zpět obnoví původní leg`, () => {
  let game = createKiller({ ...DEFAULT_KILLER_SETTINGS, assignment, legsToWin: 2 }, players.slice(0, 2), 63);
  if (assignment === 'throw') { game = play(game, [S(12)]); game = play(game, [S(8)]); }
  const oldNumbers = deriveKiller(game).numbers;
  game = play(game, [D(oldNumbers[0]!), S(oldNumbers[1]!), T(oldNumbers[1]!)]); game = play(game);
  game = play(game, [D(oldNumbers[1]!)]);
  const state = deriveKiller(game);
  assert.equal(state.leg, 2); assert.equal(state.current, 1); assert.deepEqual(state.order, [1, 0]);
  assert.deepEqual(state.legsWon, [1, 0]); assert.deepEqual(state.lives, [3, 3]); assert.deepEqual(state.killers, [false, false]);
  assert.equal(state.phase, assignment === 'throw' ? 'selecting' : 'playing');
  assert.deepEqual(state.numbers, assignment === 'throw' ? [null, null] : killerNumbers(63, 2, 2));
  const back = deriveKiller(undoKiller(game));
  assert.equal(back.leg, 1); assert.equal(back.current, 0); assert.deepEqual(back.numbers, oldNumbers);
  assert.deepEqual(back.lives, [3, 1]); assert.deepEqual(back.legsWon, [0, 0]);
});

test('Killer dokola: nikdy neuzavře zápas, zachová skóre a obnoví další leg', () => {
  let game = assigned({ legsToWin: 0 });
  game = play(game, [D(1), S(2), S(2)]); game = play(game); game = play(game, [S(2)]);
  const state = deriveKiller(game); assert.equal(state.winner, undefined); assert.equal(state.leg, 2); assert.equal(state.legsWon[0], 1);
});

test('Killer: boti umí výběr čísel, aktivaci i dohrání všech variant bez útoku na sebe a vyřazené', () => {
  for (const variant of KILLER_VARIANTS) for (const assignment of ['random', 'throw'] as const) {
    let game = createKiller({ ...DEFAULT_KILLER_SETTINGS, variant, assignment }, players.slice(0, 4), 11);
    for (let step = 0; step < 300 && deriveKiller(game).winner === undefined; step++) {
      const state = deriveKiller(game), dart = killerBotTarget(state);
      if (state.phase === 'playing' && state.killers[state.current]) assert.notEqual(dart.number, state.numbers[state.current]);
      game = addKillerDart(game, dart); if (deriveKiller(game).visitResult.closed) game = commitKillerVisit(game);
    }
    assert.notEqual(deriveKiller(game).winner, undefined, `${variant}/${assignment}`);
  }
});

test('Killer: uložená příprava má bezpečné výchozí volby, zachová všechna platná pravidla', () => {
  assert.equal(parseLastPlayedMode('killer'), 'killer');
  for (const bad of [null, '{', '[]', '{}', 'true', '"x"']) {
    const setup = parseKillerSetup(bad);
    assert.equal(setup.variant, 'classic'); assert.equal(setup.lives, 3); assert.equal(setup.assignment, 'random');
  }
  const setup = parseKillerSetup(JSON.stringify({ playerIds: ['a', 'a', 2, 'b'], variant: 'double', lives: 7, assignment: 'throw', legsToWin: 5, randomOrder: false }));
  assert.deepEqual(setup, { playerIds: ['a', 'b'], variant: 'double', lives: 7, assignment: 'throw', legsToWin: 5, randomOrder: false, restoreLives: false });
  assert.match(killerHint(killerScore(deriveKiller(assigned()))), /double 1 \(úzký vnější prstenec\)/);
});

const frame = (darts: Dart[] = [], event = 'throwDetected') => ({ type: 'state', data: { connected: true, running: true, event, throws: darts.map(d => ({ segmentNumber: d.number, multiplier: d.multiplier, segmentName: d.name })) } });
test('Killer Autodarts 2.1: výběr jednou šipkou, opravy, částečné vytažení a jediné potvrzení', () => {
  const board = new BoardGameInput<KillerGame>({ commit: commitKillerVisit, setVisit: setKillerVisit, status: deriveKiller });
  board.handle(frame()); board.begin();
  let game = createKiller({ ...DEFAULT_KILLER_SETTINGS, assignment: 'throw' }, players.slice(0, 2));
  game = board.handle(frame([S(12)]), game).game!;
  assert.equal(deriveKiller(game).current, 0); assert.equal(deriveKiller(game).numbers[0], 12);
  game = board.handle(frame([D(15)]), game).game!;
  board.overrideDart(0, T(8)); game = setKillerVisit(game, [T(8)]);
  game = board.handle(frame([D(15)]), game).game!; assert.equal(deriveKiller(game).numbers[0], 8);
  const taking = board.handle(frame([], 'takeoutInProgress'), game); assert.equal(taking.committed, false);
  const done = board.handle(frame([], 'takeoutFinished'), taking.game); assert.equal(done.committed, true); game = done.game!;
  assert.equal(deriveKiller(game).current, 1); assert.equal(deriveKiller(game).history.length, 1);
  assert.equal(board.handle(frame(), game).committed, false);
});

test('Killer TV: všechny varianty a výběr; odmítnutí poškozených životů, čísel, pořadí a výsledku', () => {
  for (const variant of KILLER_VARIANTS) {
    const state = deriveKiller(assigned({ variant })), display = killerDisplay(state);
    const message = (game: unknown) => ({ v: CAST_PROTOCOL, type: 'state', seq: 1, snapshot: { venue: '', boardVisible: true, autodartsEnabled: true, game } });
    assert.ok(readCastMessage(message(JSON.parse(JSON.stringify(display)))));
    const mutations = [
      (g: typeof display) => { g.score.players[0].lives = -1; },
      (g: typeof display) => { g.score.players[0].lives = 8; },
      (g: typeof display) => { g.score.players[0].number = g.score.players[1].number; },
      (g: typeof display) => { g.score.players[0].number = null; },
      (g: typeof display) => { g.score.active = 8; },
      (g: typeof display) => { g.result.damage = [0]; },
      (g: typeof display) => { g.result.eliminated = [88]; },
      (g: typeof display) => { g.settings = { ...g.settings, lives: 5 }; },
    ];
    for (const change of mutations) { const bad = structuredClone(display); change(bad); assert.equal(readCastMessage(message(bad)), undefined); }
    const picking = createKiller({ ...DEFAULT_KILLER_SETTINGS, assignment: 'throw', variant }, players.slice(0, 8));
    assert.ok(readCastMessage(message(killerDisplay(deriveKiller(picking)))));
    assert.ok(!JSON.stringify(display).includes('seed'));
  }
});
