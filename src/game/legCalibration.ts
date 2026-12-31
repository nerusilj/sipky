import { useSyncExternalStore } from 'react';
import { isAutodartsEnabled, isLegAutoCalibrationEnabled } from '../settings.ts';
import { isBoardCalibrating, readBoardStatus } from '../autodarts/boardStatus.ts';
import { boardStateData } from '../autodarts/boardMessages.ts';
import { readBoardFrame } from './boardInput.ts';
import type { GameMode } from './activeGame.ts';

export const LEG_CALIBRATION_TIMEOUT_MS = 30_000;
export type BoardPreparationCommand = 'reset' | 'calibrate';
export interface LegCalibrationSnapshot {
  mode: GameMode; leg: number; phase: 'waiting-empty' | 'resetting' | 'waiting-reset' | 'sending' | 'calibrating' | 'error'; error?: string;
}
interface PendingLeg {
  view: LegCalibrationSnapshot; resume: () => void; seenCalibrating: boolean; accepted: boolean; resetObservation: number;
}

// Nezávislá brána mezi legy: prázdný terč → reset → nový prázdný stav → kalibrace.
// HTTP přijetí kalibrace nestačí: čeká na Calibrating a poté prázdný Throw.
export class LegCalibration {
  private native = false;
  private connected = false;
  private commandBusy = false;
  private ready = false;
  private observation = 0;
  private send?: (action: BoardPreparationCommand) => Promise<void>;
  private pending?: PendingLeg;
  private timer?: ReturnType<typeof setTimeout>;
  private readonly listeners = new Set<() => void>();
  private readonly enabled: () => boolean;
  constructor(enabled: () => boolean) { this.enabled = enabled; }
  configure(native: boolean, send: (action: BoardPreparationCommand) => Promise<void>) { this.native = native; this.send = send; }
  get = (): LegCalibrationSnapshot | undefined => this.pending?.view;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  blocked(mode: GameMode) { return this.pending?.view.mode === mode; }
  private publish() { this.listeners.forEach(listener => listener()); }
  syncConnection(connected: boolean, busy: boolean) {
    if (connected !== this.connected) this.ready = false;
    this.connected = connected; this.commandBusy = busy;
    if (this.pending && !this.enabled()) { this.skip(); return; }
    if (this.pending && !connected) this.fail(this.pending, 'Terč není připojený. Obnovte spojení nebo pokračujte bez kalibrace.');
    const pending = this.pending;
    queueMicrotask(() => { if (this.pending === pending) this.advance(); });
  }
  observe(payload: unknown) {
    if (!boardStateData(payload)) return;
    this.observation++;
    const status = readBoardStatus(payload);
    const frame = readBoardFrame(payload);
    this.ready = status?.trim().toLowerCase() === 'throw' && !!frame && !frame.darts.length && !frame.takingOut;
    if (this.pending && isBoardCalibrating(status) && ['sending', 'calibrating'].includes(this.pending.view.phase)) {
      this.pending.seenCalibrating = true;
    }
    this.advance();
  }
  prepare(mode: GameMode, leg: number, resume: () => void) {
    this.clear();
    if (!this.enabled() || !this.native || !this.send) return;
    this.pending = { view: { mode, leg, phase: 'waiting-empty' }, resume, seenCalibrating: false, accepted: false, resetObservation: this.observation };
    this.armTimeout(this.pending); this.publish();
    // Store nejprve zveřejní nový leg, teprve poté smí brána hru uvolnit.
    const pending = this.pending;
    queueMicrotask(() => { if (this.pending === pending) this.syncConnection(this.connected, this.commandBusy); });
  }
  retry = () => {
    const old = this.pending;
    if (old) this.prepare(old.view.mode, old.view.leg, old.resume);
  };
  skip = () => {
    const old = this.pending;
    if (!old) return;
    this.clear(); old.resume();
  };
  cancel(mode: GameMode) { if (this.blocked(mode)) this.clear(); }
  private clear() {
    clearTimeout(this.timer); this.timer = undefined;
    if (this.pending) { this.pending = undefined; this.publish(); }
  }
  private armTimeout(pending: PendingLeg) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.fail(pending, 'Příprava terče trvá déle než 30 sekund. Zkontrolujte terč a zkuste to znovu, nebo pokračujte bez přípravy.'), LEG_CALIBRATION_TIMEOUT_MS);
  }
  private fail(pending: PendingLeg, error: string) {
    if (this.pending !== pending || pending.view.phase === 'error') return;
    clearTimeout(this.timer); this.timer = undefined;
    pending.view = { ...pending.view, phase: 'error', error }; this.publish();
  }
  private advance() {
    const pending = this.pending;
    if (!pending || pending.view.phase === 'error' || !this.connected) return;
    if (pending.accepted && pending.seenCalibrating && this.ready) { this.skip(); return; }
    if (!this.ready || this.commandBusy) return;
    if (pending.view.phase === 'waiting-empty') this.command(pending, 'reset');
    else if (pending.view.phase === 'waiting-reset' && this.observation > pending.resetObservation) this.command(pending, 'calibrate');
  }
  private canContinue(pending: PendingLeg) {
    return this.pending === pending && pending.view.phase !== 'error';
  }
  private command(pending: PendingLeg, action: BoardPreparationCommand) {
    // Starý Throw dovoluje opakovat odmítnutý reset, ale není potvrzením jeho dokončení.
    // Kalibrace vyžaduje novou zprávu po zahájení tohoto resetu.
    if (action === 'reset') pending.resetObservation = this.observation;
    pending.seenCalibrating = false;
    pending.accepted = false;
    pending.view = { ...pending.view, phase: action === 'reset' ? 'resetting' : 'sending' }; this.publish();
    // Kontrola identity platí i mezi oběma příkazy: zrušená hra nesmí spustit kalibraci.
    void (async () => {
      try {
        if (!this.canContinue(pending)) return;
        await this.send!(action);
        if (!this.canContinue(pending)) return;
        pending.accepted = action === 'calibrate';
        pending.view = { ...pending.view, phase: action === 'reset' ? 'waiting-reset' : 'calibrating' };
        this.publish(); this.advance();
      } catch (error) {
        const detail = typeof error === 'string' ? error : 'Příkaz se nepodařilo odeslat.';
        this.fail(pending, `${action === 'reset' ? 'Reset' : 'Kalibrace'} terče: ${detail}`);
      }
    })();
  }
}

export const legCalibration = new LegCalibration(() => isAutodartsEnabled() && isLegAutoCalibrationEnabled());
export const useLegCalibration = () => useSyncExternalStore(legCalibration.subscribe, legCalibration.get);
