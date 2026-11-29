// Dialogue scenarios (PRD 11.2) with a fake SpeechPort. Fixed clock: today = 2026-11-28.
import { describe, it, expect } from 'vitest';
import { Driver, type VisitStore } from '../src/engine/driver';
import type { SpeechPort, ListenResult } from '../src/speech/port';
import { materialiseSeed } from '../src/data/seed';
import type { Visit } from '../src/data/schema';
import { say } from '../src/i18n/hi';
import type { Action } from '../src/engine/state';

const TODAY = '2026-11-28';

/** Scripted user: each listen() returns the next scripted result. */
class FakePort implements SpeechPort {
  spoken: string[] = [];
  private queue: ListenResult[];
  onExhausted: () => void = () => {};
  constructor(script: Array<string | ListenResult>) {
    this.queue = script.map((x) => (typeof x === 'string' ? { kind: 'transcript', text: x, confidence: 0.9 } : x));
  }
  async speak(text: string) {
    this.spoken.push(text);
  }
  listen(): Promise<ListenResult> {
    const r = this.queue.shift();
    if (r) return Promise.resolve(r);
    // Script finished: the user walks away. Never resolve, so the dialogue just pauses here.
    this.onExhausted();
    return new Promise(() => {});
  }
  cancel() {}
}

class MemStore implements VisitStore {
  visits: Visit[] = [];
  async save(v: Visit) {
    const i = this.visits.findIndex((x) => x.id === v.id);
    if (i >= 0) this.visits[i] = v;
    else this.visits.push(v);
  }
  async deleteLast() {
    const lastV = this.lastSaved();
    if (lastV) this.visits = this.visits.filter((v) => v !== lastV);
  }
  async discard(id: string) {
    this.visits = this.visits.filter((v) => v.id !== id);
  }
  lastSaved() {
    const saved = this.visits.filter((v) => v.status === 'saved');
    return saved[saved.length - 1];
  }
}

let clock = 1_000_000;

async function runScript(script: Array<string | ListenResult>, store = new MemStore()) {
  const port = new FakePort(script);
  const actions: Action[] = [];
  const driver = new Driver({
    port,
    store,
    beneficiaries: () => materialiseSeed(TODAY),
    today: () => TODAY,
    now: () => (clock += 1000),
    gapMs: 0,
    onAction: (a) => actions.push(a),
  });
  // Resolves when the engine goes idle or the script runs out, whichever comes first.
  const finished = new Promise<void>((resolve) => {
    port.onExhausted = resolve;
    const orig = driver['opts'].onAction;
    driver['opts'].onAction = (a: Action) => {
      orig?.(a);
      if (a.type === 'idle') resolve();
      if (a.type === 'listen' && driver.inputMode === 'type') setTimeout(resolve, 0);
    };
  });
  void driver.dispatch({ type: 'start' });
  await finished;
  await new Promise((r) => setTimeout(r, 0));
  return { port, store, driver, actions };
}

const saved = (s: MemStore) => s.visits.filter((v) => v.status === 'saved');
const drafts = (s: MemStore) => s.visits.filter((v) => v.status === 'draft');

