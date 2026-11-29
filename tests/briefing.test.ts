// Briefing, drafts on page hide, and register stats. Fixed clock: today = 2026-11-28.
import { describe, it, expect } from 'vitest';
import { dueList, briefingLines } from '../src/engine/briefing';
import { materialiseSeed } from '../src/data/seed';
import { turn, initialState } from '../src/engine/engine';
import { say } from '../src/i18n/hi';
import type { Visit } from '../src/data/schema';

const TODAY = '2026-11-28';
const bens = materialiseSeed(TODAY);
const ctx = { today: TODAY, now: 5_000, beneficiaries: bens };

const visit = (id: string, beneficiary_id: string, visit_date: string, status: 'saved' | 'draft' = 'saved'): Visit => ({
  id, beneficiary_id, beneficiary_name_hi: '', village_hi: '', visit_type: 'pregnancy', pregnancy_month: null, bp_systolic: null,
  bp_diastolic: null, weight_kg: 50, vaccine_given: null, next_due_date: null, danger_signs: [], visit_date, confirmed: status === 'saved',
  status, created_at: '', duration_ms: 1000, turns: 1, corrections: 0, transcripts: [],
});

describe('briefing', () => {
  it('lists due today and overdue from the seed', () => {
    const items = dueList(bens, [], TODAY);
    const today = items.filter((i) => !i.overdue).map((i) => i.beneficiary.id);
    const overdue = items.filter((i) => i.overdue).map((i) => i.beneficiary.id);
    expect(today.sort()).toEqual(['b01', 'b03', 'b04', 'b10']);
    expect(overdue).toEqual(['b09']);
  });

  it('a saved visit on or after the due date clears the item; a draft does not', () => {
    expect(dueList(bens, [visit('1', 'b01', TODAY)], TODAY).some((i) => i.beneficiary.id === 'b01')).toBe(false);
    expect(dueList(bens, [visit('2', 'b01', TODAY, 'draft')], TODAY).some((i) => i.beneficiary.id === 'b01')).toBe(true);
  });

  it('reads "आज n घर" then each house, then overdue lines', () => {
    const lines = briefingLines(dueList(bens, [], TODAY));
    expect(lines[0]).toBe('आज 4 घर:');
    expect(lines).toContain('सुनीता देवी, रामपुर, टीटी का टीका।');
    expect(lines.at(-1)).toBe('सावित्री देवी का ओपीवी का टीका बाकी है।');
  });

  it('nothing due', () => {
    expect(briefingLines([])).toEqual([say.briefing_none]);
  });
});

describe('page hidden mid-entry', () => {
  it('saves a draft, keeps the dialogue, and never marks it confirmed', () => {
    let s = turn(initialState(), { type: 'start' }, ctx).state;
    s = turn(s, { type: 'transcript', text: 'रेखा वज़न 52 किलो', confidence: 0.9 }, ctx).state;
    const r = turn(s, { type: 'page_hidden' }, ctx);
    const save = r.actions.find((a) => a.type === 'save');
    expect(save && save.type === 'save' && save.visit).toMatchObject({ status: 'draft', confirmed: false, weight_kg: 52 });
    expect(r.state.expectation).toEqual({ kind: 'confirm' });
    expect(r.state.phase).toBe('active');
  });

  it('a resumed draft continues where it stopped and keeps its id', () => {
    let s = turn(initialState(), { type: 'start' }, ctx).state;
    s = turn(s, { type: 'transcript', text: 'रेखा के घर गई थी', confidence: 0.9 }, ctx).state;
    const hidden = turn(s, { type: 'page_hidden' }, ctx);
    const draft = hidden.actions.find((a) => a.type === 'save');
    if (!draft || draft.type !== 'save') throw new Error('no draft');
    const r = turn(initialState(), { type: 'resume', draft: draft.visit }, ctx);
    expect(r.actions).toContainEqual(expect.objectContaining({ type: 'say', text: say.ask_measurement, en: 'What was the BP or weight?' }));
    const yes1 = turn(r.state, { type: 'transcript', text: 'वज़न 52 किलो', confidence: 0.9 }, ctx);
    const yes2 = turn(yes1.state, { type: 'transcript', text: 'हाँ', confidence: 0.9 }, ctx);
    const saved = yes2.actions.find((a) => a.type === 'save');
    expect(saved && saved.type === 'save' && saved.visit).toMatchObject({ id: draft.visit.id, status: 'saved', confirmed: true, weight_kg: 52 });
  });

  it('nothing to save when no field was heard', () => {
    const s = turn(initialState(), { type: 'start' }, ctx).state;
    expect(turn(s, { type: 'page_hidden' }, ctx).actions).toEqual([]);
  });
});

describe('commands only at the start', () => {
  it('"बस" inside a report does not stop the entry', () => {
    let s = turn(initialState(), { type: 'start' }, ctx).state;
    const r = turn(s, { type: 'transcript', text: 'रेखा बस स्टैंड के पास रहती है वज़न 52 किलो', confidence: 0.9 }, ctx);
    s = r.state;
    expect(s.phase).toBe('active');
    expect(s.draft.weight_kg).toBe(52);
  });
});
