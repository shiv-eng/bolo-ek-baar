// speechSynthesis wrapper: speak() returns a promise that resolves when speech ends.

export class BrowserTTS {
  private voice: SpeechSynthesisVoice | null = null;
  private loaded = false;
  hasHindiVoice = false;

  get supported() {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  /** Pick a Hindi voice once voices are available (Chrome loads them after `voiceschanged`). */
  async init(): Promise<void> {
    if (!this.supported || this.loaded) return;
    const pick = () => {
      const voices = speechSynthesis.getVoices();
      const hi = voices.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith('hi'));
      const isHiIn = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().replace('_', '-') === 'hi-in';
      this.voice = hi.find((v) => isHiIn(v) && v.localService) ?? hi.find(isHiIn) ?? hi[0] ?? null;
      this.hasHindiVoice = !!this.voice;
      return voices.length > 0;
    };
    if (!pick()) {
      await new Promise<void>((resolve) => {
        const t = setTimeout(resolve, 2500);
        speechSynthesis.addEventListener(
          'voiceschanged',
          () => {
            clearTimeout(t);
            resolve();
          },
          { once: true },
        );
      });
      pick();
    }
    this.loaded = true;
  }

  speak(text: string): Promise<void> {
    if (!this.supported || !this.hasHindiVoice) return Promise.resolve(); // text only
    speechSynthesis.cancel();
    return new Promise<void>((resolve) => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'hi-IN';
      if (this.voice) u.voice = this.voice;
      u.rate = 0.95;
      let done = false;
      // Some Chrome builds never fire `end`; never hang the dialogue on it.
      const guard = setTimeout(() => finish(), Math.max(4000, text.length * 150));
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(guard);
        resolve();
      };
      u.onend = finish;
      u.onerror = finish;
      speechSynthesis.speak(u);
    });
  }

  cancel() {
    if (this.supported) speechSynthesis.cancel();
  }
}
