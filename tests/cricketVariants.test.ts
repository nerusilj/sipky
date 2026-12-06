import test from 'node:test';
import assert from 'node:assert/strict';
import { CRICKET_SCORING, CRICKET_VARIANTS, addCricketDart, commitCricketVisit, createCricket, cricketTotals, deriveCricket, setCricketVisit, undoCricket } from '../src/game/cricket.ts';
import type { CricketGame, CricketSettings } from '../src/game/cricket.ts';
import { cricketScore, cricketRulesDescription, cricketRulesLabel } from '../src/game/cricketPresentation.ts';
import { parseCricketSetup } from '../src/game/cricketSetup.ts';
import { BOT_PLAYERS, cricketBotTarget } from '../src/game/bots.ts';
import { cricketDisplay, readCastMessage, CAST_PROTOCOL } from '../src/cast/protocol.ts';
import { BoardGameInput } from '../src/game/boardInput.ts';
import { makeDart } from '../src/game/x01.ts';
import type { Dart } from '../src/game/x01.ts';

const players = Array.from({ length: 3 }, (_, i) => ({ id: String(i), name: `Hráč ${i + 1}`, color: '#ffffff' }));
const T = (n: number) => makeDart(n, 3), D = (n: number) => makeDart(n, 2), S = (n: number) => makeDart(n, 1);
const create = (settings: Partial<CricketSettings> = {}, count = 2) => createCricket({ legsToWin: 1, ...settings }, players.slice(0, count), () => .12345);
const play = (game: CricketGame, darts: Dart[]) => commitCricketVisit(setCricketVisit(game, darts));

test('Low Pitch: přesně 1–6 a BULL; standardní násobky a bodování', () => {
  const game = create({ variant: 'low' });
  assert.deepEqual(deriveCricket(game).targets, [6, 5, 4, 3, 2, 1, 25]);
  const state = deriveCricket(setCricketVisit(game, [T(20), S(1), T(1)]));
  assert.equal(state.marks[0][5], 3); assert.equal(state.points[0], 1); assert.equal(state.visitResult.marks, 4);
});

test('Cut Throat: body jen nezavřeným soupeřům, celkem rozdané i individuálně obdržené; oprava a Zpět', () => {
  let game = create({ scoring: 'cutThroat' }, 3);
  game = play(game, [T(20)]); game = play(game, [T(20)]); game = play(game, []);
  game = setCricketVisit(game, [T(20)]);
  const state = deriveCricket(game);
  assert.deepEqual(state.points, [0, 0, 60]); assert.equal(state.visitResult.scored, 60);
  assert.deepEqual(state.visitResult.pointsByPlayer, [0, 0, 60]);
  assert.equal(cricketTotals(state, 2).points, 60); assert.equal(cricketTotals(state, 0).points, 0);
  const committed = commitCricketVisit(game);
  assert.equal(cricketTotals(deriveCricket(committed), 2).points, 60);
  assert.deepEqual(deriveCricket(undoCricket(committed)).points, [0, 0, 0]);
  assert.deepEqual(deriveCricket(setCricketVisit(game, [T(19)])).points, [0, 0, 0]);
  const both = deriveCricket(setCricketVisit(create({ scoring: 'cutThroat' }, 3), [S(20), T(20)]));
  assert.deepEqual(both.points, [0, 20, 20]); assert.equal(both.visitResult.scored, 40);
});

test('Cut Throat: po zavření všeho vyšší trest nestačí, shoda nejnižších bodů vyhrává', () => {
  let game = create({ scoring: 'cutThroat' });
  for (const darts of [[], [T(20), T(20)], [T(20), T(19), T(18)], [], [T(17), T(16), T(15)], []]) game = play(game, darts);
  game = play(game, [D(25), S(25)]);
  assert.deepEqual(deriveCricket(game).points, [60, 0]); assert.equal(deriveCricket(game).winner, undefined);
  game = play(game, []); game = play(game, [T(19)]);
  assert.deepEqual(deriveCricket(game).points, [60, 57]); assert.equal(deriveCricket(game).winner, undefined);
  game = play(game, []); game = play(game, [S(25), S(18)]);
  assert.deepEqual(deriveCricket(game).points, [60, 82]); assert.equal(deriveCricket(game).winner, 0);
});

