// The speech layer as an interface, so tests can swap in a fake (PRD 4.2).

export interface SpeechPort {
  listen(opts: { timeoutMs: number }): Promise<ListenResult>;
  speak(text: string): Promise<void>;
  cancel(): void;
}

export type ListenResult =
  | { kind: 'transcript'; text: string; confidence: number | null }
  | { kind: 'silence' } // no-speech
  | { kind: 'error'; code: 'not-allowed' | 'audio-capture' | 'network' | 'unsupported' | 'other' };
