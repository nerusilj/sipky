import SegmentedControl from '../components/SegmentedControl.tsx';
import { useState } from 'react';
import packageInfo from '../../package.json';
import ConnectionPanel from '../components/ConnectionPanel.tsx';
import InlineNotice from '../components/InlineNotice.tsx';
import Toggle from '../components/Toggle.tsx';
import DisclosureSection from '../components/DisclosureSection.tsx';
import { PlayIcon } from '../components/Icons.tsx';
import { boardConnection, useConnection } from '../connection.ts';
import { setCallerEnabled, setCallerVoice, setConfettiEnabled, setEffectEnabled, setEffectsEnabled, setShowDev, setSoundEnabled,
  useAutodartsEnabled, useCallerEnabled, useCallerVoice, useConfettiEnabled, useDisabledEffects, useEffectsEnabled,
  useShowDev, useSoundEnabled } from '../settings.ts';
import { caller } from '../caller/caller.ts';
import { EFFECT_IDS, EFFECTS } from '../effects/effectRules.ts';
import { VOICES } from '../caller/voices.ts';
import type { VoiceId } from '../caller/voices.ts';
import { usePlayerSpeech } from '../caller/playerSpeech.ts';

const VOICE_IDS = Object.keys(VOICES) as VoiceId[];

export default function SettingsPage({ onGame }: { onGame?: () => void }) {
  const connection = useConnection();
  const autodartsEnabled = useAutodartsEnabled();
  const callerEnabled = useCallerEnabled();
  const soundEnabled = useSoundEnabled();
  const callerVoice = useCallerVoice();
  const playerSpeech = usePlayerSpeech();
  const effectsEnabled = useEffectsEnabled();
  const disabledEffects = useDisabledEffects();
  const confettiEnabled = useConfettiEnabled();
  const showDev = useShowDev();
  const [address, setAddress] = useState(connection.address);
  const [notice, setNotice] = useState('');
  function connect() {
    try { boardConnection.connect(address); setNotice(''); }
    catch (error) { setNotice(error instanceof Error ? error.message : 'Neplatná adresa terče.'); }
  }
  return <div className="page settings-page">
    <div className="page-heading"><div><h1>Nastavení</h1><p>Zvuk, efekty a připojení k terči.</p></div>
      {onGame && <button className="ui-button primary" onClick={onGame}>Zpět do hry</button>}</div>
    <ConnectionPanel enabled={autodartsEnabled} onEnabled={enabled => {
      setAddress(connection.address); setNotice(''); boardConnection.setEnabled(enabled);
    }} address={address} state={connection.state} onAddress={value => { setAddress(value); setNotice(''); }} onConnect={connect}
      onDisconnect={() => boardConnection.disconnect()} error={notice} onDismissError={() => setNotice('')} />
    <section className="settings-card card" aria-labelledby="voice-title">
      <div className="caller-head">
        <div><span className="eyebrow">ZVUK</span><h2 id="voice-title">Zvuk a hlasatel</h2></div>
        <Toggle checked={soundEnabled} onChange={setSoundEnabled}>Zapnout zvuk</Toggle>
      </div>
      <Toggle checked={soundEnabled && callerEnabled} disabled={!soundEnabled} onChange={setCallerEnabled}>Zapnout hlasatele</Toggle>
      <div className="voice-options">
        <SegmentedControl label="Hlas hlasatele" value={callerVoice} onChange={setCallerVoice}
          options={VOICE_IDS.map(id => ({ value: id, label: <span className="segmented-caption"><strong>{VOICES[id].name}</strong><small>{VOICES[id].kind}</small></span> }))} />
        <div className="voice-previews">{VOICE_IDS.map(id => <button key={id} className="ui-button text-button" onClick={() => void caller.play(180, id)} aria-label={`Ukázka hlasu ${VOICES[id].name}`}><PlayIcon size={16} />Ukázka {VOICES[id].name}</button>)}</div>
      </div>
      <p className="small muted">Hlásí skóre a jméno hráče na řadě.</p>
      {playerSpeech.pending > 0 && <InlineNotice tone="pending">Připravuji hlášení jmen ({playerSpeech.pending})…</InlineNotice>}
      {playerSpeech.error && <InlineNotice tone="error">{playerSpeech.error}</InlineNotice>}
    </section>
    <section className="settings-card card" aria-labelledby="effects-title">
      <div className="caller-head">
        <div><span className="eyebrow">ZÁBAVA</span><h2 id="effects-title">Zábavné efekty</h2></div>
        <Toggle checked={effectsEnabled} onChange={setEffectsEnabled}>Zapnout efekty</Toggle>
      </div>
      <ul className="effect-list">
        {EFFECT_IDS.map(id => <li key={id}>
          <Toggle checked={!disabledEffects.includes(id)} disabled={!effectsEnabled} onChange={value => setEffectEnabled(id, value)}
            description={`${EFFECTS[id].trigger}${EFFECTS[id].replacesScore ? ' · nahradí hlášení součtu' : ''}`}>
            <strong>{EFFECTS[id].name}</strong></Toggle>
        </li>)}
        <li>
          <Toggle checked={confettiEnabled} disabled={!effectsEnabled} onChange={setConfettiEnabled}
            description="Při každém platném zavření, u každého hráče"><strong>Konfety a fanfára</strong></Toggle>
        </li>
      </ul>
    </section>
    <DisclosureSection title="Pokročilé a informace o aplikaci" className="settings-disclosure card" bodyClassName="settings-disclosure-body">
    <section className="settings-card card" aria-labelledby="dev-title">
      <div className="caller-head">
        <div><span className="eyebrow">PRO VÝVOJÁŘE</span><h3 id="dev-title">Sekce DEV</h3></div>
        <Toggle checked={showDev} onChange={setShowDev}>Zobrazit v menu</Toggle>
      </div>
      <p className="small muted">{autodartsEnabled ? 'Inspektor zpráv z terče, záznam na disk a kontrola hlášení a efektů.' : 'Kontrola hlášení a efektů.'}</p>
    </section>
      <div className="app-information"><strong>Verze {packageInfo.version}</strong><p>Hlasy: {VOICE_IDS.map(id => VOICES[id].credit).join(' · ')}.</p></div>
    </DisclosureSection>
  </div>;
}
