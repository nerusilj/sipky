export class WindowCloseGuard {
  private closing = false;
  private running: () => boolean;
  private prompt: (open: boolean) => void;
  private destroy: () => Promise<void>;
  private report: (message: string) => void;
  private pending: () => boolean;
  constructor(running: () => boolean, prompt: (open: boolean) => void,
    destroy: () => Promise<void>, report: (message: string) => void, pending: () => boolean = () => false) {
    this.running = running; this.prompt = prompt; this.destroy = destroy; this.report = report; this.pending = pending;
  }
  request(event: { preventDefault: () => void }): void {
    if (!this.running() && !this.closing && !this.pending()) return;
    event.preventDefault();
    if (!this.closing) { if (this.running()) this.prompt(true); else void this.confirm(); }
  }
  cancel(): void { if (!this.closing) this.prompt(false); }
  async confirm(): Promise<void> {
    if (this.closing) return;
    this.closing = true;
    try { await this.destroy(); }
    catch (error) { this.report(error instanceof Error ? error.message : 'Aplikaci se nepodařilo zavřít. Zkuste to znovu.'); }
    finally { this.closing = false; }
  }
}