describe('dialogue scenarios (PRD 11.2)', () => {
  it('1. happy path: report, read-back, yes, saved', async () => {
    const { port, store } = await runScript(['रेखा आठवां महीना बीपी 130 बाई 85 वज़न 61 किलो', 'हाँ']);
    expect(port.spoken[0]).toBe(say.open);
    expect(port.spoken).toContain('रेखा सिंह, आठवां महीना, बीपी 130 बाई 85, वज़न 61 किलो। सही है?');
    expect(port.spoken.at(-1)).toBe(say.saved);
    const v = saved(store);
    expect(v).toHaveLength(1);
    expect(v[0]).toMatchObject({
      beneficiary_id: 'b05', visit_type: 'pregnancy', confirmed: true, status: 'saved', bp_systolic: 130, bp_diastolic: 85,
      weight_kg: 61, pregnancy_month: 8, visit_date: TODAY, corrections: 0, turns: 2,
    });
    expect(v[0].duration_ms).toBeGreaterThan(0);
  });

  it('2. missing field: asks for a measurement, then reads back', async () => {
    const { port, store } = await runScript(['रेखा के घर गई थी', 'वज़न बावन किलो', 'हाँ']);
    expect(port.spoken[1]).toBe(say.ask_measurement);
    expect(port.spoken[2]).toBe('रेखा सिंह, वज़न 52 किलो। सही है?');
    expect(saved(store)[0]).toMatchObject({ beneficiary_id: 'b05', weight_kg: 52 });
  });

  it('3. correction: reads back only the changed field, then saves with corrections = 1', async () => {
    const { port, store } = await runScript(['रेखा के घर गई थी', 'वज़न बावन किलो', 'नहीं, वज़न छप्पन किलो', 'हाँ']);
    expect(port.spoken).toContain('वज़न 56 किलो। सही है?');
    expect(saved(store)[0]).toMatchObject({ weight_kg: 56, corrections: 1, confirmed: true });
  });

  it('3b. "no" without fields asks what was wrong', async () => {
    const { port, store } = await runScript(['रेखा वज़न 52 किलो', 'नहीं', 'वज़न 56 किलो', 'हाँ']);
    expect(port.spoken).toContain(say.ask_what_wrong);
    expect(saved(store)[0]).toMatchObject({ weight_kg: 56, corrections: 1 });
  });

  it('4. disambiguation: two Sunitas, resolved by village', async () => {
    const { port, store } = await runScript(['सुनीता सातवां महीना बीपी 120 बाई 80', 'रामपुर वाली', 'हाँ']);
    expect(port.spoken[1]).toBe('सुनीता देवी रामपुर वाली या सुनीता कुमारी शिवपुर वाली?');
    expect(saved(store)[0]).toMatchObject({ beneficiary_id: 'b01', pregnancy_month: 7, bp_systolic: 120 });
  });

  it('4b. disambiguation by ordinal and by surname', async () => {
    const a = await runScript(['सुनीता वज़न 50 किलो', 'दूसरी', 'हाँ']);
    expect(saved(a.store)[0].beneficiary_id).toBe('b02');
    const b = await runScript(['सुनीता वज़न 50 किलो', 'देवी', 'हाँ']);
    expect(saved(b.store)[0].beneficiary_id).toBe('b01');
  });

  it('5. out-of-range: confirm_value, "no", asks for the value again', async () => {
    const { port, store } = await runScript(['रेखा बीपी 280 बाई 80', 'नहीं', '180 बाई 80', 'हाँ']);
    expect(port.spoken[1]).toBe('बीपी 280 बाई 80 बोला? सही है?');
    expect(port.spoken[2]).toBe(say.ask_bp);
    expect(saved(store)[0]).toMatchObject({ bp_systolic: 180, bp_diastolic: 80 });
  });

  it('5b. an unusual value confirmed with "yes" is kept as said', async () => {
    const { store } = await runScript(['रेखा वज़न 150 किलो', 'हाँ', 'हाँ']);
    expect(saved(store)[0]).toMatchObject({ weight_kg: 150 });
  });

  it('6. danger: banner and alert come before the read-back', async () => {
    const { port, actions, store } = await runScript(['रानी नौवां महीना बीपी 150 बाई 100', 'हाँ']);
    const bannerIdx = actions.findIndex((a) => a.type === 'banner');
    const readbackIdx = actions.findIndex((a) => a.type === 'say' && a.text.startsWith('रानी कुमारी'));
    expect(bannerIdx).toBeGreaterThan(-1);
    expect(bannerIdx).toBeLessThan(readbackIdx);
    expect(port.spoken.indexOf(say.danger_bp)).toBeGreaterThan(-1);
    expect(port.spoken.indexOf(say.danger_bp)).toBeLessThan(port.spoken.findIndex((t) => t.startsWith('रानी कुमारी')));
    expect(saved(store)[0].danger_signs).toContain('high_bp');
  });

  it('6b. danger word: fever alert', async () => {
    const { port, store } = await runScript(['कविता के बच्चे को तेज़ बुखार है वज़न 9 किलो', 'हाँ']);
    expect(port.spoken).toContain(say.danger_sign);
    expect(saved(store)[0]).toMatchObject({ visit_type: 'child', danger_signs: ['high_fever'] });
  });

  it('7. noise ladder: three empty transcripts give noise_1, noise_2, then a saved draft', async () => {
    const empty = { kind: 'transcript', text: '', confidence: null } as const;
    const { port, store } = await runScript([empty, empty, empty]);
    expect(port.spoken).toContain(say.noise_1);
    expect(port.spoken).toContain(say.noise_2);
    expect(port.spoken.at(-1)).toBe(say.draft_saved);
    expect(drafts(store)).toHaveLength(1);
    expect(saved(store)).toHaveLength(0);
  });

  it('7b. low confidence counts as noise; confidence 0 means unknown, not low', async () => {
    const low = await runScript([{ kind: 'transcript', text: 'रेखा', confidence: 0.2 }]);
    expect(low.port.spoken[1]).toBe(say.noise_1);
    const zero = await runScript([{ kind: 'transcript', text: 'रेखा वज़न 52 किलो', confidence: 0 }, 'हाँ']);
    expect(saved(zero.store)).toHaveLength(1);
  });

  it('8. silence: nudge, then a saved draft', async () => {
    const { port, store } = await runScript([{ kind: 'silence' }, { kind: 'silence' }]);
    expect(port.spoken[1]).toBe(say.nudge);
    expect(port.spoken.at(-1)).toBe(say.draft_saved);
    expect(drafts(store)).toHaveLength(1);
  });

  it('9. never save unconfirmed', async () => {
    const scripts: Array<Array<string | ListenResult>> = [
      ['रेखा आठवां महीना बीपी 130 बाई 85 वज़न 61 किलो', 'नहीं'],
      ['रेखा आठवां महीना बीपी 130 बाई 85 वज़न 61 किलो', 'पता नहीं', { kind: 'silence' }, { kind: 'silence' }],
      ['रेखा आठवां महीना बीपी 130 बाई 85 वज़न 61 किलो', 'रुको'],
      ['रेखा आठवां महीना बीपी 130 बाई 85 वज़न 61 किलो', 'रहने दो'],
      ['रेखा बीपी 280 बाई 80', 'हाँ'], // this "yes" confirms the value, not the entry
      ['सुनीता वज़न 50 किलो', 'हाँ'], // "yes" to a two-way choice picks nobody
      ['रेखा', 'हाँ', 'हाँ'],
      [{ kind: 'error', code: 'other' }, { kind: 'error', code: 'other' }],
    ];
    for (const sc of scripts) {
      const { store } = await runScript(sc);
      expect(saved(store), JSON.stringify(sc)).toHaveLength(0);
      for (const v of store.visits) expect(v.confirmed).toBe(false);
    }
  });

  it('10. delete last: "yes" removes the last saved entry, "no" keeps it', async () => {
    const store = new MemStore();
    await runScript(['रेखा वज़न 52 किलो', 'हाँ'], store);
    await runScript(['रानी वज़न 60 किलो', 'हाँ'], store);
    expect(saved(store)).toHaveLength(2);

    const keep = await runScript(['पिछली एंट्री हटाओ', 'नहीं'], store);
    expect(keep.port.spoken).toContain(say.delete_ask);
    expect(saved(store)).toHaveLength(2);

    const del = await runScript(['पिछली एंट्री हटाओ', 'हाँ'], store);
    expect(del.port.spoken).toContain(say.deleted);
    expect(saved(store).map((v) => v.beneficiary_id)).toEqual(['b05']);
  });
});

