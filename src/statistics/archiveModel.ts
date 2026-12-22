import { deriveState } from '../game/x01.ts';
import type { Dart, GamePlayer, X01Game } from '../game/x01.ts';
import { CRICKET_SCORING, CRICKET_VARIANTS, deriveCricket } from '../game/cricket.ts';
import type { CricketGame } from '../game/cricket.ts';
import { deriveShooter, validShooterSettings } from '../game/shooter.ts';
import type { ShooterGame } from '../game/shooter.ts';
import { deriveKiller, validKillerSettings } from '../game/killer.ts';
import { isStartScore } from '../game/startScores.ts';
import type { KillerGame } from '../game/killer.ts';
import {parseStatisticsReview} from './archiveReview.ts';
import type {StatisticsReview} from './archiveReview.ts';

export interface ArchiveGames { x01: X01Game; cricket: CricketGame; shooter: ShooterGame; killer: KillerGame }
export type ArchiveStates = { x01: ReturnType<typeof deriveState>; cricket: ReturnType<typeof deriveCricket>; shooter: ReturnType<typeof deriveShooter>; killer: ReturnType<typeof deriveKiller> };
export type ArchiveMode = keyof ArchiveGames;
export type ArchiveReplay = { [M in ArchiveMode]: { mode: M; game: ArchiveGames[M] } }[ArchiveMode];
export type MatchStatus = 'active' | 'completed' | 'aborted';
export interface ArchivedLeg { leg: number; winner: number; places: number[]; byBullOff: boolean }
export interface ArchivedVisit {
  index: number; leg: number; round: number; player: number; committed: boolean; phase: 'play' | 'selection' | 'bullOff';
  darts: Dart[]; countedDarts: number; points: number; bust: boolean; checkout: boolean;
  remainingBefore?: number; remaining?: number; targets?: number[]; timeLimits?: number[]; extra?: unknown;
}
export interface MatchProjection { winners: number[]; completed: boolean; legs: ArchivedLeg[]; visits: ArchivedVisit[]; extra?: unknown }
export interface ArchivedMatch {
  formatVersion: 1; calculationVersion: 1; id: string; sessionId: string; revision: number;
  appVersion: string; startedAt: string; updatedAt: string; endedAt: string | null; timezoneOffset: number;
  status: MatchStatus; replay: ArchiveReplay; projection: MatchProjection;
  statisticsReview?:StatisticsReview;
  inputMetadata?: Record<string, { id: string; firstAt: string; changedAt: string; origin: 'board' | 'manual' | 'bot' | 'unknown' }>;
}
// Katalog / agregace nemohou být omylem použité jako úplný replay pro detail či export.
export type ArchiveSummary = Omit<ArchivedMatch, 'replay'|'projection'|'inputMetadata'> & {
  replay: { [M in ArchiveMode]: { mode: M; game: Pick<ArchiveGames[M], 'players'|'settings'> } }[ArchiveMode];
  projection: Pick<MatchProjection, 'legs'|'winners'|'completed'>;
};
export type ArchiveStatisticsMatch = Omit<ArchiveSummary, 'projection'> & { projection: Pick<MatchProjection, 'legs'|'winners'|'completed'|'visits'> };
export function archiveSummary(m: ArchivedMatch): ArchiveSummary {
  const { replay, projection, inputMetadata: _metadata, ...envelope } = m;
  return { ...envelope, replay: {mode:replay.mode,game:{players:replay.game.players,settings:replay.game.settings}} as ArchiveSummary['replay'],
    projection: {legs:projection.legs,winners:projection.winners,completed:projection.completed} };
}
export function archiveStatisticsMatch(m: ArchivedMatch): ArchiveStatisticsMatch {
  const summary=archiveSummary(m);
  return {...summary,projection:{...summary.projection,visits:m.projection.visits}};
}
export function parseArchiveSummary(value: unknown): ArchiveSummary {
  const m = value as ArchiveSummary;
  if (!m || m.formatVersion!==1 || m.calculationVersion!==1 || typeof m.id!=='string' || !Number.isSafeInteger(m.revision)
    || !Number.isFinite(Date.parse(m.startedAt)) || !Object.hasOwn(modeLabels,m.replay?.mode??'') || !m.replay.game?.settings
    || !Array.isArray(m.replay.game.players) || !m.replay.game.players.length || !Array.isArray(m.projection?.legs)
    || !Array.isArray(m.projection.winners) || typeof m.projection.completed!=='boolean') throw Error('Neplatný katalog archivu.');
  // Stejná validace obálky, hráčů, pravidel a výsledků jako u plného záznamu.
  // Prázdné vstupy slouží pouze této validaci, do katalogu se nikdy nevracejí.
  const checked=parseArchivedMatch({...m,replay:{mode:m.replay.mode,game:{...m.replay.game,visits:[],current:[],seed:0,randomSeed:0}},projection:{...m.projection,visits:[]}});
  return checked.statisticsReview ? {...m,statisticsReview:checked.statisticsReview} : m;
}
export function parseArchiveStatisticsMatch(value:unknown):ArchiveStatisticsMatch {
  const m=value as ArchiveStatisticsMatch;
  parseArchiveSummary(m);
  parseArchivedMatch({...m,replay:{mode:m.replay.mode,game:{...m.replay.game,visits:[],current:[],seed:0,randomSeed:0}}});
  return m;
}
export const modeLabels: Record<ArchiveMode, string> = { x01: 'X01', cricket: 'Cricket', shooter: 'Shooter', killer: 'Killer' };
export function matchPlayers(match: ArchivedMatch): readonly GamePlayer[] { return match.replay.game.players; }
export function projectMatch(replay: ArchiveReplay, states: Partial<ArchiveStates> = {}): MatchProjection {
  switch (replay.mode) {
    case 'x01': {
      const state = states.x01 ?? deriveState(replay.game);
      const visits: ArchivedVisit[] = state.history.map((v, index) => ({ ...v, index, committed: true, phase: 'play', countedDarts: v.checkout ? v.darts.length : 3, points: v.scored }));
      if (state.visit.length) visits.push({ ...state.visitResult, index: visits.length, leg: state.leg, round: state.round, player: state.current,
        darts: state.visit, committed: false, phase: state.bullOff ? 'bullOff' : 'play', countedDarts: state.visit.length,
        points: state.visitResult.scored, remainingBefore: state.remaining[state.current] });
      return { winners: state.winner === undefined ? [] : [state.winner], completed: state.winner !== undefined, legs: state.legResults, visits };
    }
    case 'cricket': {
      const state = states.cricket ?? deriveCricket(replay.game);
      const visits: ArchivedVisit[] = state.history.map((v, index) => ({ ...v, index, committed: true, phase: 'play', countedDarts: v.checkout ? v.darts.length : 3, points: v.scored, bust: false, extra: v }));
      if (state.visit.length) visits.push({ index: visits.length, leg: state.leg, round: state.round, player: state.current, committed: false, phase: 'play',
        darts: state.visit, countedDarts: state.visit.length, points: state.visitResult.scored, bust: false, checkout: state.visitResult.checkout, targets: state.targets, extra: state.visitResult });
      return { winners: state.winner === undefined ? [] : [state.winner], completed: state.winner !== undefined,
        legs: state.history.filter(v => v.checkout).map(v => ({ leg: v.leg, winner: v.winner!, places: [v.winner!], byBullOff: false })), visits,
        extra: { targets: state.targets, revealed: state.revealed, points: state.points, marks: state.marks } };
    }
    case 'shooter': {
      const state = states.shooter ?? deriveShooter(replay.game);
      const visits: ArchivedVisit[] = state.history.map((v, index) => ({ ...v, index, leg: 1, committed: true, phase: 'play', countedDarts: v.darts.length, bust: false, checkout: false, extra: { hits: v.hits } }));
      if (!state.finished && !replay.game.tieBreak && state.visit.length) visits.push({ index: visits.length, leg: 1, round: state.round, player: state.current,
        committed: false, phase: 'play', darts: state.visit, countedDarts: state.visit.length, points: state.visitResult.points, bust: false,
        checkout: state.visitResult.checkout, targets: state.targets, timeLimits: state.timeLimits, extra: { hits: state.hits } });
      return { winners: state.winners, completed: state.finished, legs: [], visits,
        extra: { points: state.points, attempts: state.attempts, hitCounts: state.hitCounts, dartsThrown: state.dartsThrown, tieBreak: state.tieBreak } };
    }
    case 'killer': {
      const state = states.killer ?? deriveKiller(replay.game);
      const visits: ArchivedVisit[] = state.history.map((v, index) => ({ ...v, index, committed: true, phase: v.kind, countedDarts: v.darts.length, points: v.damage.reduce((a, b) => a + b, 0), bust: false, extra: v }));
      if (state.winner === undefined && state.visit.length) visits.push({ index: visits.length, leg: state.leg, round: state.round, player: state.current,
        committed: false, phase: state.visitResult.kind, darts: state.visit, countedDarts: state.visit.length,
        points: state.visitResult.damage.reduce((a, b) => a + b, 0), bust: false, checkout: state.visitResult.checkout, extra: state.visitResult });
      return { winners: state.winner === undefined ? [] : [state.winner], completed: state.winner !== undefined,
        legs: state.history.filter(v => v.checkout).map(v => ({ leg: v.leg, winner: v.winner!, places: [v.winner!], byBullOff: false })), visits,
        extra: { numbers: state.numbers, lives: state.lives, killers: state.killers } };
    }
  }
}

