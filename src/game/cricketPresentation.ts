import { cricketTotals, resolveCricketSettings } from './cricket.ts';
import type { CricketScoring, CricketSettings, CricketState, CricketVariant } from './cricket.ts';

export const CRICKET_SCORING_LABELS: Record<CricketScoring, string> = { standard: 'Body sobě', cutThroat: 'Body soupeřům', noScore: 'Bez bodů' };
export const CRICKET_VARIANT_LABELS: Record<CricketVariant, string> = { classic: 'Klasický', low: 'Low', random: 'Random', hidden: 'Hidden' };
export function cricketRulesLabel(settings: CricketSettings): string {
  const { scoring, variant } = resolveCricketSettings(settings);
  return `${CRICKET_VARIANT_LABELS[variant]} · ${CRICKET_SCORING_LABELS[scoring]}`;
}
export function cricketRulesDescription(settings: CricketSettings): string {
  const { scoring, variant } = resolveCricketSettings(settings);
  const targets = variant === 'classic' ? 'Hrají se čísla 15–20 a BULL.' : variant === 'low' ? 'Hrají se čísla 1–6 a BULL.'
    : variant === 'random' ? 'Každý leg se losuje šest různých čísel z 1–20 a BULL, společných všem hráčům.'
    : 'Každý leg se losuje šest skrytých čísel z 1–20. Zásah číslo odhalí všem a rovnou se započítá. BULL je viditelný. Za odhalení není bonus.';
  const points = scoring === 'standard' ? 'Další zásahy přidávají body vám, pokud číslo nemá některý soupeř zavřené. Vyhrává zavření všech čísel a alespoň tolik bodů jako každý soupeř.'
    : scoring === 'cutThroat' ? 'Další zásahy přidávají trestné body každému soupeři, který číslo ještě nemá zavřené. Vyhrává zavření všech čísel a nejnižší skóre; shoda stačí.'
    : 'Další zásahy už nic nepřidávají. Vyhrává první hráč, který zavře všechna čísla.';
  return `${targets} ${points}`;
}

export function cricketScore(state: CricketState) {
  return {
    active: state.winner === undefined ? state.current : undefined,
    scoring: state.settings.scoring,
    // Do prezentačního stavu a na TV smí jen skutečně odhalená čísla.
    targets: state.targets.map((target, i) => state.revealed[i] ? target : null),
    players: state.players.map((player, i) => {
      const { darts, mpr } = cricketTotals(state, i, state.leg);
      return { player, marks: state.marks[i], points: state.points[i], legsWon: state.legsWon[i], darts, mpr };
    }),
  };
}
