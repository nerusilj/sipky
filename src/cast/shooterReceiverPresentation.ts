import type { shooterDisplay } from './protocol.ts';
import { SHOOTER_SHOT_FEEDBACK_MS } from '../game/shooterShotFeedback.ts';
import type { ShooterShotFeedback } from '../game/shooterShotFeedback.ts';

type ShooterDisplay = ReturnType<typeof shooterDisplay>;

// Síťový snímek používá hodiny počítače. Krátké vizuální efekty na TV
// musí měřit svůj život od přijetí, nikoli odečítat hodiny dvou zařízení.
export class ShooterReceiverPresentation {
  private score?: ShooterDisplay['score'];
  private scoreJson?: string;
  private sourceFeedback?: { id: number; at: number };
  private feedback?: ShooterShotFeedback;

  reset() {
    this.score = undefined;
    this.scoreJson = undefined;
    this.sourceFeedback = undefined;
    this.feedback = undefined;
  }

  receive(game: ShooterDisplay, receivedAt: number): ShooterDisplay {
    const json = JSON.stringify(game.score);
    if (json !== this.scoreJson) { this.score = game.score; this.scoreJson = json; }
    const cue = game.clock.shotFeedback;
    if (cue && (cue.id !== this.sourceFeedback?.id || cue.at !== this.sourceFeedback?.at)) {
      this.sourceFeedback = { id: cue.id, at: cue.at };
      this.feedback = { ...cue, at: receivedAt };
    }
    if (this.feedback && (receivedAt - this.feedback.at >= SHOOTER_SHOT_FEEDBACK_MS
      || ['paused', 'manual', 'offline', 'blocked'].includes(game.clock.phase))) this.feedback = undefined;
    return { ...game, score: this.score!, clock: { ...game.clock, shotFeedback: this.feedback } };
  }
}
