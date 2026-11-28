// SpeechRecognition wrapper (events, errors, timers).
// In Chrome, audio goes to the browser vendor's speech service, so this needs a network.
import type { ListenResult } from './port';

// The Web Speech API is not in TypeScript's DOM types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Rec = any;

function ctor(): (new () => Rec) | null {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = globalThis as any;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const sttSupported = () => ctor() !== null;

export class BrowserSTT {
  private rec: Rec | null = null;
  private settle: ((r: ListenResult) => void) | null = null;
  /** Called with partial text while she is speaking. */
  onInterim: (text: string) => void = () => {};

  listen({ timeoutMs }: { timeoutMs: number }): Promise<ListenResult> {
    this.cancel();
    const C = ctor();
    if (!C) return Promise.resolve({ kind: 'error', code: 'unsupported' });
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return Promise.resolve({ kind: 'error', code: 'network' });
    }
    return new Promise<ListenResult>((resolve) => {
      const rec: Rec = new C();
      this.rec = rec;
      rec.lang = 'hi-IN';
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;

      let finalText = '';
      let confidence: number | null = null;
      let gotSpeech = false;
      let done = false;

      const finish = (r: ListenResult) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        this.settle = null;
        if (this.rec === rec) this.rec = null;
        try {
          rec.abort();
        } catch {
          /* already stopped */
        }
        resolve(r);
      };
      this.settle = finish;

      // No result within the timeout counts as silence. If she is mid-sentence, let it finish.
      const timer = setTimeout(() => {
        if (gotSpeech) {
          try {
            rec.stop();
          } catch {
            finish({ kind: 'silence' });
          }
        } else finish({ kind: 'silence' });
      }, timeoutMs);

      rec.onspeechstart = () => {
        gotSpeech = true;
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      rec.onresult = (ev: any) => {
        let interim = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const res = ev.results[i];
          if (res.isFinal) {
            finalText += res[0].transcript;
            confidence = typeof res[0].confidence === 'number' ? res[0].confidence : null;
          } else interim += res[0].transcript;
        }
        gotSpeech = true;
        this.onInterim((finalText + ' ' + interim).trim());
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      rec.onerror = (ev: any) => {
        const e = String(ev.error);
        if (e === 'no-speech') finish({ kind: 'silence' });
        else if (e === 'not-allowed' || e === 'service-not-allowed') finish({ kind: 'error', code: 'not-allowed' });
        else if (e === 'audio-capture') finish({ kind: 'error', code: 'audio-capture' });
        else if (e === 'network') finish({ kind: 'error', code: 'network' });
        else if (e === 'aborted') finish({ kind: 'silence' });
        else finish({ kind: 'error', code: 'other' });
      };
      rec.onend = () => {
        if (finalText.trim()) finish({ kind: 'transcript', text: finalText.trim(), confidence });
        // Sound but no words: treat as unclear audio (noise), not silence.
        else if (gotSpeech) finish({ kind: 'transcript', text: '', confidence: null });
        else finish({ kind: 'silence' });
      };
      try {
        rec.start();
      } catch {
        finish({ kind: 'error', code: 'other' });
      }
    });
  }

  /** Stop listening now. A pending listen() resolves as silence; the driver ignores it. */
  cancel() {
    const s = this.settle;
    if (s) s({ kind: 'silence' });
    if (this.rec) {
      try {
        this.rec.abort();
      } catch {
        /* ignore */
      }
      this.rec = null;
    }
  }
}
