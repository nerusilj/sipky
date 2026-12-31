import { useEffect, useId, useRef } from 'react';
import { legCalibration, useLegCalibration } from '../game/legCalibration.ts';
import { DialogFooter, DialogHeader } from './DialogLayout.tsx';
import InlineNotice from './InlineNotice.tsx';

export default function LegCalibrationDialog() {
  const pending = useLegCalibration();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (!pending) return;
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, [!!pending]);
  if (!pending) return null;
  const error = pending.phase === 'error';
  const message = pending.phase === 'waiting-empty' ? 'Vyjměte všechny šipky. Čekám na prázdný terč připravený k hodu.'
    : pending.phase === 'resetting' ? 'Provádím reset terče…'
    : pending.phase === 'waiting-reset' ? 'Čekám na potvrzení prázdného terče po resetu…'
    : pending.phase === 'sending' ? 'Spouštím kalibraci terče…' : 'Čekám na dokončení kalibrace a připravený terč…';
  return <dialog ref={dialog} className="app-dialog end-game-dialog" aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); legCalibration.skip(); }}>
    <DialogHeader titleId={titleId} title={error ? 'Terč není připravený' : 'Připravuji terč…'} eyebrow={`Příprava ${pending.leg}. legu`}
      onClose={legCalibration.skip} closeLabel="Pokračovat bez přípravy" />
    <div className="dialog-body">
      <InlineNotice tone={error ? 'error' : 'pending'}>{error ? pending.error : message}</InlineNotice>
      <p>{error ? 'Zkuste přípravu znovu, nebo pokračujte ve hře bez ní.' : 'Hra pokračuje po resetu a dokončení kalibrace. Do té doby počkejte s házením.'}</p>
      <p className="small muted">Přeskočení nezastaví již odeslaný reset nebo kalibraci terče.</p>
    </div>
    <DialogFooter className={error ? 'dialog-footer--actions' : ''}>
      <button className="ui-button" onClick={legCalibration.skip}>Pokračovat bez přípravy</button>
      {error && <button className="ui-button primary" onClick={legCalibration.retry}>Zkusit znovu</button>}
    </DialogFooter>
  </dialog>;
}
