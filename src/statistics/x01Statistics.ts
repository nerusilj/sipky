import { dartLabel, deriveState, evaluateVisit } from '../game/x01.ts';
import type { X01Game, X01Settings } from '../game/x01.ts';
import type { ArchivedVisit, ArchiveSummary, ArchiveStatisticsMatch } from './archiveModel.ts';
import {excludedFromStatistics} from './archiveReview.ts';

export interface X01Filters {
  playerId: string; startScore?: number; doubleOut?: boolean; opponentId?: string;
  maxRounds?: number; minFinishers?: number; kind?: 'all' | 'competitive' | 'solo'; bots?: 'include' | 'exclude' | 'only';
  from?: string; until?: string; lastLegs?: number;
  includeExcluded?:boolean;
}
export interface LegStatistics {
  match: ArchiveStatisticsMatch; leg: number; player: number; won: boolean; byBullOff: boolean;
  visits: ArchivedVisit[]; darts: number; recordedDarts: number; points: number; average: number | null;
  closingVisit?: ArchivedVisit; first9Darts: number; first9Points: number;
}
export function localDayKey(at: string): string {
  const date = new Date(at);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function settingsLabel(match: ArchiveSummary): string {
  if (match.replay.mode !== 'x01') return '';
  const s = match.replay.game.settings;
  return `${s.startScore} · ${s.doubleOut ? 'Double Out' : 'Single Out'} · ${s.legsToWin ? `${s.legsToWin} ${s.legsToWin === 1 ? 'vítězný leg' : s.legsToWin < 5 ? 'vítězné legy' : 'vítězných legů'}` : 'Nekonečné legy'}${s.maxRounds ? ` · limit ${s.maxRounds} kol` : ''}${(s.minFinishers ?? 1) > 1 ? ` · dohrává ${s.minFinishers}` : ''}`;
}
export function filterX01Matches<T extends ArchiveSummary>(matches: readonly T[], f: X01Filters): T[] {
  return matches.filter(m => {
    if (m.replay.mode !== 'x01') return false;
    if(!f.includeExcluded&&excludedFromStatistics(m))return false;
    const { players, settings: s } = m.replay.game;
    const solo = players.length === 1, hasBot = players.some(p => p.bot);
    return players.some(p => p.id === f.playerId)
      && (f.startScore === undefined || s.startScore === f.startScore)
      && (f.doubleOut === undefined || s.doubleOut === f.doubleOut)
      && (f.maxRounds === undefined || (s.maxRounds ?? 0) === f.maxRounds)
      && (f.minFinishers === undefined || (s.minFinishers ?? 1) === f.minFinishers)
      && (!f.opponentId || players.some(p => p.id === f.opponentId && p.id !== f.playerId))
      && (f.kind !== 'solo' || solo) && (f.kind !== 'competitive' || !solo)
      && (f.bots !== 'exclude' || !hasBot) && (f.bots !== 'only' || hasBot)
      && (!f.from || m.startedAt >= f.from) && (!f.until || m.startedAt < f.until);
  }).sort((a, b) => b.startedAt.localeCompare(a.startedAt) || b.id.localeCompare(a.id));
}
const ratio = (a: number, b: number, scale = 1): number | null => b ? a / b * scale : null;
/** Historie potřebuje výběr zápasů, nikoli histogramy a všechny výpočty výkonu. */
export function x01HistoryMatches<T extends ArchiveSummary>(all: readonly T[], filters: X01Filters): T[] {
  const matches = filterX01Matches(all, { ...filters, includeExcluded: true });
  if (!filters.lastLegs) return matches;
  let remaining = filters.lastLegs;
  return matches.filter(m => {
    const count = m.projection.legs.length;
    if (!count || remaining <= 0) return false;
    remaining -= count;
    return true;
  });
}
const sum = <T>(list: readonly T[], get: (v: T) => number) => list.reduce((n, v) => n + get(v), 0);
function legRows(matches: ArchiveStatisticsMatch[], id: string): LegStatistics[] {
  return matches.flatMap(match => {
    const player = match.replay.game.players.findIndex(p => p.id === id);
    return [...match.projection.legs].sort((a, b) => b.leg - a.leg).map(leg => {
      const visits = match.projection.visits.filter(v => v.committed && v.phase === 'play' && v.leg === leg.leg && v.player === player);
      const darts = sum(visits, v => v.countedDarts), points = sum(visits, v => v.points), opening = visits.slice(0, 3);
      return { match, leg: leg.leg, player, won: leg.winner === player, byBullOff: leg.byBullOff, visits, darts, points,
        recordedDarts: sum(visits, v => v.darts.length), average: ratio(points, darts, 3), closingVisit: visits.find(v => v.checkout),
        first9Darts: sum(opening, v => v.countedDarts), first9Points: sum(opening, v => v.points) };
    });
  });
}
function opportunities(visit: ArchivedVisit, settings: X01Settings): number {
  if (!settings.doubleOut) return 0;
  let left = visit.remainingBefore ?? settings.startScore, count = 0;
  for (const dart of visit.darts) {
    if (left === 50 || left >= 2 && left <= 40 && left % 2 === 0) count++;
    const result = evaluateVisit(left, [dart], true);
    if (result.bust || result.checkout) break;
    left = result.remaining;
  }
  return count;
}
export function x01Statistics(all: readonly ArchiveStatisticsMatch[], filters: X01Filters, windowOffset = 0) {
  let matches = filterX01Matches(all, filters);
  const allLegs = legRows(matches, filters.playerId);
  const legs = filters.lastLegs ? allLegs.slice(windowOffset, windowOffset + filters.lastLegs) : allLegs;
  if (filters.lastLegs) { const ids = new Set(legs.map(l => l.match.id)); matches = matches.filter(m => ids.has(m.id)); }
  const visits = legs.flatMap(l => l.visits), ownClosed = legs.filter(l => l.closingVisit), closing = ownClosed.map(l => l.closingVisit!);
  const countedDarts = sum(legs, l => l.darts), points = sum(legs, l => l.points);
  const completed = matches.filter(m => m.status === 'completed' && m.replay.game.players.length > 1);
  const matchWins = completed.filter(m => m.projection.winners.includes(m.replay.game.players.findIndex(p => p.id === filters.playerId))).length;
  const checkouts = closing.length, checkoutOpportunities = sum(legs, l => sum(l.visits, v => opportunities(v, (l.match.replay.game.settings as X01Settings))));
  const closingLengths = ownClosed.map(l => l.darts).sort((a, b) => a - b);
  const ownAverages = legs.filter(l => l.average !== null);
  const best = (rows: LegStatistics[], value: (l: LegStatistics) => number, descending = false) => [...rows].sort((a, b) => (value(a) - value(b)) * (descending ? -1 : 1));
  const highScores = [60, 100, 140, 170, 180].map(threshold => {
    const count = visits.filter(v => threshold === 180 ? v.points === 180 : v.points >= threshold).length;
    return { threshold, count, perLeg: ratio(count, legs.length), per100Visits: ratio(count, visits.length, 100) };
  });
  const bands = [[0, 59], [60, 99], [100, 139], [140, 169], [170, 179], [180, 180]].map(([min, max]) => ({
    label: min === max ? `${min}` : `${min}–${max}`, count: visits.filter(v => v.points >= min && v.points <= max).length,
  }));
  const segments = new Map<string, number>();
  for (const v of visits) for (const d of v.darts) {
    const key = d.bouncer || d.score === 0 ? 'MIMO' : d.number === 25 ? d.multiplier === 2 ? 'BULL' : '25' : `${d.multiplier === 3 ? 'T' : d.multiplier === 2 ? 'D' : 'S'}${d.number}`;
    segments.set(key, (segments.get(key) ?? 0) + 1);
  }
  const trends = new Map<string, { day: string; points: number; darts: number; legs: number; wins: number; first9Points: number; first9Darts: number; checkouts: number; opportunities: number }>();
  for (const l of legs) {
    const day = localDayKey(l.match.startedAt), row = trends.get(day) ?? { day, points: 0, darts: 0, legs: 0, wins: 0, first9Points: 0, first9Darts: 0, checkouts: 0, opportunities: 0 };
    row.points += l.points; row.darts += l.darts; row.legs++; row.wins += Number(l.won); row.first9Points += l.first9Points; row.first9Darts += l.first9Darts;
    row.checkouts += Number(!!l.closingVisit); row.opportunities += sum(l.visits, v => opportunities(v, l.match.replay.game.settings as X01Settings)); trends.set(day, row);
  }
  const opponents = new Map<string, { id: string; name: string; bot: boolean; matches: number; wins: number; losses: number; legs: number; legsWon: number; points: number; darts: number }>();
  const legsByMatch = new Map<string, LegStatistics[]>();
  for (const l of legs) { const list = legsByMatch.get(l.match.id) ?? []; list.push(l); legsByMatch.set(l.match.id, list); }
  for (const m of matches) {
    const ownIndex = m.replay.game.players.findIndex(p => p.id === filters.playerId), ownLegs = legsByMatch.get(m.id) ?? [];
    m.replay.game.players.forEach((p, index) => {
      if (p.id === filters.playerId) return;
      const row = opponents.get(p.id) ?? { id: p.id, name: p.name, bot: !!p.bot, matches: 0, wins: 0, losses: 0, legs: 0, legsWon: 0, points: 0, darts: 0 };
      if (m.status === 'completed') {
        row.matches++;
        // Více hráčů: prohra zápasu není automaticky výhra každého jednotlivého soupeře.
        row.wins += Number(m.projection.winners.includes(ownIndex)); row.losses += Number(m.projection.winners.includes(index));
      }
      row.legs += ownLegs.length; row.legsWon += ownLegs.filter(l => l.won).length; row.points += sum(ownLegs, l => l.points); row.darts += sum(ownLegs, l => l.darts);
      opponents.set(p.id, row);
    });
  }
  const activityVisits = matches.flatMap(m => m.projection.visits.filter(v => v.phase === 'play' && v.player === m.replay.game.players.findIndex(p => p.id === filters.playerId)));
  const rules = new Set(matches.map(m => { const s = m.replay.game.settings as X01Settings; return `${s.startScore}:${s.doubleOut}:${s.maxRounds ?? 0}:${s.minFinishers ?? 1}`; }));
  const singleOutPresent = matches.some(m => !(m.replay.game.settings as X01Settings).doubleOut);
  return {
    matches, legs, allLegs: allLegs.length, mixedRules: rules.size > 1, matchCount: completed.length, matchWins,
    matchLosses: completed.filter(m => !m.projection.winners.includes(m.replay.game.players.findIndex(p => p.id === filters.playerId))).length,
    winPercent: ratio(matchWins, completed.length, 100), soloGames: matches.filter(m => m.replay.game.players.length === 1).length,
    incompleteMatches: matches.filter(m => m.status !== 'completed').length,
    days: new Set(matches.map(m => localDayKey(m.startedAt))).size,
    recordedDarts: sum(activityVisits, v => v.darts.length), countedDarts, points, visits: visits.length,
    legsWon: legs.filter(l => l.won).length, legWinPercent: ratio(legs.filter(l => l.won).length, legs.length, 100),
    average: ratio(points, countedDarts, 3), ppd: ratio(points, countedDarts),
    first9: ratio(sum(legs, l => l.first9Points), sum(legs, l => l.first9Darts), 3),
    bestLeg: best(ownClosed, l => l.darts)[0], worstLeg: best(ownClosed, l => l.darts, true)[0],
    topLegs: best(ownClosed, l => l.darts).slice(0, 10),
    bestAverage: best(ownAverages, l => l.average!, true)[0], worstAverage: best(ownAverages, l => l.average!)[0],
    averageClosingDarts: ratio(sum(ownClosed, l => l.darts), ownClosed.length),
    medianClosingDarts: closingLengths.length ? (closingLengths[Math.floor((closingLengths.length - 1) / 2)] + closingLengths[Math.floor(closingLengths.length / 2)]) / 2 : null,
    highestVisit: visits.length ? visits.reduce((n, v) => Math.max(n, v.points), 0) : null,
    highestCheckout: closing.length ? closing.reduce((n, v) => Math.max(n, v.points), 0) : null,
    averageCheckout: ratio(sum(closing, v => v.points), checkouts), checkouts, checkouts100: closing.filter(v => v.points >= 100).length,
    checkoutDarts: [1, 2, 3].map(darts => ({ darts, count: closing.filter(v => v.darts.length === darts).length })),
    checkoutOpportunities, checkoutPercent: singleOutPresent ? null : ratio(checkouts, checkoutOpportunities, 100),
    busts: visits.filter(v => v.bust).length, bustPercent: ratio(visits.filter(v => v.bust).length, visits.length, 100),
    zeroVisits: visits.filter(v => v.points === 0).length,
    misses: sum(visits, v => v.darts.filter(d => d.score === 0 || d.bouncer).length),
    highScores, bands, segments: [...segments].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count),
    trends: [...trends.values()].sort((a, b) => a.day.localeCompare(b.day)).map(r => ({ ...r, average: ratio(r.points, r.darts, 3), first9: ratio(r.first9Points, r.first9Darts, 3), checkoutPercent: singleOutPresent ? null : ratio(r.checkouts, r.opportunities, 100) })),
    opponents: [...opponents.values()].map(r => ({ ...r, average: ratio(r.points, r.darts, 3) })).sort((a, b) => b.matches - a.matches),
  };
}
export type X01Statistics = ReturnType<typeof x01Statistics>;

