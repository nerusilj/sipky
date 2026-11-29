import { useEffect, useRef } from 'react';
import { DartIcon } from './Icons.tsx';
import { DialogFooter, DialogHeader } from './DialogLayout.tsx';
import InlineNotice from './InlineNotice.tsx';
import { finishLegByBullOff, useGame } from '../game/gameStore.ts';
import type { X01State } from '../game/x01.ts';

export default function FinishLegDialog({ state, onClose }: { state: X01State; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const { completing, bullOffResultOpen } = useGame();
  const waiting = !!state.visit.length || !!completing;
  const enoughPlayers = state.order.filter(p => !state.finished.includes(p)).length >= 2;
  const canStart = state.winner === undefined && !state.bullOff && !bullOffResultOpen && !waiting && enoughPlayers;
  useEffect(() => {
    const element = dialog.current;
    element?.showModal(); cancel.current?.focus();
    return () => element?.close();
  }, []);
  return <dialog ref={dialog} id="finish-leg-dialog" className="app-dialog end-game-dialog" aria-labelledby="finish-leg-title" aria-describedby="finish-leg-description"
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <DialogHeader titleId="finish-leg-title" title="Rozhodnout leg rozhozem na střed?" onClose={onClose} />
    <div className="dialog-body">
      <p id="finish-leg-description">Rozhoz určí zbývající pořadí a ukončí aktuální leg. Hráči, kteří už zavřeli, si své pořadí ponechají. Potom pokračujete dalším legem podle pravidel zápasu.</p>
      {canStart && <p>Každý hází jednu šipku. BULL a 25 vytáhněte, ostatní šipky nechte v terči.</p>}
      {waiting ? <InlineNotice tone="warning" className="dialog-notice">Nejdřív dokončete rozehrané kolo a vytáhněte šipky.</InlineNotice>
        : !enoughPlayers && <InlineNotice tone="warning" className="dialog-notice">Rozhoz potřebuje alespoň dva hráče, kteří ještě nezavřeli.</InlineNotice>}
    </div>
    <DialogFooter className="dialog-footer--actions">
      <button className="ui-button secondary" ref={cancel} onClick={onClose}>Zpět do hry</button>
      <button className="ui-button primary" disabled={!canStart} onClick={() => { if (finishLegByBullOff()) onClose(); }}><DartIcon size={20} />Spustit rozhoz</button>
    </DialogFooter>
  </dialog>;
}
