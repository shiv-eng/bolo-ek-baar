// Unit tests for normalisation, numbers, field parsers and intents (milestone M1).
import { describe, it, expect } from 'vitest';
import { normalize } from '../src/nlp/normalize';
import { parseNumber, wordValue, _numberTable } from '../src/nlp/numbers';
import { prepare, parseBp, parseWeight, parseMonth, parseVaccine, parseNextDue, parseDanger, parseVisitType } from '../src/nlp/fields';
import { detectCommand, yesNo } from '../src/nlp/intents';

const TODAY = '2026-11-28';
const last = <T>(a: T[]) => a[a.length - 1];

describe('normalize', () => {
  it('converts Devanagari digits, nukta and chandrabindu', () => {
    expect(normalize('बीपी १२०/८०')).toBe('बीपी 120 / 80');
    expect(normalize('वज़न')).toBe(normalize('वजन'));
    expect(normalize('पाँचवाँ')).toBe(normalize('पांचवां'));
    expect(normalize('7वां')).toBe('7 वां');
  });
  it('joins spelled-out abbreviations and keeps decimals', () => {
    expect(normalize('बी पी 120')).toBe('बीपी 120');
    expect(normalize('वज़न 2.8 किलो।')).toBe('वजन 2.8 किलो');
  });
});

describe('numbers', () => {
  it('every table word maps back to its own value', () => {
    for (const [v, words] of _numberTable) for (const w of words) expect(wordValue(normalize(w)), w).toBe(v);
  });
  it('irregular forms from the PRD', () => {
    const cases: Array<[string, number]> = [
      ['बीस', 20], ['tees', 30], ['chalis', 40], ['pachas', 50], ['baavan', 52], ['bawan', 52], ['baawan', 52],
      ['chhappan', 56], ['chappan', 56], ['iksath', 61], ['ikasath', 61], ['assi', 80], ['aasi', 80],
      ['pachasi', 85], ['pachaasi', 85], ['nabbe', 90], ['अस्सी', 80], ['छप्पन', 56], ['इकसठ', 61],
    ];
    for (const [w, v] of cases) expect(parseNumber(w), w).toBe(v);
  });
  it('compositions with sau', () => {
    expect(parseNumber('ek sau bees')).toBe(120);
    expect(parseNumber('do sau bees')).toBe(220);
    expect(parseNumber('एक सौ तीस')).toBe(130);
    expect(parseNumber('sau')).toBe(100);
    expect(parseNumber('डेढ़ सौ')).toBe(150);
    expect(parseNumber('ढाई')).toBe(2.5);
    expect(parseNumber('120')).toBe(120);
  });
});

