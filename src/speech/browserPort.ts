// SpeechPort backed by the browser's SpeechRecognition and speechSynthesis.
import type { SpeechPort, ListenResult } from './port';
import { BrowserSTT } from './stt';
import { BrowserTTS } from './tts';

export class BrowserSpeechPort implements SpeechPort {
  readonly stt = new BrowserSTT();
  readonly tts = new BrowserTTS();

  listen(opts: { timeoutMs: number }): Promise<ListenResult> {
    this.tts.cancel(); // half-duplex: never listen while speaking
    return this.stt.listen(opts);
  }

  speak(text: string): Promise<void> {
    this.stt.cancel(); // stop recognition before speaking
    return this.tts.speak(text);
  }

  cancel() {
    this.stt.cancel();
    this.tts.cancel();
  }
}
