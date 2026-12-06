import { CRICKET_SCORING, CRICKET_VARIANTS } from './cricket.ts';
import type { CricketScoring, CricketVariant } from './cricket.ts';
import { parseLastSetup } from './lastSetup.ts';

export function parseCricketSetup(json: string | null) {
  let value: { scoring?: CricketScoring; variant?: CricketVariant } | null = null;
  try { value = JSON.parse(json ?? 'null'); } catch { /* Starší nebo poškozené sestavy mají výchozí pravidla. */ }
  return {
    ...parseLastSetup(json),
    scoring: value && CRICKET_SCORING.includes(value.scoring!) ? value.scoring! : 'standard' as CricketScoring,
    variant: value && CRICKET_VARIANTS.includes(value.variant!) ? value.variant! : 'classic' as CricketVariant,
  };
}
