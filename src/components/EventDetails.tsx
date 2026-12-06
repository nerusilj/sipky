import SegmentedControl from './SegmentedControl.tsx';
import { EmptyState } from './ContentState.tsx';
import { DevIcon } from './Icons.tsx';
import { useState } from 'react';
import type { StoredMessage } from '../inspector/types.ts';

export default function EventDetails({ message }: { message?: StoredMessage }) {
  const [raw, setRaw] = useState(false);
  return <section className="details-pane" aria-label="Detail zprávy">
    <div className="pane-heading"><h3>Detail zprávy</h3>{message && <SegmentedControl label="Zobrazení zprávy" value={raw} onChange={setRaw} options={[{ value: false, label: 'JSON' }, { value: true, label: 'Původní text' }]} />}</div>
    {message ? <><div className="detail-meta"><span className="badge">#{message.id}</span><time>{message.timestamp}</time></div>
      <pre tabIndex={0} role="region" aria-label={raw ? 'Původní text zprávy' : 'Obsah zprávy JSON'}>{raw ? message.raw : JSON.stringify(message.payload, null, 2)}</pre></> :
      <EmptyState icon={<DevIcon />} title="Každý detail zachovaný" description="Vyberte zprávu vlevo. Zobrazí se celá obálka včetně původního textu." />}
  </section>;
}