test('No Score: přesah do MPR nepatří, body zůstávají nula, zavřené číslo už nepomůže', () => {
  const state = deriveCricket(setCricketVisit(create({ scoring: 'noScore' }), [S(20), T(20), T(20)]));
  assert.deepEqual(state.points, [0, 0]); assert.equal(state.visitResult.scored, 0);
  assert.equal(state.visitResult.marks, 3); assert.equal(cricketTotals(state, 0).mpr, 3);
});

test('Cut Throat: již zavřený hráč může vyhrát při tahu soupeře; body, leg i vítěz patří správnému hráči', () => {
  let game = create({ scoring: 'cutThroat' }, 3);
  for (const darts of [[], [T(20), T(20)], [T(20)], [T(20), T(19), T(18)], [], [],
    [T(17), T(16), T(15)], [T(19)], [], [D(25), S(25)], [T(19)], [T(18), T(18)], [], []]) game = play(game, darts);
  assert.equal(deriveCricket(game).current, 2); assert.deepEqual(deriveCricket(game).points, [60, 54, 117]);
  game = setCricketVisit(game, [S(18), T(19)]);
  assert.equal(deriveCricket(game).visitResult.winner, 0); assert.equal(deriveCricket(game).visit.length, 1);
  const state = deriveCricket(commitCricketVisit(game));
  assert.equal(state.winner, 0); assert.deepEqual(state.legsWon, [1, 0, 0]);
  assert.equal(state.history.at(-1)?.player, 2); assert.equal(state.history.at(-1)?.winner, 0);
  assert.deepEqual(state.points, [60, 72, 117]);
  assert.equal(deriveCricket(undoCricket(commitCricketVisit(game))).winner, undefined);
});

for (const variant of CRICKET_VARIANTS) for (const scoring of CRICKET_SCORING) {
  test(`Kombinace ${variant} / ${scoring}: vítězství, sólový trénink, další leg, reset a návrat`, () => {
    let game = create({ variant, scoring, legsToWin: 2 });
    const targets = deriveCricket(game).targets;
    for (const batch of [targets.slice(0, 3).map(T), targets.slice(3, 6).map(T)]) {
      game = play(game, batch); game = play(game, []);
    }
    const winning = setCricketVisit(game, [D(25), S(25), T(targets[0])]);
    assert.equal(deriveCricket(winning).visitResult.checkout, true); assert.equal(deriveCricket(winning).visit.length, 2);
    const next = commitCricketVisit(winning), state = deriveCricket(next);
    assert.equal(state.leg, 2); assert.equal(state.current, 1); assert.deepEqual(state.legsWon, [1, 0]);
    assert.ok(state.marks.every(row => row.every(n => n === 0))); assert.deepEqual(state.points, [0, 0]);
    assert.deepEqual(state.revealed, Array.from({ length: 7 }, (_, i) => variant !== 'hidden' || i === 6));
    const back = deriveCricket(undoCricket(next));
    assert.equal(back.leg, 1); assert.deepEqual(back.targets, targets); assert.equal(back.marks[0][6], 2);
    let solo = create({ variant, scoring }, 1);
    solo = play(solo, targets.slice(0, 3).map(T)); solo = play(solo, targets.slice(3, 6).map(T)); solo = play(solo, [D(25), S(25)]);
    assert.equal(deriveCricket(solo).winner, 0);
    assert.match(cricketRulesLabel(state.settings), / · /); assert.ok(cricketRulesDescription(state.settings).length > 50);
  });
}

