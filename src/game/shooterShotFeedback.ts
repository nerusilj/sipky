export const SHOOTER_SHOT_FEEDBACK_MS = 650;
// Jednorázová prezentační událost, bez vlivu na body, los nebo čas šipky.
export interface ShooterShotFeedback { id: number; hit: boolean; at: number }
