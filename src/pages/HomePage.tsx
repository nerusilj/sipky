import type { GameMode } from '../game/activeGame.ts';
import { useEffect, useId, useState } from 'react';
import { isTauri } from '@tauri-apps/api/core';
import AutodartsLogo from '../components/AutodartsLogo.tsx';
import { BoardConnectionIcon, EjectIcon, PlayIcon, StopIcon } from '../components/Icons.tsx';
import DisclosureLabel from '../components/DisclosureLabel.tsx';
import InlineNotice from '../components/InlineNotice.tsx';
import GameModeCards from '../components/GameModeCards.tsx';
import { boardConnection, useConnection } from '../connection.ts';
import type { BoardCommand } from '../connection.ts';
import { isVerifiedBoardVersion, VERIFIED_BOARD_VERSIONS } from '../autodarts/boardVersion.ts';
import { boardStartStopAction, boardStatusDisplay, isBoardCalibrating, STATE_LABELS } from '../autodarts/boardStatus.ts';
import type { useAppUpdate } from '../appUpdate.ts';
import AppUpdatePanel from '../components/AppUpdatePanel.tsx';
import HomeCast from '../components/HomeCast.tsx';
import HomeStatus from '../components/HomeStatus.tsx';
import BoardAutomationControls from '../components/BoardAutomationControls.tsx';
import { useAutodartsEnabled, useTakeoutAutoResetEnabled, setTakeoutAutoResetEnabled,
  useLegAutoCalibrationEnabled, setLegAutoCalibrationEnabled } from '../settings.ts';

const BOARD_COMMANDS = {
  start: { label: 'Start', title: 'Spustit detekci hodů', Icon: PlayIcon },
  stop: { label: 'Stop', title: 'Zastavit detekci hodů', Icon: StopIcon },
  reset: { label: 'Reset', title: 'Vymazat rozpoznané šipky a ukončit čekání na jejich vytažení', Icon: EjectIcon },
  calibrate: { label: 'Kalibrovat', title: 'Spustit automatickou kalibraci všech kamer terče', Icon: BoardConnectionIcon },
} satisfies Record<BoardCommand, { label: string; title: string; Icon: typeof PlayIcon }>;

export function sinceText(at: number | undefined, now: number): string {
  if (at === undefined) return 'zatím žádná';
  const seconds = Math.max(0, Math.round((now - at) / 1000));
  if (seconds < 60) return `před ${seconds} s`;
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? `před ${minutes} min` : `před ${Math.round(minutes / 60)} h`;
}

export default function HomePage({ onPlay, onSettings, update, gameRunning }: {
  onPlay: (mode: GameMode) => void;
  onSettings: () => void;
  update: ReturnType<typeof useAppUpdate>;
  gameRunning: boolean;
}) {
  const connection = useConnection();
  const autodartsEnabled = useAutodartsEnabled();
  const takeoutAutoReset = useTakeoutAutoResetEnabled();
  const legAutoCalibration = useLegAutoCalibrationEnabled();
  const [now, setNow] = useState(Date.now());
  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsId = useId();
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, []);
  const online = connection.state === 'connected';
  const version = connection.version;
  const supported = version !== undefined && isVerifiedBoardVersion(version);
  const versionStatus = connection.versionLoading ? 'Zjišťuji verzi…' : 'Verzi nelze zjistit';
  const status = connection.boardStatus ? boardStatusDisplay(connection.boardStatus) : undefined;
  const startStop = boardStartStopAction(connection.boardStatus);
  const unavailable = !online || !!connection.commandPending || !isTauri();
  const commandResult = connection.commandResult;
  const commandMessage = connection.commandPending ? `Odesílám ${BOARD_COMMANDS[connection.commandPending].label}…`
    : commandResult && (commandResult.error ?? `Autodarts přijal příkaz ${BOARD_COMMANDS[commandResult.action].label}.`);

  return <div className="page home-page">
    <div className="page-heading"><div><h1>Vítejte u šipek</h1><p>Vyberte herní mód a začněte hrát.</p></div></div>
    <GameModeCards onSelect={onPlay} disabled={update.installing} />
    <div className="home-status-panels">
    {autodartsEnabled && <section className="home-connection card" aria-label="Autodarts">
      <div className="home-board-row">
        <div className="home-board-info"><strong>Autodarts</strong>
          <HomeStatus tone={online ? 'positive' : connection.state === 'disconnected' ? 'neutral' : connection.state === 'reconnecting' ? 'warning' : 'pending'}>{STATE_LABELS[connection.state]}</HomeStatus>
          {online && <span className="home-board-version">
            {version ? <><span title="Verze Board Manageru">{version}</span>
              <span className={`badge ${supported ? 'board-version-supported' : 'amber'}`}>{supported ? 'Podporovaná verze' : 'Podpora neověřena'}</span></>
              : <span className={connection.versionLoading ? 'muted' : 'badge amber'}>{versionStatus}</span>}
          </span>}
          {online && status && <span className="board-detection-status" data-tone={status.tone} title={connection.boardStatus}>{status.label}</span>}
        </div>
        <div className="home-board-actions">
          <div className="board-command-buttons" role="group" aria-label="Ovládání detekce Autodarts">
            {([startStop, 'reset', 'calibrate'] as const).map(action => {
              const { label, title, Icon } = BOARD_COMMANDS[action];
              return <button className="ui-button board-command-icon" data-command={action}
                key={action === 'start' || action === 'stop' ? 'start-stop' : action} type="button"
                aria-label={label} title={`${label} — ${title}`} aria-busy={connection.commandPending === action}
                disabled={unavailable || (action === 'calibrate' && isBoardCalibrating(connection.boardStatus))}
                onClick={() => void boardConnection.controlBoard(action)}>
                <Icon size={18} />
              </button>;
            })}
          </div>
          <button type="button" className="disclosure-action" aria-expanded={detailsOpen} aria-controls={detailsId}
            onClick={() => setDetailsOpen(open => !open)}><DisclosureLabel label="Podrobnosti" /></button>
        </div>
      </div>
      {commandMessage && <InlineNotice className="home-notice" tone={connection.commandPending ? 'pending' : commandResult?.error ? 'error' : 'success'}>{commandMessage}</InlineNotice>}
      <div id={detailsId} hidden={!detailsOpen} className="home-panel-details">
        <BoardAutomationControls autoReset={takeoutAutoReset} onAutoReset={setTakeoutAutoResetEnabled}
          autoCalibration={legAutoCalibration} onAutoCalibration={setLegAutoCalibrationEnabled} />
        <div className="status-card home-detail-row">
          <div>
            <dl>
              <dt>Adresa terče</dt><dd><code>{connection.address}</code></dd>
              <dt>Verze Board Manageru</dt><dd>{version ?? (online ? versionStatus : '—')}</dd>
              <dt>Ověřené verze</dt><dd>{VERIFIED_BOARD_VERSIONS.join(' · ')}</dd>
              <dt>Stav detekce</dt><dd>{connection.boardStatus ?? '—'}</dd>
              <dt>Poslední událost</dt><dd>{sinceText(connection.lastMessageAt, now)}</dd>
            </dl>
          </div>
          <AutodartsLogo className={`status-logo ${online ? 'online' : ''}`} />
        </div>
      </div>
    </section>}
    {isTauri() && <HomeCast disabled={update.installing} />}
    <AppUpdatePanel update={update} gameRunning={gameRunning} onSettings={onSettings} />
    </div>
  </div>;
}
