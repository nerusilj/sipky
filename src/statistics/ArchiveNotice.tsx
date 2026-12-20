import InlineNotice from '../components/InlineNotice.tsx';
import { archiveQueue, useArchiveStatus } from './archiveStore.ts';

export default function ArchiveNotice() {
  const { error, pending } = useArchiveStatus();
  return error ? <div className="app-notice-stack"><InlineNotice tone="error">Historie her není uložená. {pending} zápasů čeká na opakování. {error}
    <button className="ui-button secondary" onClick={() => { void archiveQueue.flush().catch(() => {}); }}>Zkusit znovu</button>
  </InlineNotice></div> : null;
}
