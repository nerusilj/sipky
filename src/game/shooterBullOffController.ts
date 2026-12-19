import { BoardGameInput } from './boardInput.ts';
import { BotRunner } from './botRunner.ts';
import { botThrow } from './bots.ts';
import { bullThrowNeedsDistance, bullThrowRequiresTakeout } from './bullOffRanking.ts';
import { addDart, bullThrowCorrection, commitVisit, confirmBullOffReview, correctBullRoundThrow, deriveState, makeDart } from './x01.ts';
import type { BullOffReview, BullThrowChoice, X01Game } from './x01.ts';
import { LAST_DART_VISIBLE_MS, VisitCompletion } from './visitCompletion.ts';
import { caller } from '../caller/caller.ts';

// Samostatný vstup pro rozhoz Shooteru používá stejný engine, terč, tempo a UI jako X01.
export class ShooterBullOffController {
  readonly board = new BoardGameInput();
  private readonly completion = new VisitCompletion();
  private timer?: ReturnType<typeof setTimeout>;
  private paused = false;
  resultOpen = false;
  private revision = 0;
  private readonly getGame: () => X01Game | undefined;
  private readonly save: (game: X01Game) => void;
  private readonly blocked: () => boolean;
  private readonly bot: BotRunner;
  constructor(get: () => X01Game | undefined, save: (game: X01Game) => void, blocked: () => boolean) {
    this.getGame = get; this.save = save; this.blocked = blocked;
    this.bot = new BotRunner(() => {
      const state = this.state;
      if (!state?.bullOff || !state.players[state.current].bot || this.busy || this.paused || this.blocked()) return;
      return { id: `${this.revision}:${state.bullOff.round}:${state.current}:${state.bullOff.throws.length}`, darts: state.visit.length, closed: state.visitResult.closed };
    }, () => {
      const game = this.getGame(), state = this.state;
      if (game && state) this.publish(addDart(game, botThrow(makeDart(25, 2), state.players[state.current].bot!)));
    }, () => { const game = this.getGame(); if (game) this.complete(game); });
  }
  get state() { const game = this.getGame(); return game ? deriveState(game) : undefined; }
  get busy() { return this.completion.active; }
  get botPaused() { return this.bot.paused; }
  private publish(game: X01Game) { this.save(game); this.bot.sync(); }
  begin() { this.stop(); this.paused = false; this.board.begin(); this.announce(); this.bot.sync(); }
  stop() { this.revision++; clearTimeout(this.timer); this.timer = undefined; this.completion.cancel(); this.bot.reset(); this.resultOpen = false; caller.cancelPlayer(); }
  pause() { this.revision++; this.paused = true; clearTimeout(this.timer); this.timer = undefined; this.completion.cancel(); this.bot.pause(); caller.cancelPlayer(); }
  resume() {
    if (!this.paused || this.blocked()) return;
    this.paused = false; this.bot.resume();
    if (this.state?.visit.length && this.board.phase === 'ready') { const game = this.getGame(); if (game) this.complete(game); }
    else this.schedule();
  }
  reset(enabled: boolean) { this.pause(); this.board.resetPhysicalInput(!!this.getGame()?.current.length, enabled); }
  next() {
    if (this.bot.paused && this.state?.players[this.state.current].bot) { this.paused = false; this.bot.resume(); return; }
    const game = this.getGame(), dart = this.state?.visit[0];
    if (!game || !dart || this.busy || this.blocked() || this.board.hasPhysicalBullThrow && bullThrowRequiresTakeout(dart)) return;
    this.complete(game);
  }
  miss() {
    const game = this.getGame(), state = this.state;
    if (!game || !state?.bullOff || state.visit.length || state.players[state.current].bot || this.busy || this.blocked() || this.board.phase !== 'ready') return;
    this.complete(addDart(game, makeDart(0, 0)));
  }
  correct(player: number, round: number, choice: BullThrowChoice): boolean {
    const game = this.getGame(), state = this.state;
    if (!game || state?.bullOff?.round !== round || this.busy || this.blocked()) return false;
    if (state.current === player && state.visit.length && !state.players[player].bot) {
      const dart = bullThrowCorrection(choice); this.board.overrideDart(0, dart);
      this.publish({ ...game, current: [dart] }); this.schedule(); return true;
    }
    const next = correctBullRoundThrow(game, player, choice);
    if (next === game) return false;
    this.publish(next); return true;
  }
  review(review?: BullOffReview) {
    const game = this.getGame(); if (!game || !this.resultOpen) return;
    const next = review ? confirmBullOffReview(game, review) : game;
    if (review && next === game) return;
    this.resultOpen = false; this.publish(next);
  }
  feed(payload: unknown, enabled: boolean) {
    const game = this.getGame(), state = this.state;
    if (!game || !enabled || !state?.bullOff || state.players[state.current].bot || this.paused || this.busy || this.blocked()) { this.board.handle(payload); return; }
    const update = this.board.handle(payload, game);
    if (update.committed) { this.complete(game); return; }
    this.publish(update.game ?? game); this.schedule();
  }
  private canAdvance() {
    const state = this.state, dart = state?.visit[0];
    return !!dart && !this.paused && !this.blocked() && this.board.hasPhysicalBullThrow && !bullThrowRequiresTakeout(dart) && !bullThrowNeedsDistance(dart);
  }
  private schedule() {
    if (this.timer !== undefined || this.busy || !this.canAdvance()) return;
    this.timer = setTimeout(() => { this.timer = undefined; const game = this.getGame(); if (game && this.canAdvance()) this.complete(game); }, LAST_DART_VISIBLE_MS);
  }
  private complete(game: X01Game) {
    if (this.busy || this.blocked()) return;
    clearTimeout(this.timer); this.timer = undefined;
    const next = commitVisit(game); if (next === game) return;
    this.completion.run(async () => {}, () => {
      this.bot.reset(); const state = deriveState(next);
      if (state.bullOff) this.board.beginBullOffTurn(); else this.board.begin();
      this.resultOpen = !!state.lastBullOffResult;
      this.publish(next); this.announce();
    }, () => this.publish(game));
  }
  private announce() {
    caller.cancelPlayer(); const state = this.state, revision = this.revision;
    if (!state?.bullOff || this.busy || state.visit.length) return;
    const player = state.current, round = state.bullOff.round, throws = state.bullOff.throws.length;
    this.bot.waitFor(caller.enqueuePlayer(state.players[player].bot ? undefined : state.players[player].name, () => {
      const current = this.state;
      return revision === this.revision && !this.paused && !this.busy && current?.current === player && current.bullOff?.round === round && current.bullOff.throws.length === throws && !current.visit.length;
    }));
  }
}