describe('field fixtures (PRD 11.1)', () => {
  it('#1 Devanagari digits', () => {
    const t = prepare('रेखा आठवां महीना बीपी 130 बाई 85 वज़न 61 किलो');
    expect(last(parseMonth(t)).value).toBe(8);
    expect(last(parseBp(t))).toMatchObject({ systolic: 130, diastolic: 85 });
    expect(last(parseWeight(t)).value).toBe(61);
    expect(parseDanger(t)).toEqual([]);
  });
  it('#2 Roman Hinglish with number words', () => {
    const t = prepare('rekha aathvan mahina BP ek sau tees by pachasi wajan ikasath kilo');
    expect(last(parseMonth(t)).value).toBe(8);
    expect(last(parseBp(t))).toMatchObject({ systolic: 130, diastolic: 85 });
    expect(last(parseWeight(t)).value).toBe(61);
  });
  it('#3 high bp numbers', () => {
    const t = prepare('रानी नौवां महीना बीपी 150 बाई 100');
    expect(last(parseMonth(t)).value).toBe(9);
    expect(last(parseBp(t))).toMatchObject({ systolic: 150, diastolic: 100 });
  });
  it('#7 last one wins for month', () => {
    expect(last(parseMonth(prepare('आठ महीना नहीं नहीं नौ महीना'))).value).toBe(9);
  });
  it('#9 last one wins for weight', () => {
    const hits = parseWeight(prepare('रेखा वज़न बावन नहीं छप्पन किलो'));
    expect(last(hits).value).toBe(56);
  });
  it('#11 bp with one number', () => {
    expect(last(parseBp(prepare('रेखा बीपी 120')))).toMatchObject({ systolic: 120, diastolic: null });
  });
  it('#12 to #14 next due dates', () => {
    expect(last(parseNextDue(prepare('अगला टीका अगले हफ्ते'), TODAY)).iso).toBe('2026-12-05');
    expect(last(parseNextDue(prepare('अगला टीका परसों'), TODAY)).iso).toBe('2026-11-30');
    expect(last(parseNextDue(prepare('अगला टीका 20 दिसंबर'), TODAY)).iso).toBe('2026-12-20');
  });
  it('other date forms', () => {
    const d = (s: string) => last(parseNextDue(prepare(s), TODAY))?.iso ?? null;
    expect(d('अगला टीका 15 तारीख को')).toBe('2026-12-15');
    expect(d('agla tika pandrah tareekh')).toBe('2026-12-15');
    expect(d('अगला टीका 28 तारीख')).toBe('2026-11-28');
    expect(d('अगला टीका दिसंबर की 20 तारीख')).toBe('2026-12-20');
    expect(d('next december 20')).toBe('2026-12-20');
    expect(d('अगला टीका 20 नवंबर')).toBe('2027-11-20');
    expect(d('अगला टीका कल')).toBe('2026-11-29');
    expect(d('agla tika do hafte baad')).toBe('2026-12-12');
    expect(d('अगला टीका 10 दिन बाद')).toBe('2026-12-08');
    expect(d('अगला टीका कभी')).toBe(null);
    expect(d('टीटी लगा 15 तारीख')).toBe(null); // no "next" keyword
  });
  it('#15 tetanus variants all give Td', () => {
    for (const s of ['tt lag gaya', 'टेटनस लगा', 'टीटी']) expect(parseVaccine(prepare(s)), s).toEqual(['Td']);
  });
  it('#16 and #17 commands', () => {
    expect(detectCommand('पिछली एंट्री हटाओ')).toBe('delete_last');
    expect(detectCommand('रुको')).toBe('stop');
    expect(detectCommand('रेखा के घर गई थी, उसने कहा रुको')).toBe(null);
  });
});

describe('more parsing', () => {
  it('visit type words', () => {
    expect(parseVisitType(prepare('कविता के बच्चे को'))).toEqual(['child']);
    expect(parseVisitType(prepare('meena newborn weight teen kilo'))).toEqual(['newborn']);
  });
  it('danger signs and negation', () => {
    expect(parseDanger(prepare('कविता के बच्चे को तेज़ बुखार है'))).toEqual(['high_fever']);
    expect(parseDanger(prepare('बुखार है'))).toEqual([]);
    expect(parseDanger(prepare('खून आ रहा है'))).toEqual(['bleeding']);
    expect(parseDanger(prepare('खून नहीं आया'))).toEqual([]);
    expect(parseDanger(prepare('बच्चा दूध नहीं पी रहा'))).toEqual(['not_feeding']);
    expect(parseDanger(prepare('pair mein sujan hai'))).toEqual(['swelling']);
    expect(parseDanger(prepare('बुखार तेज है दूध नहीं पीता'))).toEqual(expect.arrayContaining(['high_fever', 'not_feeding']));
  });
  it('bp written with a slash and newborn decimal weight', () => {
    expect(last(parseBp(prepare('bp 120/80')))).toMatchObject({ systolic: 120, diastolic: 80 });
    expect(last(parseWeight(prepare('वज़न 2.8 किलो'))).value).toBe(2.8);
    expect(last(parseWeight(prepare('ढाई किलो'))).value).toBe(2.5);
  });
  it('yes / no', () => {
    expect(yesNo('हाँ')).toBe('yes');
    expect(yesNo('सही है')).toBe('yes');
    expect(yesNo('theek hai')).toBe('yes');
    expect(yesNo('नहीं, वज़न छप्पन किलो')).toBe('no');
    expect(yesNo('जी नहीं')).toBe('no');
    expect(yesNo('रामपुर वाली')).toBe(null);
  });
});