/** Doplňková historie rozhozů jen při otevření detailu konkrétního zápasu. */
export function x01AdditionalHistory(game: X01Game): { leg: number; player: string; text: string }[] {
  if (!game.settings.maxRounds && game.visits.every(Array.isArray) && !deriveState(game).bullOff) return [];
  const rows: { leg: number; player: string; text: string }[] = [];
  const live = deriveState(game, (entry, before) => {
    if (Array.isArray(entry)) {
      if (before.bullOffRound) rows.push({ leg: before.leg, player: game.players[before.player].name,
        text: `Rozhoz, kolo ${before.bullOffRound}: ${entry.map(dartLabel).join(' · ') || 'MIMO'}` });
    } else if ('bullOff' in entry) rows.push({ leg: before.leg, player: '—', text: 'Zahájený rozhoz' });
    else if ('cancelBullOff' in entry) rows.push({ leg: before.leg, player: '—', text: 'Zrušený rozhoz' });
    else if ('decide' in entry) rows.push({ leg: before.leg, player: game.players[entry.decide].name, text: 'Ruční rozhodnutí rozhozu' });
    else if ('bullOffReview' in entry) rows.push({ leg: before.lastBullOffLeg ?? before.leg, player: '—',
      text: `Potvrzené pořadí rozhozu: ${entry.bullOffReview.places.map(p => game.players[p].name).join(' → ')}${entry.bullOffReview.corrections.length ? ` · opravy: ${entry.bullOffReview.corrections.map(c => `${game.players[c.player].name} ${c.choice}`).join(', ')}` : ''}` });
  });
  if (live.bullOff && live.visit.length) rows.push({ leg: live.leg, player: game.players[live.current].name, text: `Rozehraný rozhoz: ${live.visit.map(dartLabel).join(' · ')}` });
  return rows;
}
