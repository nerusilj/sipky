import { useId } from 'react';
import { STATE_LABELS } from '../autodarts/boardStatus.ts';
import type { ConnectionState } from '../autodarts/types.ts';
import Toggle from './Toggle.tsx';
import HomeStatus from './HomeStatus.tsx';
import InlineNotice from './InlineNotice.tsx';
import DisclosureSection from './DisclosureSection.tsx';

export default function ConnectionPanel({ enabled, onEnabled, autoReset, onAutoReset, autoCalibration, onAutoCalibration, address, state, onAddress, onConnect, onDisconnect, error, onDismissError }: {
  enabled: boolean; onEnabled: (value: boolean) => void; address: string; state: ConnectionState;
  autoReset: boolean; onAutoReset: (value: boolean) => void;
  autoCalibration: boolean; onAutoCalibration: (value: boolean) => void;
  onAddress: (value: string) => void; onConnect: () => void; onDisconnect: () => void;
  error?: string; onDismissError?: () => void;
}) {
  const id = useId();
  const active = state !== 'disconnected';
  return <DisclosureSection eyebrow="Připojení" title="Autodarts" className="settings-disclosure card" bodyClassName="settings-panel-body connection-body"
    overview={<HomeStatus tone={!enabled ? 'neutral' : error ? 'error' : state === 'connected' ? 'positive' : state === 'disconnected' ? 'neutral' : state === 'reconnecting' ? 'warning' : 'pending'}>
      {!enabled ? 'Ruční zadávání hodů' : error ? 'Chyba připojení' : STATE_LABELS[state]}</HomeStatus>}>
    <Toggle checked={enabled} onChange={onEnabled}>Používat Autodarts</Toggle>
    {enabled ? <>
    <p>Zadejte adresu terče. Hody se v rozehrané hře započítávají automaticky.</p>
    <div className="connection-grid">
      <label className="address-field"><span className="field-label" id={`${id}-label`}>ADRESA TERČE</span>
        <input value={address} disabled={active} spellCheck={false} placeholder="127.0.0.1:3180"
          aria-labelledby={`${id}-label`} aria-invalid={Boolean(error)} aria-describedby={`${id}-hint${error ? ` ${id}-error` : ''}`}
          onChange={event => onAddress(event.target.value)}
          onKeyDown={event => { if (event.key === 'Enter' && !active) onConnect(); }} />
        <span className="field-hint" id={`${id}-hint`}>Host nebo host:port, např. 127.0.0.1:3180.</span></label>
      {error && <InlineNotice id={`${id}-error`} tone="error" onDismiss={onDismissError}>{error}</InlineNotice>}
    </div>
    <div className="connection-actions">
      <button className="ui-button primary" onClick={onConnect} disabled={active}>Připojit</button>
      <button className="ui-button" onClick={onDisconnect} disabled={!active}>Odpojit</button>
      <span className="muted small">{state === 'reconnecting' ? 'Board Manager neodpovídá, spojení se automaticky obnovuje.' : 'Terč posílá zprávy jen při změně, například po hodu nebo vytažení šipek.'}</span>
    </div>
    <Toggle checked={autoReset} onChange={onAutoReset}
      description="Pokud stav Vyjímání šipek trvá déle než 5 sekund, provede se reset terče. Pokud zaseknutí trvá, následují až dva další pokusy s odstupem 5 sekund. Čekání na vyjmutí šipek se tím neomezuje. Reset může potvrdit odehrané kolo.">
      Automatický reset při zaseknutém vyjímání šipek</Toggle>
    <Toggle checked={autoCalibration} onChange={onAutoCalibration}
      description="Před novým zápasem, odvetou i každým dalším legem počká na prázdný terč a provede kalibraci kamer. Hody, boti a časomíra počkají na dokončení. Při potížích lze kalibraci opakovat nebo přeskočit. Výchozí stav je vypnuto.">
      Kalibrovat před každou hrou a legem</Toggle>
    <DisclosureSection title="Technické podrobnosti" nested><p>Šipky čtou hody z místního Board Manageru přes /api/events. Start, Stop, Reset a Kalibrovat jsou na úvodní kartě Autodarts. Účet Autodarts není potřeba.</p></DisclosureSection>
    </> : <p>Hody se zadávají ručně herní klávesnicí.</p>}
  </DisclosureSection>;
}