describe('more engine behaviour', () => {
  it('one bp number: asks for the second number', async () => {
    const { port, store } = await runScript(['रेखा बीपी 120', '80', 'हाँ']);
    expect(port.spoken[1]).toBe(say.ask_bp_second);
    expect(saved(store)[0]).toMatchObject({ bp_systolic: 120, bp_diastolic: 80 });
  });

  it('vaccine without next date: asks once', async () => {
    const { port, store } = await runScript(['सुनीता देवी टीटी लग गया', 'परसों', 'हाँ']);
    expect(port.spoken[1]).toBe(say.ask_next_date);
    expect(saved(store)[0]).toMatchObject({ vaccine_given: 'Td', next_due_date: '2026-11-30' });
  });

  it('vaccine with next date in the same sentence reads it back', async () => {
    const { port } = await runScript(['सुनीता देवी रामपुर टीटी लग गया अगला टीका 15 तारीख को', 'हाँ']);
    expect(port.spoken[1]).toBe('सुनीता देवी, टीटी लगा, अगला टीका 15 दिसंबर। सही है?');
  });

  it('unknown name: name_none twice, then a draft', async () => {
    const { port, store } = await runScript(['वज़न 50 किलो', 'प्रियंका', 'प्रियंका', 'प्रियंका']);
    expect(port.spoken[1]).toBe(say.ask_name);
    expect(port.spoken.filter((t) => t === say.name_none)).toHaveLength(2);
    expect(port.spoken.at(-1)).toBe(say.draft_saved);
    expect(drafts(store)).toHaveLength(1);
    expect(drafts(store)[0].weight_kg).toBe(50);
  });

  it('mic denied switches to typed input and continues the same entry', async () => {
    const { port, driver } = await runScript([{ kind: 'error', code: 'not-allowed' }]);
    expect(port.spoken).toContain(say.mic_denied);
    expect(driver.inputMode).toBe('type');
    expect(driver.status).toBe('waiting_typed');
    await driver.submitTyped('rekha bp 120 by 80');
    expect(port.spoken.at(-1)).toBe('रेखा सिंह, बीपी 120 बाई 80। सही है?');
  });

  it('network error offers typing', async () => {
    const { port, driver } = await runScript([{ kind: 'error', code: 'network' }]);
    expect(port.spoken).toContain(say.offline_type);
    expect(driver.inputMode).toBe('type');
  });

  it('service error: one silent retry, then service_error, and the draft is kept', async () => {
    const { port, store } = await runScript(['रेखा', { kind: 'error', code: 'other' }, { kind: 'error', code: 'other' }]);
    expect(port.spoken.at(-1)).toBe(say.service_error);
    expect(drafts(store)).toHaveLength(1);
  });

  it('repeat command says the last prompt again', async () => {
    const { port } = await runScript(['रेखा के घर गई थी', 'दोबारा बोलिए']);
    expect(port.spoken.slice(-2)).toEqual([say.ask_measurement, say.ask_measurement]);
  });

  it('Roman Hinglish end to end', async () => {
    const { store } = await runScript(['rekha aathvan mahina BP ek sau tees by pachasi wajan ikasath kilo', 'haan']);
    expect(saved(store)[0]).toMatchObject({ beneficiary_id: 'b05', bp_systolic: 130, bp_diastolic: 85, weight_kg: 61 });
  });

  it('typed text with no entry open starts a new entry', async () => {
    const store = new MemStore();
    const port = new FakePort([]);
    const driver = new Driver({ port, store, beneficiaries: () => materialiseSeed(TODAY), today: () => TODAY, now: () => (clock += 1000), gapMs: 0 });
    driver.setInputMode('type');
    await driver.submitTyped('rekha wajan 52 kilo');
    expect(port.spoken.at(-1)).toBe('रेखा सिंह, वज़न 52 किलो। सही है?');
    await driver.submitTyped('haan');
    expect(saved(store)).toHaveLength(1);
  });
});

