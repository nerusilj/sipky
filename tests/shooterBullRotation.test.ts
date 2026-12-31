import test from 'node:test';
import assert from 'node:assert/strict';
import { addShooterDart, commitShooterVisit, createShooter, DEFAULT_SHOOTER_SETTINGS, deriveShooter, setShooterVisit, shooterBotTarget, shooterTargets, undoShooter, validShooterSettings } from '../src/game/shooter.ts';
import { SHOOTER_WHEEL_TARGETS, shooterBoardAngle, shooterWheelAngle } from '../src/game/shooterDraw.ts';
import { parseShooterSetup } from '../src/game/shooterSetup.ts';
import { makeDart } from '../src/game/x01.ts';
import { readCastMessage, shooterDisplay } from '../src/cast/protocol.ts';

const players = [{ id: 'check', name: 'Kontrola', color: '#fff' }];
const settings = { ...DEFAULT_SHOOTER_SETTINGS, variant: 'dart', rotateBoard: true } as const;
const bullSeed = Array.from({ length: 1000 }, (_, i) => i).find(seed => shooterTargets(seed, 0, true)[0] === 25)!;
const normalized = (angle: number) => (angle % 360 + 360) % 360;
const message = (game: unknown) => ({ v: 1, seq: 1, type: 'state', snapshot: { venue: 'Test', autodartsEnabled: true, boardVisible: true, game } });

test('Nový cíl po šipce: všech 21 cílů má stejnou váhu a žádný se hned neopakuje', () => {
  const counts = new Map<number, number>();
  for (let i = 0; i < 100000; i++) {
    const seed = Math.imul(i + 1, 0x9e3779b9) >>> 0;
    const target = shooterTargets(seed, 0, true)[0];
    counts.set(target, (counts.get(target) ?? 0) + 1);
  }
  assert.equal(counts.size, 21);
  for (const [target, count] of counts) {
    assert.ok(target >= 1 && target <= 20 || target === 25);
    assert.ok(count > 4400 && count < 5100, `${target}: ${count}`);
  }
  for (const seed of [0, 1, 523, 0xffffffff]) {
    const targets = Array.from({ length: 100 }, (_, i) => shooterTargets(seed, i, true)).flat();
    assert.equal(new Set(targets).size, 21);
    assert.ok(targets.every((n, i) => n !== targets[i - 1]));
  }
});

test('BULL po šipce: oba středy za 1 bod, bot cílí střed, oprava / replay / Zpět nepřelosují', () => {
  const original = createShooter({ ...settings, multipliers: false }, players, bullSeed);
  assert.equal(deriveShooter(original).target, 25);
  assert.deepEqual(shooterBotTarget(deriveShooter(original)), makeDart(25, 1));
  for (const multiplier of [1, 2]) {
    const hit = addShooterDart(original, makeDart(25, multiplier));
    assert.deepEqual(deriveShooter(hit).points, [1]);
    assert.notEqual(deriveShooter(hit).target, 25);
    const corrected = setShooterVisit(hit, [makeDart(0, 0)]);
    assert.deepEqual(deriveShooter(corrected).points, [0]);
    assert.deepEqual(deriveShooter(JSON.parse(JSON.stringify(corrected))).targets, deriveShooter(original).targets);
    assert.equal(deriveShooter(undoShooter(hit)).target, 25);
    assert.deepEqual(deriveShooter(undoShooter(commitShooterVisit(hit))).targets, deriveShooter(original).targets);
  }
});

test('Nová příprava přidá BULL, starý záznam drží původní cíle a přepínač se ukládá', () => {
  const old = { finish: 'rounds', rounds: 10, seconds: 0 } as const;
  const setup = parseShooterSetup(JSON.stringify({ settings: old }));
  assert.equal(setup.settings.targetVersion, 2);
  assert.equal(setup.settings.rotateBoard, false);
  assert.equal(deriveShooter(createShooter(setup.settings, players, bullSeed)).target, 25);
  assert.deepEqual(deriveShooter(createShooter(old, players, bullSeed)).targets, shooterTargets(bullSeed, 0));
  assert.ok(shooterTargets(bullSeed, 0).every(n => n !== 25));
  assert.equal(parseShooterSetup(JSON.stringify({ settings })).settings.rotateBoard, true);
  for (const bad of [{ rotateBoard: 'yes' }, { targetVersion: 3 }]) assert.equal(validShooterSettings({ ...settings, ...bad }), false);
});

test('TV přijme BULL po šipce i otáčení, odmítne rozporná pravidla a starý režim s BULLem', () => {
  const display = shooterDisplay(deriveShooter(createShooter(settings, players, bullSeed)), { phase: 'off', remainingMs: 0 });
  assert.ok(readCastMessage(message(display)));
  for (const patch of [{ rotateBoard: false }, { targetVersion: undefined }]) {
    assert.equal(readCastMessage(message({ ...display, score: { ...display.score, settings: { ...settings, ...patch } } })), undefined);
  }
  const { targetVersion, ...old } = settings;
  assert.equal(readCastMessage(message({ ...display, settings: old, score: { ...display.score, settings: old } })), undefined);
});

test('Otáčení proti meči: různé polohy, plynulé navázání a zpomalení, shodný konec pro TV', () => {
  const directions = new Set<number>(), destinations = new Set<number>();
  for (let key = 0; key < 100; key++) {
    const end = shooterBoardAngle(key, 1);
    directions.add(Math.sign(end)); destinations.add(normalized(end));
    for (const start of [-9876, 0, 217.5, 1440]) {
      assert.equal(shooterBoardAngle(key, 0, start), start);
      assert.equal(shooterBoardAngle(key, -1, start), start);
      const finish = shooterBoardAngle(key, 1, start);
      assert.ok(Math.abs(normalized(finish) - normalized(end)) < 1e-8);
      const mid = shooterBoardAngle(key, .5, start), late = shooterBoardAngle(key, .9, start);
      assert.ok(Math.abs(mid - start) < Math.abs(late - start));
      assert.ok(Math.abs(finish - late) < Math.abs(late - mid));
      assert.equal(shooterBoardAngle(key, 2, start), finish);
      assert.ok(Math.abs(finish - start) >= 720 && Math.abs(finish - start) < 1440);
    }
  }
  assert.deepEqual([...directions], [-1]);
  assert.ok(destinations.size > 70);
});

test('Protisměrný terč: meč obíhá stále po směru a končí na správné otočené výseči', () => {
  for (const key of [0, 1, 13, 523, 100299]) for (const boardStart of [-9876, 0, 217.5, 1440]) {
    const boardEnd = shooterBoardAngle(key, 1, boardStart);
    assert.ok(boardEnd < boardStart);
    for (const selected of SHOOTER_WHEEL_TARGETS) for (const sweepStart of [-4320, -117.5, 0]) {
      let previousHeading = -sweepStart, previousBoard = boardStart;
      for (const progress of [0, .1, .25, .5, .75, .9, 1]) {
        const board = shooterBoardAngle(key, progress, boardStart);
        const sweep = shooterWheelAngle(SHOOTER_WHEEL_TARGETS, selected, progress, true, sweepStart, boardEnd);
        const heading = -sweep;
        assert.ok(board <= previousBoard);
        assert.ok(heading >= previousHeading);
        previousHeading = heading; previousBoard = board;
        if (progress === 0) assert.equal(heading, -sweepStart);
        if (progress === 1) {
          const targetHeading = normalized(boardEnd + SHOOTER_WHEEL_TARGETS.indexOf(selected) * 18);
          assert.ok(Math.abs(normalized(heading) - targetHeading) < 1e-8);
        }
      }
    }
  }
});
