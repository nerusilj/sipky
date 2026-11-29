import { useEffect, useRef, useState } from 'react';
import { ExitIcon } from './Icons.tsx';
import { DialogFooter, DialogHeader } from './DialogLayout.tsx';
import InlineNotice from './InlineNotice.tsx';

export default function ConfirmLeaveDialog({ action, error, onCancel, onConfirm }: {
  action: 'close' | 'newGame' | 'endGame'; error?: string; onCancel: () => void; onConfirm: () => void | Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal(); cancel.current?.focus();
    return () => element?.close();
  }, []);
  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    try { await onConfirm(); } finally { setBusy(false); }
  };
  return <dialog ref={dialog} className="app-dialog end-game-dialog" aria-labelledby="leave-title" aria-describedby="leave-description"
    onCancel={event => { event.preventDefault(); if (!busy) onCancel(); }}>
    <DialogHeader titleId="leave-title" title={action === 'close' ? 'Ukončit aplikaci?' : action === 'endGame' ? 'Ukončit rozehranou hru?' : 'Začít novou hru?'}
      disabled={busy} onClose={onCancel} />
    <div className="dialog-body">
      <p id="leave-description">Rozehraná hra bude zrušena.</p>
      {error && <InlineNotice tone="error" className="dialog-notice">{error}</InlineNotice>}
    </div>
    <DialogFooter className="dialog-footer--actions">
      <button className="ui-button end-confirm" disabled={busy} onClick={() => { void confirm(); }}><ExitIcon size={18} />
        {action === 'close' ? 'Ukončit aplikaci' : action === 'endGame' ? 'Ukončit hru' : 'Zrušit hru a začít novou'}</button>
      <button className="ui-button primary" ref={cancel} disabled={busy} onClick={onCancel}>Pokračovat ve hře</button>
    </DialogFooter>
  </dialog>;
}
