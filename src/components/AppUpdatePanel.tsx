import { useId, useState } from 'react';
import type { useAppUpdate } from '../appUpdate.ts';
import DisclosureLabel from './DisclosureLabel.tsx';
import HomeStatus from './HomeStatus.tsx';
import InlineNotice from './InlineNotice.tsx';

const checkTime = new Intl.DateTimeFormat('cs-CZ', { dateStyle: 'medium', timeStyle: 'short' });

export default function AppUpdatePanel({ update, gameRunning, location = 'home', onSettings }: {
  update: ReturnType<typeof useAppUpdate>;
  gameRunning: boolean;
  location?: 'home' | 'settings';
  onSettings?: () => void;
}) {
  const { desktop, version, status, checking, installing, installedUpdate, lastCheckedAt, error, check, install } = update;
  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsId = useId();
  const inSettings = location === 'settings';
  if (!inSettings && !status?.updateAvailable) return null;
  const message = installedUpdate ? `Verze ${installedUpdate} je nainstalovaná. Restartujte Šipky.`
    : installing ? 'Stahuji a instaluji aktualizaci. Potvrďte instalaci v systémovém dialogu.'
    : checking ? 'Kontroluji aktualizace…'
    : error ? 'Chyba aktualizace'
    : status?.updateAvailable ? `K dispozici je verze ${status.latest}`
    : status ? 'Aplikace je aktuální'
    : desktop ? 'Stav aktualizací neověřen' : 'Webový náhled';

  return <section className={`home-update ${inSettings ? 'settings-update' : 'card'}`} aria-label="Verze aplikace a aktualizace">
    <div className="home-board-row">
      <div className="home-board-info">
        <strong>Verze aplikace {version}</strong>
        <HomeStatus tone={installedUpdate ? 'notice' : installing || checking ? 'pending' : error ? 'error'
          : status?.updateAvailable ? 'notice' : status ? 'positive' : 'neutral'}>{message}</HomeStatus>
      </div>
      {desktop && !inSettings && <div className="home-board-actions">
        <button type="button" className="disclosure-action" aria-expanded={detailsOpen} aria-controls={detailsId}
          onClick={() => setDetailsOpen(open => !open)}><DisclosureLabel label="Podrobnosti" /></button>
      </div>}
    </div>
    {desktop && <div id={detailsId} hidden={!inSettings && !detailsOpen} className="home-panel-details">
      <div className="home-board-row home-detail-row">
        <div className="home-board-info">
          {lastCheckedAt !== undefined && <p>Poslední úspěšná kontrola <time dateTime={new Date(lastCheckedAt).toISOString()}>{checkTime.format(lastCheckedAt)}</time></p>}
        </div>
        {!installedUpdate && <div className="home-board-actions">
          {status?.canInstall && <button type="button" className="ui-button primary" disabled={installing || gameRunning} onClick={() => void install()}>
            Aktualizovat
          </button>}
          {inSettings && status?.updateAvailable && !status.canInstall && <a className="ui-button text-button" href={status.releaseUrl} target="_blank" rel="noreferrer">Otevřít vydání na GitHubu</a>}
          {inSettings && <button type="button" className="ui-button text-button" disabled={checking || installing} onClick={() => void check()}>Zkontrolovat aktualizace</button>}
          {!inSettings && !status?.canInstall && onSettings && <button type="button" className="ui-button text-button" onClick={onSettings}>Otevřít nastavení</button>}
        </div>}
      </div>
      {gameRunning && status?.canInstall && !installedUpdate && <InlineNotice className="notice-block">Aktualizaci lze spustit po skončení hry.</InlineNotice>}
      {error && <InlineNotice tone="error" className="notice-block">{error}</InlineNotice>}
    </div>}
  </section>;
}
