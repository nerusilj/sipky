import { DEFAULT_SHOOTER_SETTINGS, shooterVariant, validShooterSettings } from './shooter.ts';
import type { ShooterSettings } from './shooter.ts';

export interface ShooterSetup { playerIds: string[]; randomOrder: boolean; settings: ShooterSettings }
export function parseShooterSetup(json: string | null, fallbackIds: string[] = []): ShooterSetup {
  const fallback = { playerIds: fallbackIds, randomOrder: true, settings: { ...DEFAULT_SHOOTER_SETTINGS } };
  try {
    const value = JSON.parse(json ?? 'null');
    if (!value || typeof value !== 'object') return fallback;
    return {
      playerIds: Array.isArray(value.playerIds) ? [...new Set<string>(value.playerIds.filter((id: unknown): id is string => typeof id === 'string'))].slice(0, 8) : fallbackIds,
      randomOrder: typeof value.randomOrder === 'boolean' ? value.randomOrder : true,
      settings: validShooterSettings(value.settings) ? { ...value.settings, variant: shooterVariant(value.settings), roulette: value.settings.roulette ?? true, randomTimeVersion: 2 } : fallback.settings,
    };
  } catch { return fallback; }
}
