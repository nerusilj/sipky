import { useId, useState } from 'react';
import { connectTelevision, disconnectTelevision, findTelevisions, useLocalCast } from '../cast/localCast.ts';
import DisclosureLabel from './DisclosureLabel.tsx';
import HomeStatus from './HomeStatus.tsx';
import InlineNotice from './InlineNotice.tsx';
import { EmptyState } from './ContentState.tsx';
import TelevisionSoundControl from './TelevisionSoundControl.tsx';

export default function HomeCast({ disabled }: { disabled: boolean }) {
  const { remembered, connected, devices, busy, error } = useLocalCast();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsId = useId();
  const television = connected ?? remembered;
  const message = busy === 'searching' ? 'Hledám televize v místní síti…'
    : busy === 'connecting' ? 'Připojuji televizi…'
    : busy === 'disconnecting' ? 'Odpojuji televizi…'
    : error ? 'Chyba spojení' : connected ? 'Připojeno' : 'Nepřipojeno';
  const unavailable = disabled || !!busy;
  function search() {
    setDetailsOpen(true);
    void findTelevisions();
  }

  return <section className="home-connection card home-cast" aria-labelledby="home-cast-title">
    <div className="home-board-row">
      <div className="home-board-info">
        <strong id="home-cast-title">Televize</strong>
        <HomeStatus tone={busy ? 'pending' : error ? 'error' : connected ? 'positive' : 'neutral'}>{message}</HomeStatus>
      </div>
      <div className="home-board-actions">
        {television ? <button type="button" className="ui-button home-cast-target" disabled={unavailable}
          onClick={() => { if (connected) void disconnectTelevision(); else void findTelevisions(true); }}>
          <span className="home-cast-verb">{connected ? 'Odpojit' : 'Připojit'}</span><span>{television.name}</span>
        </button> : <button className="ui-button" type="button" disabled={unavailable} onClick={search}>Připojit k TV</button>}
        <button type="button" className="disclosure-action" aria-expanded={detailsOpen} aria-controls={detailsId}
          onClick={() => setDetailsOpen(open => !open)}><DisclosureLabel label="Podrobnosti" /></button>
      </div>
    </div>
    {error && <InlineNotice tone="error" className="home-notice">{error}</InlineNotice>}
    <div id={detailsId} hidden={!detailsOpen} className="home-panel-details">
      {connected&&<p className="small muted">Verze TV: {connected.receiverVersion??'přijímač ji neposkytl'}. PC a TV mohou mít odlišné verze.</p>}
      {(television||connected)&&<TelevisionSoundControl />}
      <div className="home-board-row home-detail-row">
        <div className="home-board-info">
          {connected ? <p>Po spuštění hry se skóre automaticky zobrazí na televizi.</p> : <>
            {!!devices?.length && <div className="home-cast-devices">
              <p id={`${detailsId}-devices`}>Nalezené televize</p>
              <ul aria-labelledby={`${detailsId}-devices`}>
                {devices.map(device => <li key={device.id}>
                  <button className="ui-button" type="button" disabled={unavailable} onClick={() => void connectTelevision(device)}
                    aria-label={`Připojit ${device.name}`}>{device.name}</button>
                </li>)}
              </ul>
            </div>}
            {devices?.length === 0 && !busy && !error && <EmptyState compact description="Žádná televize nebyla nalezena. Zkontrolujte, že jsou notebook a Chromecast ve stejné síti." />}
          </>}
        </div>
        {!connected && <div className="home-board-actions">
          <button type="button" className="ui-button text-button" disabled={unavailable} onClick={search}>
            Vyhledat TV
          </button>
        </div>}
      </div>
    </div>
  </section>;
}