test('Random: šest unikátních čísel + BULL, stabilita po serializaci/opravě a nové losování pro další leg', () => {
  let game = create({ variant: 'random' }, 1);
  const targets = deriveCricket(game).targets;
  assert.equal(new Set(targets).size, 7); assert.equal(targets[6], 25);
  assert.ok(targets.slice(0, 6).every(n => n >= 1 && n <= 20));
  assert.deepEqual(deriveCricket(JSON.parse(JSON.stringify(game))).targets, targets);
  assert.deepEqual(deriveCricket(setCricketVisit(game, [T(20)])).targets, targets);
  game = { ...game, settings: { ...game.settings, legsToWin: 2 } };
  for (const batch of [targets.slice(0, 3).map(T), targets.slice(3, 6).map(T), [D(25), S(25)]]) game = play(game, batch);
  assert.notDeepEqual(deriveCricket(game).targets, targets);
  assert.deepEqual(deriveCricket(undoCricket(game)).targets, targets);
});

test('Hidden: zásah odhalí všem bez bonusu; netrefa a bouncer neodhalí, oprava a Zpět odhalení vrací', () => {
  const game = create({ variant: 'hidden' }); const targets = deriveCricket(game).targets;
  const target = targets[0], outside = Array.from({ length: 20 }, (_, i) => i + 1).find(n => !targets.includes(n))!;
  assert.deepEqual(cricketScore(deriveCricket(game)).targets, [null, null, null, null, null, null, 25]);
  const hit = setCricketVisit(game, [T(target)]), live = deriveCricket(hit);
  assert.equal(live.revealed[0], true); assert.equal(live.marks[0][0], 3); assert.equal(live.points[0], 0);
  assert.equal(cricketScore(deriveCricket(commitCricketVisit(hit))).targets[0], target);
  assert.equal(deriveCricket(undoCricket(commitCricketVisit(hit))).revealed[0], false);
  assert.equal(deriveCricket(setCricketVisit(hit, [T(outside)])).revealed[0], false);
  const bouncer = deriveCricket(setCricketVisit(game, [{ ...T(target), bouncer: true }, T(outside)]));
  assert.equal(bouncer.revealed[0], false); assert.deepEqual(bouncer.searched, [outside]);
});

test('Hidden TV: neodhalené cíle a seed se nepřenášejí; Low a Bez bodů nesou vlastní pravidla', () => {
  const game = create({ variant: 'hidden', scoring: 'cutThroat' }); const targets = deriveCricket(game).targets;
  const display = cricketDisplay(deriveCricket(setCricketVisit(game, [S(targets[2])])));
  assert.deepEqual(display.score.targets, [null, null, targets[2], null, null, null, 25]);
  assert.equal(display.settings.scoring, 'cutThroat');
  assert.ok(!JSON.stringify(display).includes('randomSeed')); assert.ok(!('searched' in display.score));
  const message = { v: CAST_PROTOCOL, type: 'state', seq: 1, snapshot: { venue: 'Šipky', boardVisible: false, autodartsEnabled: false, game: display } };
  assert.ok(readCastMessage(JSON.parse(JSON.stringify(message))));
  for (const bad of [null, 'numbers', [1, 2, 3], [1, 1, 3, 4, 5, 6, 25], [0, 2, 3, 4, 5, 6, 25], [1, 2, 3, 4, 5, 6, 20]]) {
    assert.equal(readCastMessage({ ...message, snapshot: { ...message.snapshot, game: { ...display, score: { ...display.score, targets: bad } } } }), undefined);
  }
  const legacy = cricketDisplay(deriveCricket(create()));
  const legacyMessage = { ...message, snapshot: { ...message.snapshot, game: { ...legacy, settings: { legsToWin: 1 }, score: { ...legacy.score, targets: undefined, scoring: undefined } } } };
  assert.ok(readCastMessage(legacyMessage));
  const low = cricketDisplay(deriveCricket(create({ variant: 'low', scoring: 'noScore' })));
  assert.deepEqual(low.score.targets, [6, 5, 4, 3, 2, 1, 25]); assert.equal(low.score.scoring, 'noScore');
});

test('Boti: Low a Random míří na herní čísla, No Score nezdržuje bodováním a Cut Throat útočí na nižší skóre', () => {
  for (const variant of ['low', 'random'] as const) {
    const state = deriveCricket(create({ variant })); assert.equal(cricketBotTarget(state).number, state.targets[0]);
  }
  const noScore = deriveCricket(create({ scoring: 'noScore' })); noScore.marks[0][0] = 3; noScore.points[1] = 100;
  assert.equal(cricketBotTarget(noScore).number, 19);
  const cut = deriveCricket(create({ scoring: 'cutThroat' }, 3)); cut.marks[0][0] = 3; cut.marks[0][1] = 3;
  cut.marks[1][0] = 3; cut.points = [60, 0, 90];
  assert.equal(cricketBotTarget(cut).number, 19);
});

