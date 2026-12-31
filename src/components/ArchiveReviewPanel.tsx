import {useState} from 'react';
import type {ArchivedMatch} from '../statistics/archiveModel.ts';
import {currentReview} from '../statistics/archiveReview.ts';
import {reviewArchivedMatch} from '../statistics/archiveStore.ts';
import InlineNotice from './InlineNotice.tsx';
import DisclosureSection from './DisclosureSection.tsx';

export default function ArchiveReviewPanel({match,onSaved}:{match:ArchivedMatch;onSaved:()=>void}){
  const review=currentReview(match),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  return <section className="archive-panel card form-controls compact-controls"><h3>Započítání do výkonnosti</h3>
    <p>{review?.excluded?`Vyřazeno: ${review.reason}`:'Zápas není ručně vyřazený. Výpočty dále respektují stav hry a zvolené filtry.'} Hody a historie zůstávají zachované.</p>
    <label>Důvod změny<input aria-label="Důvod změny započítání" maxLength={240} value={reason} onChange={e=>setReason(e.target.value)} disabled={busy}/></label>
    <button className="ui-button secondary" disabled={busy||!reason.trim()} onClick={()=>{
      setBusy(true);setError('');void reviewArchivedMatch(match,!review?.excluded,reason).then(()=>{setReason('');onSaved();}).catch(e=>setError(String(e))).finally(()=>setBusy(false));
    }}>{review?.excluded?'Vrátit do výkonnostních statistik':'Vyřadit z výkonnostních statistik'}</button>
    {error&&<InlineNotice tone="error">{error}</InlineNotice>}
    {!!match.statisticsReview?.events.length&&<DisclosureSection title="Historie označení"><ol>{[...match.statisticsReview.events].reverse().map(e=><li key={e.id}>{new Date(e.at).toLocaleString('cs-CZ')} · {e.excluded?'Vyřazeno':'Vráceno'} · {e.reason||'Bez poznámky'}</li>)}</ol></DisclosureSection>}
  </section>;
}