describe('English captions', () => {
  it('every spoken line in the main flows carries an English caption', async () => {
    const scripts: Array<Array<string | ListenResult>> = [
      ['रेखा आठवां महीना बीपी 130 बाई 85 वज़न 61 किलो', 'नहीं, वज़न छप्पन किलो', 'हाँ'],
      ['रानी नौवां महीना बीपी 150 बाई 100', 'हाँ'],
      ['सुनीता सातवां महीना बीपी 120 बाई 80', 'रामपुर वाली', 'हाँ'],
      ['रेखा बीपी 280 बाई 80', 'नहीं', '180 बाई 80', 'हाँ'],
      ['सुनीता देवी टीटी लग गया', 'परसों', 'हाँ'],
      ['रेखा के घर गई थी', 'दोबारा बोलिए', 'वज़न 52 किलो', 'नहीं', 'हाँ'],
      [{ kind: 'transcript', text: '', confidence: null }, { kind: 'transcript', text: '', confidence: null }, { kind: 'silence' }, { kind: 'silence' }],
    ];
    for (const sc of scripts) {
      const { actions } = await runScript(sc);
      for (const a of actions) {
        if (a.type === 'say') expect(a.en, a.text).toBeTruthy();
        if (a.type === 'banner') expect(a.en, a.text).toBeTruthy();
      }
    }
  });

  it('the read-back caption uses the English name', async () => {
    const { actions } = await runScript(['रेखा आठवां महीना बीपी 130 बाई 85 वज़न 61 किलो']);
    const rb = actions.find((a) => a.type === 'say' && a.text.startsWith('रेखा सिंह'));
    expect(rb && rb.type === 'say' && rb.en).toBe('Rekha Singh, 8th month, BP 130/85, weight 61 kg. Is that right?');
  });
});