test('Hidden bot: stejný cíl při odlišných tajných číslech, prohledává neznámá čísla a dokončí všech 12 kombinací', () => {
  const state = deriveCricket(create({ variant: 'hidden' })); state.marks[0][6] = 3;
  const other = { ...state, targets: [1, 2, 3, 4, 5, 6, 25] };
  assert.deepEqual(cricketBotTarget(state, () => .4), cricketBotTarget(other, () => .4));
  state.searched = [1, 2, 3]; assert.equal(cricketBotTarget(state, () => 0).number, 4);
  for (const variant of CRICKET_VARIANTS) for (const scoring of CRICKET_SCORING) {
    let game = createCricket({ legsToWin: 1, variant, scoring }, [BOT_PLAYERS[2]], () => .12345);
    for (let visit = 0; visit < 30 && deriveCricket(game).winner === undefined; visit++) {
      for (let dart = 0; dart < 3 && !deriveCricket(game).visitResult.closed; dart++) game = addCricketDart(game, cricketBotTarget(deriveCricket(game), () => 0));
      game = commitCricketVisit(game);
    }
    assert.equal(deriveCricket(game).winner, 0, `${variant}/${scoring}`);
  }
});

test('Sestava: starší/poškozené hodnoty mají klasický Cricket s body; všech 12 kombinací se obnoví', () => {
  for (const value of [null, '{', 'null', '[]', '1', JSON.stringify({ variant: 'other', scoring: 'other' })]) {
    const setup = parseCricketSetup(value); assert.equal(setup.variant, 'classic'); assert.equal(setup.scoring, 'standard');
  }
  for (const variant of CRICKET_VARIANTS) for (const scoring of CRICKET_SCORING) {
    const setup = parseCricketSetup(JSON.stringify({ variant, scoring, legsToWin: 3, playerIds: ['a'], randomOrder: false }));
    assert.equal(setup.variant, variant); assert.equal(setup.scoring, scoring); assert.equal(setup.legsToWin, 3); assert.deepEqual(setup.playerIds, ['a']);
  }
  assert.throws(() => create({ variant: 'other' as never })); assert.throws(() => create({ scoring: 'other' as never }));
});

test('Hidden + trestné body přes Autodarts 2.1: opravy, odhalení, příjemci a jediné potvrzení po vytažení', () => {
  const input = new BoardGameInput<CricketGame>({ commit: commitCricketVisit, setVisit: setCricketVisit, status: deriveCricket });
  let game = create({ variant: 'hidden', scoring: 'cutThroat' }, 3);
  const target = deriveCricket(game).targets[0];
  const frame = (darts: Dart[], event = 'throwDetected') => ({ type: 'state', data: { connected: true, running: true, event, throws: darts.map(d => ({ segmentNumber: d.number, multiplier: d.multiplier, segmentName: d.name })) } });
  game = input.handle(frame([S(target), T(target)]), game).game!;
  assert.deepEqual(deriveCricket(game).points, [0, target, target]);
  game = input.handle(frame([S(target), S(target)], 'dartCorrected'), game).game!;
  assert.deepEqual(deriveCricket(game).points, [0, 0, 0]);
  assert.equal(deriveCricket(game).revealed[0], true);
  game = input.handle(frame([S(target), T(target)]), game).game!;
  game = input.handle(frame([S(target)], 'takeoutStarted'), game).game!;
  assert.equal(game.visits.length, 0);
  game = input.handle(frame([], 'takeoutFinished'), game).game!;
  assert.equal(game.visits.length, 1); assert.equal(deriveCricket(game).current, 1);
  assert.deepEqual(deriveCricket(game).points, [0, target, target]);
  assert.equal(input.handle(frame([], 'takeoutFinished'), game).committed, false);
});
