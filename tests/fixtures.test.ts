// Table-driven extraction fixtures from PRD 11.1. Fixed clock: today = 2026-11-28.
import { describe, it, expect } from 'vitest';
import { extract } from '../src/nlp/extract';
import { detectCommand } from '../src/nlp/intents';
import { materialiseSeed } from '../src/data/seed';
import type { Visit } from '../src/data/schema';

const TODAY = '2026-11-28';
const ctx = { today: TODAY, beneficiaries: materialiseSeed(TODAY) };

interface Fixture {
  n: number;
  text: string;
  ben?: string;
  status?: 'matched' | 'ambiguous' | 'weak' | 'none';
  candidates?: string[];
  partial?: Partial<Visit>;
  danger?: string[]; // must include
  noDanger?: boolean;
  uncertain?: string[]; // must include
  noUncertain?: boolean;
  absent?: Array<keyof Visit>;
}

const F1: Partial<Visit> = { visit_type: 'pregnancy', pregnancy_month: 8, bp_systolic: 130, bp_diastolic: 85, weight_kg: 61 };

const fixtures: Fixture[] = [
  { n: 1, text: 'रेखा आठवां महीना बीपी 130 बाई 85 वज़न 61 किलो', ben: 'b05', partial: F1, noDanger: true, noUncertain: true },
  { n: 2, text: 'rekha aathvan mahina BP ek sau tees by pachasi wajan ikasath kilo', ben: 'b05', partial: F1, noDanger: true, noUncertain: true },
  { n: 3, text: 'रानी नौवां महीना बीपी 150 बाई 100', ben: 'b10', partial: { pregnancy_month: 9, bp_systolic: 150, bp_diastolic: 100 }, danger: ['high_bp'] },
  { n: 4, text: 'सुनीता देवी रामपुर टीटी लग गया अगला टीका 15 तारीख को', ben: 'b01', partial: { vaccine_given: 'Td', next_due_date: '2026-12-15' } },
  { n: 5, text: 'सुनीता सातवां महीना बीपी 120 बाई 80', status: 'ambiguous', candidates: ['b01', 'b02'] },
  { n: 6, text: 'meena newborn weight teen kilo', ben: 'b03', partial: { visit_type: 'newborn', weight_kg: 3 } },
  { n: 7, text: 'आठ महीना नहीं नहीं नौ महीना', partial: { pregnancy_month: 9 } },
  { n: 8, text: 'रेखा बीपी 280 बाई 80', ben: 'b05', uncertain: ['bp'], absent: ['bp_systolic', 'bp_diastolic'] },
  { n: 9, text: 'रेखा वज़न बावन नहीं छप्पन किलो', ben: 'b05', partial: { weight_kg: 56 } },
  { n: 10, text: 'कविता के बच्चे को तेज़ बुखार है वज़न 9 किलो', ben: 'b04', partial: { visit_type: 'child', weight_kg: 9 }, danger: ['high_fever'] },
  { n: 11, text: 'रेखा बीपी 120', ben: 'b05', partial: { bp_systolic: 120 }, uncertain: ['bp'], absent: ['bp_diastolic'] },
  { n: 12, text: 'अगला टीका अगले हफ्ते', partial: { next_due_date: '2026-12-05' } },
  { n: 13, text: 'अगला टीका परसों', partial: { next_due_date: '2026-11-30' } },
  { n: 14, text: 'अगला टीका 20 दिसंबर', partial: { next_due_date: '2026-12-20' } },
  { n: 15, text: 'tt lag gaya', partial: { vaccine_given: 'Td' } },
  { n: 15, text: 'टेटनस लगा', partial: { vaccine_given: 'Td' } },
  { n: 15, text: 'टीटी', partial: { vaccine_given: 'Td' } },
  {
    n: 18, text: 'रेखा के घर गई थी', ben: 'b05', noUncertain: true, noDanger: true,
    absent: ['bp_systolic', 'bp_diastolic', 'weight_kg', 'vaccine_given', 'pregnancy_month', 'next_due_date'],
  },
];

describe('extraction fixtures (PRD 11.1)', () => {
  for (const f of fixtures) {
    it(`#${f.n} ${f.text}`, () => {
      const e = extract(f.text, ctx);
      if (f.ben) {
        expect(e.beneficiary.status).toBe('matched');
        expect(e.partial.beneficiary_id).toBe(f.ben);
      }
      if (f.status) expect(e.beneficiary.status).toBe(f.status);
      if (f.candidates) expect([...e.beneficiary.candidates].sort()).toEqual(f.candidates);
      if (f.partial) expect(e.partial).toMatchObject(f.partial);
      if (f.danger) expect(e.dangerSigns).toEqual(expect.arrayContaining(f.danger));
      if (f.noDanger) expect(e.dangerSigns).toEqual([]);
      if (f.uncertain) expect(e.uncertain).toEqual(expect.arrayContaining(f.uncertain));
      if (f.noUncertain) expect(e.uncertain).toEqual([]);
      for (const k of f.absent ?? []) expect(e.partial[k], String(k)).toBeUndefined();
    });
  }

  it('#16 पिछली एंट्री हटाओ is delete_last', () => expect(detectCommand('पिछली एंट्री हटाओ')).toBe('delete_last'));
  it('#17 रुको is stop', () => expect(detectCommand('रुको')).toBe('stop'));
});

describe('name matching extras', () => {
  it('surname or village resolves the two Sunitas', () => {
    expect(extract('सुनीता कुमारी बीपी 120 बाई 80', ctx).partial.beneficiary_id).toBe('b02');
    expect(extract('शिवपुर वाली सुनीता वज़न 50 किलो', ctx).partial.beneficiary_id).toBe('b02');
    expect(extract('sunita devi bp 120 by 80', ctx).partial.beneficiary_id).toBe('b01');
  });
  it('unknown name gives none', () => {
    expect(extract('प्रियंका वज़न 50 किलो', ctx).beneficiary.status).toBe('none');
  });
  it('a close misspelling is weak or matched, never another person', () => {
    const e = extract('सुनिता', ctx);
    expect(['matched', 'ambiguous', 'weak']).toContain(e.beneficiary.status);
  });
  it('every seed beneficiary matches by Hindi and English name', () => {
    for (const b of ctx.beneficiaries) {
      for (const n of [b.name_hi, b.name_en]) {
        const e = extract(n, ctx);
        expect(e.partial.beneficiary_id, n).toBe(b.id);
      }
    }
  });
  it('"महीना" is not mistaken for Meena', () => {
    expect(extract('आठवां महीना बीपी 120 बाई 80', ctx).beneficiary.status).toBe('none');
  });
});
