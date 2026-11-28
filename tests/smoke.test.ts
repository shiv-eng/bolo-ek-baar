import { describe, it, expect } from 'vitest';
import { say } from '../src/i18n/hi';

describe('strings', () => {
  it('spoken replies stay under 15 words', () => {
    for (const [k, v] of Object.entries(say)) {
      expect(v.split(/\s+/).length, k).toBeLessThan(15);
    }
  });
});
