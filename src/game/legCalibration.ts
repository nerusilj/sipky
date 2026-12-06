import { useSyncExternalStore } from 'react';
import { isAutodartsEnabled, isLegAutoCalibrationEnabled } from '../settings.ts';
import { isBoardCalibrating, readBoardStatus } from '../autodarts/boardStatus.ts';
import { boardStateData } from '../autodarts/boardMessages.ts';
import { readBoardFrame } from './boardInput.ts';
import type { GameMode } from './activeGame.ts';

export const LEG_CALIBRATION_TIMEOUT_MS = 30_000;
export interface LegCalibrationSnapshot {
  mode: GameMode; leg: number; phase: 'waiting-empty' | 'sending' | 'calibrating' | 'error'; error?: string;
}
interface PendingLeg {
  view: LegCalibrationSnapshot; resume: () => void; seenCalibrating: boolean; accepted: boolean;
}

// Nezávislá brána mezi legy. HTTP přijetí nestačí: čeká na Calibrating a poté prázdný Throw.
export class LegCalibration {
  private native = false;
  private connected = false;
  private commandBusy = false;
  private ready = false;
  private calibrating = false;
  private send?: () => Promise<void>;
  private pending?: PendingLeg;
  private timer?: ReturnType<typeof setTimeout>;
  private readonly listeners = new Set<() => void>();
  private readonly enabled: () => boolean;
  constructor(enabled: () => boolean) { this.enabled = enabled; }
  configure(native: boolean, send: () => Promise<void>) { this.native = native; this.send = send; }
  get = (): LegCalibrationSnapshot | undefined => this.pending?.view;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  blocked(mode: GameMode) { return this.pending?.view.mode === mode; }
  private publish() { this.listeners.forEach(listener => listener()); }
  syncConnection(connected: boolean, busy: boolean) {
    if (connected !== this.connected) { this.ready = false; this.calibrating = false; }
    this.connected = connected; this.commandBusy = busy;
    if (this.pending && !this.enabled()) { this.skip(); return; }
    if (this.pending && !connected) this.fail(this.pending, 'Terč není připojený. Obnovte spojení nebo pokračujte bez kalibrace.');
    const pending = this.pending;
    queueMicrotask(() => { if (this.pending === pending) this.advance(); });
  }
  observe(payload: unknown) {
    if (!boardStateData(payload)) return;
    const status = readBoardStatus(payload);
    this.calibrating = isBoardCalibrating(status);
    const frame = readBoardFrame(payload);
    this.ready = status?.trim().toLowerCase() === 'throw' && !!frame && !frame.darts.length && !frame.takingOut;
    if (this.pending && this.calibrating) {
      this.pending.seenCalibrating = true;
      if (this.pending.view.phase === 'waiting-empty') {
        this.pending.accepted = true;
        this.pending.view = { ...this.pending.view, phase: 'calibrating' }; this.publish();
      }
    }
    this.advance();
  }
  prepare(mode: GameMode, leg: number, resume: () => void) {
    this.clear();
    if (!this.enabled() || !this.native || !this.send) return;
    this.pending = { view: { mode, leg, phase: this.calibrating ? 'calibrating' : 'waiting-empty' }, resume,
      seenCalibrating: this.calibrating, accepted: this.calibrating };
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
    this.timer = setTimeout(() => this.fail(pending, 'Příprava terče trvá déle než 30 sekund. Zkontrolujte terč a zkuste to znovu, nebo pokračujte bez kalibrace.'), LEG_CALIBRATION_TIMEOUT_MS);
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
    if (pending.view.phase !== 'waiting-empty' || !this.ready || this.commandBusy) return;
    pending.view = { ...pending.view, phase: 'sending' }; this.publish();
    void this.send!().then(() => {
      if (this.pending !== pending || pending.view.phase === 'error') return;
      pending.accepted = true;
      pending.view = { ...pending.view, phase: 'calibrating' }; this.publish(); this.advance();
    }, error => this.fail(pending, typeof error === 'string' ? error : 'Kalibraci terče se nepodařilo spustit.'));
  }
}

export const legCalibration = new LegCalibration(() => isAutodartsEnabled() && isLegAutoCalibrationEnabled());
export const useLegCalibration = () => useSyncExternalStore(legCalibration.subscribe, legCalibration.get);
