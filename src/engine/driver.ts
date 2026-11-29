// Runs engine actions against a SpeechPort and a store. Used by the UI and by tests.
// Half-duplex rule: never listen while speaking. Speech finishes, we wait a short gap, then listen.
import { turn, initialState, type Action, type EngineInput, type EngineState } from './engine';
import type { Expectation } from './state';
import type { SpeechPort, ListenResult } from '../speech/port';
import type { Beneficiary, Visit } from '../data/schema';

export interface VisitStore {
  save(v: Visit): Promise<void>;
  deleteLast(): Promise<void>;
  discard(id: string): Promise<void>;
  lastSaved(): Visit | undefined;
}

export interface DriverOptions {
  port: SpeechPort;
  store: VisitStore;
  beneficiaries: () => Beneficiary[];
  today: () => string;
  now?: () => number;
  /** Gap between the end of speech and the start of listening. */
  gapMs?: number;
  listenTimeoutMs?: number;
  onChange?: (d: Driver) => void;
  onAction?: (a: Action) => void;
}

export type DriverStatus = 'idle' | 'speaking' | 'listening' | 'waiting_typed' | 'thinking' | 'paused';

const sleep = (ms: number) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());

export class Driver {
  state: EngineState = initialState();
  status: DriverStatus = 'idle';
  inputMode: 'voice' | 'type' = 'voice';
  lastSaid = '';
  lastSaidEn = '';
  banner: { level: 'danger' | 'info'; text: string; en?: string } | null = null;
  private epoch = 0;
  private opts: DriverOptions;

  constructor(opts: DriverOptions) {
    this.opts = opts;
  }

  private changed() {
    this.opts.onChange?.(this);
  }

  /** Interrupt whatever is running (speech or listening). */
  interrupt() {
    this.epoch++;
    this.opts.port.cancel();
    // Nothing is speaking or listening any more; an open entry is now paused.
    this.status = this.state.phase === 'active' ? 'paused' : 'idle';
    this.changed();
  }

  /** Stop speaking/listening but keep the entry open, so it can continue later. */
  pause() {
    this.interrupt();
  }

  /** Continue a paused entry: say the last question again and listen. */
  async resume() {
    await this.command('repeat');
  }

  async dispatch(input: EngineInput): Promise<void> {
    const myEpoch = ++this.epoch;
    const ctx = {
      today: this.opts.today(),
      now: (this.opts.now ?? Date.now)(),
      beneficiaries: this.opts.beneficiaries(),
      lastVisit: this.opts.store.lastSaved(),
    };
    const wasIdle = this.state.phase === 'idle';
    const { state, actions } = turn(this.state, input, ctx);
    if (wasIdle && state.phase === 'active') this.banner = null; // a new entry starts clean
    this.state = state;
    this.status = 'thinking';
    this.changed();
    for (const a of actions) {
      if (this.epoch !== myEpoch) return;
      await this.run(a, myEpoch);
    }
  }

  /** Page hidden or closing: save a draft without interrupting the dialogue. Never saves as confirmed. */
  async pageHidden(): Promise<void> {
    const { state, actions } = turn(this.state, { type: 'page_hidden' }, {
      today: this.opts.today(),
      now: (this.opts.now ?? Date.now)(),
      beneficiaries: this.opts.beneficiaries(),
      lastVisit: this.opts.store.lastSaved(),
    });
    this.state = state;
    for (const a of actions) if (a.type === 'save') await this.opts.store.save(a.visit);
  }

  setInputMode(mode: 'voice' | 'type') {
    this.inputMode = mode;
    this.changed();
  }

  private async run(a: Action, myEpoch: number): Promise<void> {
    this.opts.onAction?.(a);
    switch (a.type) {
      case 'say':
        this.lastSaid = a.text;
        this.lastSaidEn = a.en ?? '';
        this.status = 'speaking';
        this.changed();
        await this.opts.port.speak(a.text);
        return;
      case 'banner':
        this.banner = { level: a.level, text: a.text, en: a.en };
        this.changed();
        return;
      case 'save':
        await this.opts.store.save(a.visit);
        return;
      case 'discard':
        if (this.state.draftId) await this.opts.store.discard(this.state.draftId);
        return;
      case 'delete_last':
        await this.opts.store.deleteLast();
        return;
      case 'input_mode':
        this.inputMode = a.mode;
        this.changed();
        return;
      case 'idle':
        this.status = 'idle';
        this.changed();
        return;
      case 'listen':
        await this.listen(a.expect, myEpoch);
        return;
    }
  }

  private async listen(_expect: Expectation, myEpoch: number) {
    if (this.inputMode === 'type') {
      this.status = 'waiting_typed';
      this.changed();
      return; // typed text arrives through submitTyped()
    }
    await sleep(this.opts.gapMs ?? 300);
    if (this.epoch !== myEpoch) return;
    this.status = 'listening';
    this.changed();
    const r: ListenResult = await this.opts.port.listen({ timeoutMs: this.opts.listenTimeoutMs ?? 8000 });
    if (this.epoch !== myEpoch) return;
    await this.dispatch(toInput(r));
  }

  /** Typed fallback: same engine, text instead of speech. */
  async submitTyped(text: string) {
    this.interrupt();
    await this.dispatch({ type: 'transcript', text, confidence: null });
  }

  async command(command: 'stop' | 'repeat' | 'cancel' | 'delete_last') {
    this.interrupt();
    await this.dispatch({ type: 'command', command });
  }
}

export function toInput(r: ListenResult): EngineInput {
  if (r.kind === 'transcript') return { type: 'transcript', text: r.text, confidence: r.confidence };
  if (r.kind === 'silence') return { type: 'silence' };
  return { type: 'error', code: r.code };
}
