import { DEFAULT_KILLER_SETTINGS, KILLER_VARIANTS, killerTotals } from './killer.ts';
import type { KillerSettings, KillerState, KillerVariant } from './killer.ts';
import { parseLastSetup } from './lastSetup.ts';

export const KILLER_VARIANT_LABELS: Record<KillerVariant, string> = { easy: 'Snadný', classic: 'Klasický', double: 'Double' };
export const killerLivesText = (n: number) => `${n} ${n === 1 ? 'život' : n >= 2 && n <= 4 ? 'životy' : 'životů'}`;
export function killerRulesDescription(settings: KillerSettings): string {
  const activation = settings.variant === 'easy' ? 'Killerem se stanete zásahem libovolné části svého čísla.' : 'Killerem se stanete jedním zásahem doublu svého čísla.';
  const attack = settings.variant === 'double' ? 'Potom soupeřům ubíráte životy zásahem jejich doublu.' : 'Potom soupeřům ubíráte životy zásahem libovolné části jejich čísla.';
  const restore = settings.restoreLives
    ? `Po aktivaci ${settings.variant === 'easy' ? 'libovolný zásah vlastního čísla' : 'vlastní double'} vrátí jeden život, nejvýše do počátečního počtu ${settings.lives}. Vyřazený hráč se nevrací.`
    : 'Vlastní číslo po aktivaci nemá účinek.';
  return `${activation} ${attack} Každý platný zásah ubere jeden život; násobky ho nezvyšují. Vyhrává poslední hráč se životy. ${restore} Zranitelní jsou i neaktivovaní hráči; získaná aktivace platí do konce legu.`;
}
export function parseKillerSetup(json: string | null) {
  const base = parseLastSetup(json);
  let value: Partial<KillerSettings> | null = null;
  try { value = JSON.parse(json ?? 'null'); } catch { /* Poškozená sestava má výchozí pravidla. */ }
  return {
    playerIds: base.playerIds.slice(0, 8), randomOrder: base.randomOrder,
    variant: value && KILLER_VARIANTS.includes(value.variant!) ? value.variant! : DEFAULT_KILLER_SETTINGS.variant,
    lives: value && [3, 5, 7].includes(value.lives!) ? value.lives! : DEFAULT_KILLER_SETTINGS.lives,
    assignment: value?.assignment === 'throw' ? 'throw' as const : 'random' as const,
    restoreLives: value?.restoreLives === true,
    legsToWin: base.legsToWin,
  };
}
export function killerScore(state: KillerState) {
  return {
    active: state.winner === undefined ? state.current : undefined,
    phase: state.phase, settings: state.settings, winner: state.winner,
    players: state.players.map((player, i) => ({
      player, number: state.numbers[i], lives: state.lives[i], killer: state.killers[i], legsWon: state.legsWon[i],
      ...killerTotals(state, i),
    })),
  };
}
export type KillerScore = ReturnType<typeof killerScore>;
export function killerHint(score: KillerScore): string {
  if (score.winner !== undefined) return `${score.players[score.winner].player.name} vyhrává zápas.`;
  const player = score.players[score.active ?? 0];
  if (score.phase === 'selecting') return `${player.player.name}: hoďte jednu šipku a vyberte si volné číslo 1–20. Potom ji vytáhněte. Střed a obsazená čísla se opakují.`;
  if (!player.killer) return score.settings.variant === 'easy'
    ? `Trefte libovolnou část svého čísla ${player.number} a staňte se Killerem.`
    : `Trefte double ${player.number} (úzký vnější prstenec) a staňte se Killerem.`;
  return score.settings.variant === 'double' ? 'Trefte double soupeře a uberte mu život.' : 'Trefte číslo soupeře a uberte mu život.';
}