// Neznámý formát neinterpretujeme jako prázdnou historii ani jej automaticky nepřepisujeme.
export function parseArchivedMatch(value: unknown): ArchivedMatch {
  const m = value as ArchivedMatch;
  if(m?.statisticsReview!==undefined)m.statisticsReview=parseStatisticsReview(m.statisticsReview);
  if (!m || m.formatVersion !== 1 || m.calculationVersion !== 1 || typeof m.id !== 'string' || typeof m.sessionId !== 'string'
    || !Number.isSafeInteger(m.revision) || m.revision < 1 || !Number.isFinite(Date.parse(m.startedAt)) || !Number.isFinite(Date.parse(m.updatedAt))
    || !['active', 'completed', 'aborted'].includes(m.status) || !m.replay || !Object.hasOwn(modeLabels, m.replay.mode)
    || !Array.isArray(m.replay.game?.players) || !m.replay.game.players.length || m.replay.game.players.length > 8
    || !Array.isArray(m.replay.game.visits) || !Array.isArray(m.replay.game.current)
    || !m.projection || !Array.isArray(m.projection.visits) || !Array.isArray(m.projection.legs)) throw new Error('Neplatný nebo nepodporovaný záznam zápasu.');
  const game = m.replay.game;
  if (typeof m.projection.completed !== 'boolean' || (m.status === 'completed') !== m.projection.completed
    || !Array.isArray(m.projection.winners) || !m.projection.winners.every(p => Number.isInteger(p) && p >= 0 && p < game.players.length)
    || (m.status === 'active' ? m.endedAt !== null : typeof m.endedAt !== 'string' || !Number.isFinite(Date.parse(m.endedAt)))
    || !Number.isInteger(m.timezoneOffset) || Math.abs(m.timezoneOffset) > 24 * 60) throw new Error('Neplatný stav nebo čas zápasu.');
  if (new Set(game.players.map(p => p.id)).size !== game.players.length || !game.players.every(p => p && typeof p.id === 'string' && p.id.length > 0 && p.id.length <= 100
    && typeof p.name === 'string' && p.name.trim().length > 0 && p.name.length <= 80 && typeof p.color === 'string'
    && /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(p.color))) throw new Error('Neplatní hráči v archivu.');
  const validDart = (d: Dart) => d && typeof d.name === 'string' && d.name.length <= 40 && Number.isInteger(d.number)
    && (d.number >= 0 && d.number <= 20 || d.number === 25) && Number.isInteger(d.multiplier) && d.multiplier >= 0 && d.multiplier <= (d.number === 25 ? 2 : 3)
    && d.score === d.number * d.multiplier;
  const validDarts = (d: unknown): d is Dart[] => Array.isArray(d) && d.length <= 3 && d.every(validDart);
  if (!validDarts(game.current) || game.visits.length > 100_000 || !game.settings) throw new Error('Neplatný průběh zápasu.');
  if (m.replay.mode === 'x01') {
    const s = m.replay.game.settings;
    if (!isStartScore(s.startScore) || typeof s.doubleOut !== 'boolean' || !Number.isInteger(s.legsToWin) || s.legsToWin < 0 || s.legsToWin > 5
      || s.nextLegOrder !== undefined && !['rotate', 'loserFirst'].includes(s.nextLegOrder)
      || s.maxRounds !== undefined && (!Number.isInteger(s.maxRounds) || s.maxRounds < 0 || s.maxRounds > 1000)
      || s.minFinishers !== undefined && (!Number.isInteger(s.minFinishers) || s.minFinishers < 1 || s.minFinishers > 7)) throw new Error('Neplatná pravidla X01.');
    for (const e of m.replay.game.visits) {
      if (Array.isArray(e) ? !validDarts(e) : !e || typeof e !== 'object' || !(('decide' in e && Number.isInteger(e.decide) && e.decide >= 0 && e.decide < game.players.length)
        || 'bullOff' in e && e.bullOff === true || 'cancelBullOff' in e && e.cancelBullOff === true || 'bullOffReview' in e && Array.isArray(e.bullOffReview?.places))) throw new Error('Neplatný vstup X01.');
    }
  } else {
    if (!game.visits.every(validDarts)) throw new Error('Neplatné šipky zápasu.');
    const seed = m.replay.mode === 'cricket' ? m.replay.game.randomSeed ?? 0 : m.replay.game.seed;
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new Error('Neplatný los zápasu.');
    if (m.replay.mode === 'shooter' && !validShooterSettings(m.replay.game.settings)) throw new Error('Neplatná pravidla Shooteru.');
    if (m.replay.mode === 'killer' && !validKillerSettings(m.replay.game.settings)) throw new Error('Neplatná pravidla Killeru.');
    if (m.replay.mode === 'cricket') {
      const s = m.replay.game.settings;
      if (!Number.isInteger(s.legsToWin) || s.legsToWin < 0 || s.legsToWin > 5 || s.scoring !== undefined && !CRICKET_SCORING.includes(s.scoring)
        || s.variant !== undefined && !CRICKET_VARIANTS.includes(s.variant)) throw new Error('Neplatná pravidla Cricketu.');
    }
  }
  // Archivní projekce nesmí odkazovat na neexistující hráče nebo skrývat nesmyslné šipky.
  if (!m.projection.visits.every((v, i) => v && v.index === i && Number.isInteger(v.player) && v.player >= 0 && v.player < game.players.length
    && validDarts(v.darts) && Number.isInteger(v.countedDarts) && v.countedDarts >= 0 && v.countedDarts <= 3 && Number.isFinite(v.points) && v.points >= 0
    && Number.isInteger(v.leg) && v.leg > 0 && Number.isInteger(v.round) && v.round > 0 && typeof v.committed === 'boolean'
    && typeof v.bust === 'boolean' && typeof v.checkout === 'boolean' && ['play', 'selection', 'bullOff'].includes(v.phase))) throw new Error('Neplatná projekce historie.');
  if (!m.projection.legs.every(l => l && Number.isInteger(l.leg) && l.leg > 0 && Number.isInteger(l.winner) && l.winner >= 0 && l.winner < game.players.length
    && typeof l.byBullOff === 'boolean' && Array.isArray(l.places) && new Set(l.places).size === l.places.length
    && l.places.every(p => Number.isInteger(p) && p >= 0 && p < game.players.length))) throw new Error('Neplatné výsledky legů.');
  if (m.replay.mode === 'shooter' && m.replay.game.tieBreak) {
    const replay: ArchiveReplay = { mode: 'x01', game: m.replay.game.tieBreak }, projection = projectMatch(replay);
    parseArchivedMatch({ ...m, replay, projection, status: projection.completed ? 'completed' : 'active', endedAt: projection.completed ? m.updatedAt : null });
  }
  return m;
}

export function decodeArchiveImport(json: string): ArchivedMatch[] {
  if (json.length > 128 * 1024 * 1024) throw new Error('Import je příliš velký (nejvýše 128 MiB).');
  const data = JSON.parse(json);
  if (data?.format !== 'sipky-archive' || data?.version !== 1 || !Array.isArray(data.matches)) throw new Error('Neznámý formát exportu historie.');
  const matches: ArchivedMatch[] = data.matches.map(parseArchivedMatch);
  for (const m of matches) {
    // Ověříme úplný replay dřív, než se dotkneme skutečné databáze.
    const expected = projectMatch(m.replay);
    if (JSON.stringify(expected) !== JSON.stringify(m.projection)) {
      const canonical = (value: unknown): string => JSON.stringify(value, (_key, v) => v && typeof v === 'object' && !Array.isArray(v)
        ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v);
      if (canonical(expected) !== canonical(m.projection)) throw new Error('Výsledky v importu neodpovídají uloženým hodům.');
    }
  }
  return matches;
}
