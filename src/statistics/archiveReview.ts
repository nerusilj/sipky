export interface ReviewEvent {id:string;at:string;excluded:boolean;reason:string}
export interface StatisticsReview {events:ReviewEvent[]}
export function parseStatisticsReview(value:unknown):StatisticsReview {
  const data=value as StatisticsReview;
  if(!data||!Array.isArray(data.events)||!data.events.length||data.events.length>1000)throw Error('Neplatné označení zápasu.');
  const ids=new Set<string>();
  for(const event of data.events) {
    if(!event||typeof event.id!=='string'||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(event.id)||ids.has(event.id)
      ||typeof event.at!=='string'||event.at.length!==24||!Number.isFinite(Date.parse(event.at))||new Date(event.at).toISOString()!==event.at
      ||typeof event.excluded!=='boolean'||typeof event.reason!=='string'||event.reason.length>240||event.excluded&&!event.reason.trim())throw Error('Neplatný důvod nebo historie označení zápasu.');
    ids.add(event.id);
  }
  return {events:[...data.events].sort((a,b)=>a.at.localeCompare(b.at)||a.id.localeCompare(b.id))};
}
export function mergeStatisticsReview(a:StatisticsReview|undefined,b:StatisticsReview|undefined):StatisticsReview|undefined {
  if(!a&&!b)return;
  const events=new Map<string,ReviewEvent>();
  for(const e of [...(a?.events??[]),...(b?.events??[])]){
    const old=events.get(e.id);if(old&&(old.at!==e.at||old.excluded!==e.excluded||old.reason!==e.reason))throw Error('Konfliktní historie označení zápasu.');events.set(e.id,e);
  }
  return parseStatisticsReview({events:[...events.values()]});
}
export function currentReview(match:{statisticsReview?:StatisticsReview}){return match.statisticsReview?.events.at(-1);}
export function excludedFromStatistics(match:{statisticsReview?:StatisticsReview}){return currentReview(match)?.excluded===true;}
export function newStatisticsReview(previous:StatisticsReview|undefined,excluded:boolean,reason:string):StatisticsReview {
  const at=new Date(Math.max(Date.now(),...((previous?.events??[]).map(e=>Date.parse(e.at)+1)))).toISOString();
  return mergeStatisticsReview(previous,{events:[{id:crypto.randomUUID(),at,excluded,reason:reason.trim()}]})!;
}
