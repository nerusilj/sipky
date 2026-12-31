import type {ArchiveMode,ArchiveSummary,ArchiveStatisticsMatch} from './archiveModel.ts';
import {excludedFromStatistics} from './archiveReview.ts';
import {localDayKey} from './x01Statistics.ts';
import type {X01Filters} from './x01Statistics.ts';
import {resolveCricketSettings} from '../game/cricket.ts';
import {cricketRulesLabel} from '../game/cricketPresentation.ts';
import {shooterMultipliers,shooterVariant} from '../game/shooter.ts';
import {KILLER_VARIANT_LABELS} from '../game/killerPresentation.ts';

export type ProfileMode=Exclude<ArchiveMode,'x01'>;
export function modeRules(match:ArchiveSummary):{key:string;label:string}{
  const replay=match.replay;
  if(replay.mode==='cricket'){
    const s=resolveCricketSettings(replay.game.settings);
    return {key:JSON.stringify(s),label:`${cricketRulesLabel(s)} · ${s.legsToWin||'nekonečné'} legy`};
  }
  if(replay.mode==='killer'){
    const s=replay.game.settings;
    return {key:JSON.stringify([s.variant,s.lives,s.assignment,s.legsToWin,!!s.restoreLives]),label:`${KILLER_VARIANT_LABELS[s.variant]} · ${s.lives} životů · ${s.assignment==='throw'?'výběr hodem':'los'} · ${s.restoreLives?'s obnovou':'bez obnovy'} · ${s.legsToWin||'nekonečné'} legy`};
  }
  if(replay.mode==='shooter'){
    const s=replay.game.settings;
    const classic=shooterVariant(s)==='classic',randomTime=s.seconds==='random';
    const times=s.randomTimeVersion===3?'3–10 s':s.randomTimeVersion===2?'3 / 5 / 8 s':'5 / 8 / 10 / 15 s';
    return {key:JSON.stringify([shooterVariant(s),s.finish,s.finish==='rounds'?s.rounds:0,s.seconds,randomTime?s.randomTimeVersion??1:0,classic?2:s.targetVersion??1,!!s.seconds&&!!s.timeFromFirstDart,shooterMultipliers(s)]),
      label:`${classic?'Klasický':'Každá šipka'} · ${s.finish==='race'?'do 15 bodů':`${s.rounds} kol`} · ${randomTime?`náhodně ${times}`:s.seconds?`${s.seconds} s`:'bez limitu'}${s.seconds&&s.timeFromFirstDart?' od první šipky':''} · ${classic||s.targetVersion===2?'cíle včetně středu':'číselné cíle'} · ${shooterMultipliers(s)?'s násobky':'zásah za 1 bod'}`};
  }
  return {key:'x01',label:'X01'};
}
export interface ModeFilters extends Pick<X01Filters,'playerId'|'from'|'until'|'kind'|'bots'|'opponentId'>{rules?:string}
export function filterModeMatches<T extends ArchiveSummary>(matches:readonly T[],mode:ProfileMode,f:ModeFilters,includeExcluded=false){
  return matches.filter(m=>m.replay.mode===mode && (includeExcluded||!excludedFromStatistics(m))
    && m.replay.game.players.some(p=>p.id===f.playerId) && (!f.from||m.startedAt>=f.from)&&(!f.until||m.startedAt<f.until)
    &&(!f.rules||modeRules(m).key===f.rules) && (f.kind!=='solo'||m.replay.game.players.length===1)&&(f.kind!=='competitive'||m.replay.game.players.length>1)
    &&(f.bots!=='exclude'||!m.replay.game.players.some(p=>p.bot))&&(f.bots!=='only'||m.replay.game.players.some(p=>p.bot))
    &&(!f.opponentId||m.replay.game.players.some(p=>p.id===f.opponentId&&p.id!==f.playerId)));
}
function totals(matches:readonly ArchiveStatisticsMatch[],mode:ProfileMode,id:string){
  let legs=0,legsWon=0,darts=0,marks=0,hits=0,attempts=0,points=0,restored=0,eliminated=0;
  for(const m of matches){
    const player=m.replay.game.players.findIndex(p=>p.id===id);
    const completed=new Set(m.projection.legs.map(l=>l.leg));
    legs+=completed.size;legsWon+=m.projection.legs.filter(l=>l.winner===player).length;
    // Shooter má jeden souvislý zápas bez legů. Nedokončené hry nepatří do jeho výkonnosti.
    const visits=m.projection.visits.filter(v=>v.player===player&&v.phase==='play'&&v.committed&&(mode==='shooter'?m.status==='completed':completed.has(v.leg)));
    for(const v of visits){
      darts+=v.countedDarts;points+=v.points;
      if(mode==='cricket')marks+=(v.extra as {marks:number}).marks;
      if(mode==='shooter'){hits+=(v.extra as {hits:boolean[]}).hits.filter(Boolean).length;attempts+=v.darts.length;}
      if(mode==='killer'){const extra=v.extra as {restored?:number;eliminated:number[]};restored+=extra.restored??0;eliminated+=extra.eliminated.length;}
    }
  }
  const competitive=matches.filter(m=>m.status==='completed'&&m.replay.game.players.length>1);
  const wins=competitive.filter(m=>m.projection.winners.includes(m.replay.game.players.findIndex(p=>p.id===id)));
  return {games:matches.length,completedGames:matches.filter(m=>m.status==='completed').length,competitive:competitive.length,wins:wins.length,
    sharedWins:wins.filter(m=>m.projection.winners.length>1).length,solo:matches.filter(m=>m.replay.game.players.length===1).length,
    incomplete:matches.filter(m=>m.status!=='completed').length,legs,legsWon,darts,marks,hits,attempts,points,restored,eliminated,
    rate:mode==='cricket'?darts?marks/darts*3:null:mode==='shooter'?attempts?hits/attempts*100:null:null};
}
export function modeStatistics(all:readonly ArchiveStatisticsMatch[],mode:ProfileMode,f:ModeFilters){
  const matches=filterModeMatches(all,mode,f),days=new Map<string,ArchiveStatisticsMatch[]>();
  for(const m of matches){const day=localDayKey(m.startedAt);days.set(day,[...(days.get(day)??[]),m]);}
  return {...totals(matches,mode,f.playerId),matches,mixedRules:new Set(matches.map(m=>modeRules(m).key)).size>1,
    trends:[...days].sort(([a],[b])=>b.localeCompare(a)).map(([day,rows])=>({day,...totals(rows,mode,f.playerId)}))};
}
