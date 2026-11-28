// Field parsers: bp, weight, month, vaccine, visit type, dates, danger signs (PRD 6.3, 6.4, 6.6).
import { normalize, romanSkeleton, isDevanagari } from './normalize';
import { readNumber } from './numbers';
import { months, ordinalWords } from '../i18n/hi';
import type { DangerSign, VisitType } from '../data/schema';

export interface Tok {
  t: string; // normalised token text (for numbers: the original first token)
  n?: number; // numeric value if this token is a number span
  digits?: boolean;
}

// ---------- lexicons ----------
const set = (words: string[]) => new Set(words.map((w) => normalize(w)));

export const LEX = {
  neg: set(['नहीं', 'नही', 'ना', 'गलत', 'nahi', 'nahin', 'nai', 'na', 'galat']),
  bpKw: set(['बीपी', 'bp', 'बिपि', 'बीपि']),
  bpSep: set(['बाई', 'बाय', 'by', 'bye', 'upon', 'ऊपर', 'upar', 'over', '/', 'बटा', 'bata', 'batta', 'पर', 'par']),
  kg: set(['किलो', 'kilo', 'kg', 'kgs', 'केजी', 'किलोग्राम', 'kilogram', 'kilos', 'किग्रा']),
  weightKw: set(['वजन', 'वज़न', 'wajan', 'vajan', 'wazan', 'vazan', 'wajn', 'weight', 'वेट', 'wt']),
  monthKw: set(['महीना', 'महीने', 'महिना', 'महिने', 'माह', 'mahina', 'mahine', 'maheena', 'mahena', 'month', 'months']),
  ordSuffix: set(['वां', 'वा', 'वें', 'वे', 'th', 'st', 'nd', 'rd', 'va', 'van', 've']),
  after: set(['बाद', 'baad', 'bad', 'में', 'mein', 'me', 'after', 'later']),
  before: set(['पहले', 'pehle', 'pahle', 'ago']),
  fill: set([
    'था', 'थी', 'थे', 'है', 'हैं', 'का', 'की', 'के', 'करीब', 'लगभग', 'तो', 'आया', 'आई', 'निकला', 'रहा', 'रही', 'जी', 'कितना', 'हुआ',
    'tha', 'thi', 'the', 'hai', 'ka', 'ki', 'ke', 'kareeb', 'karib', 'lagbhag', 'to', 'aaya', 'aya', 'raha', 'rahi', 'ji', 'is', 'was', 'about', 'hua',
  ]),
  nextKw: set(['अगला', 'अगली', 'अगले', 'agla', 'agli', 'agle', 'next']),
  tareekh: set(['तारीख', 'तारीक', 'तरीख', 'tarikh', 'tareekh', 'tarik', 'tareek', 'tarekh', 'date']),
  kal: set(['कल', 'kal', 'tomorrow']),
  parson: set(['परसों', 'परसो', 'parson', 'parso', 'parsoan', 'parsho']),
  week: set(['हफ्ते', 'हफ्ता', 'हफ़्ते', 'हफ़्ता', 'सप्ताह', 'hafte', 'hafta', 'haftey', 'week', 'weeks']),
  day: set(['दिन', 'din', 'day', 'days']),
};

const VACCINES: Array<[string, string[]]> = [
  ['Td', ['टीटी', 'टेटनस', 'टिटनेस', 'टेटनेस', 'टीडी', 'tt', 'td', 'tetanus', 'titnes']],
  ['BCG', ['बीसीजी', 'bcg']],
  ['OPV', ['ओपीवी', 'पोलियो', 'opv', 'polio']],
  ['Penta', ['पेंटा', 'पेंटावैलेंट', 'penta', 'pentavalent']],
  ['MR', ['एमआर', 'खसरा', 'mr', 'measles', 'khasra']],
  ['HepB', ['हेपेटाइटिस', 'हेपेटाइटिस', 'hepb', 'hepatitis']],
];
const vaccineMap = new Map<string, string>();
for (const [k, ws] of VACCINES) for (const w of ws) vaccineMap.set(normalize(w), k);

const VISIT_TYPES: Array<[VisitType, string[]]> = [
  ['pregnancy', ['गर्भवती', 'गर्भवति', 'प्रेग्नेंट', 'pregnant', 'pregnancy', 'garbhvati', 'garbhwati']],
  ['newborn', ['नवजात', 'न्यूबॉर्न', 'newborn', 'navjat', 'navjaat', 'nawjat']],
  ['child', ['बच्चा', 'बच्चे', 'बच्ची', 'बच्चों', 'bachcha', 'bachche', 'bacha', 'bache', 'bachchi', 'child', 'baby']],
];
const visitTypeMap = new Map<string, VisitType>();
for (const [k, ws] of VISIT_TYPES) for (const w of ws) visitTypeMap.set(normalize(w), k);

const ordMap = new Map<string, number>();
for (const [n, ws] of ordinalWords) {
  for (const w of ws) ordMap.set(isDevanagari(w) ? normalize(w) : romanSkeleton(w), n);
}
const ordinalOf = (t: string) => ordMap.get(isDevanagari(t) ? t : romanSkeleton(t));

const monthMap = new Map<string, number>();
months.forEach((ws, i) => ws.forEach((w) => monthMap.set(normalize(w), i)));

/** All lexicon words, used by name matching to skip non-name tokens. */
export function lexiconWords(): Set<string> {
  const all = new Set<string>();
  for (const s of Object.values(LEX)) s.forEach((w) => all.add(w));
  vaccineMap.forEach((_, w) => all.add(w));
  visitTypeMap.forEach((_, w) => all.add(w));
  ordMap.forEach((_, w) => all.add(w));
  monthMap.forEach((_, w) => all.add(w));
  return all;
}

// ---------- tokenising with numbers ----------

/** Turn normalised tokens into Tok[], merging multi-word numbers into one token. */
export function numberize(toks: string[]): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < toks.length) {
    const span = readNumber(toks, i);
    if (span) {
      out.push({ t: toks.slice(span.start, span.end).join(' '), n: span.value, digits: span.fromDigits });
      i = span.end;
    } else {
      out.push({ t: toks[i] });
      i++;
    }
  }
  return out;
}

const isNum = (k: Tok | undefined): k is Tok & { n: number } => k !== undefined && k.n !== undefined;

/**
 * "Last one wins" inside one utterance (PRD 6.8): "<A> [unit] नहीं [नहीं] <B>" drops A.
 * "आठ महीना नहीं नहीं नौ महीना" -> "नौ महीना"; "बावन नहीं छप्पन किलो" -> "छप्पन किलो".
 */
export function applyInlineCorrections(toks: Tok[]): Tok[] {
  const out = [...toks];
  let i = 0;
  while (i < out.length) {
    if (!LEX.neg.has(out[i].t) || isNum(out[i])) {
      i++;
      continue;
    }
    let j = i;
    while (j < out.length && LEX.neg.has(out[j].t)) j++;
    const after = out[j];
    if (!isNum(after)) {
      i = j;
      continue;
    }
    let from = -1;
    if (isNum(out[i - 1])) from = i - 1;
    else if (i >= 2 && isNum(out[i - 2]) && !isNum(out[i - 1])) from = i - 2;
    if (from >= 0) {
      out.splice(from, j - from);
      i = from;
    } else {
      i = j;
    }
  }
  return out;
}

export function prepare(text: string): Tok[] {
  const toks = normalize(text).split(' ').filter(Boolean);
  return applyInlineCorrections(numberize(toks));
}

// Skip up to `max` filler tokens starting at i; return the index of the first non-filler.
function skipFill(toks: Tok[], i: number, max = 2): number {
  let k = i;
  while (k < toks.length && k - i < max && !isNum(toks[k]) && LEX.fill.has(toks[k].t)) k++;
  return k;
}

// ---------- field parsers. Each returns every hit in order; callers take the last. ----------

export interface BpHit {
  systolic: number;
  diastolic: number | null;
  pos: number;
}

export function parseBp(toks: Tok[], opts: { bareNumbers?: boolean } = {}): BpHit[] {
  const hits: BpHit[] = [];
  const used = new Set<number>();
  // a) <n> SEP <n>
  for (let i = 0; i + 2 < toks.length; i++) {
    if (isNum(toks[i]) && LEX.bpSep.has(toks[i + 1].t) && isNum(toks[i + 2])) {
      // "पर" and "par" are common words; only accept them right after a bp keyword.
      const sep = toks[i + 1].t;
      if ((sep === 'पर' || sep === 'par') && !(i > 0 && LEX.bpKw.has(toks[i - 1].t))) continue;
      hits.push({ systolic: toks[i].n!, diastolic: toks[i + 2].n!, pos: i });
      used.add(i).add(i + 2);
    }
  }
  // b) BP [fill] <n> [<n>]
  for (let i = 0; i < toks.length; i++) {
    if (!LEX.bpKw.has(toks[i].t)) continue;
    const k = skipFill(toks, i + 1);
    if (!isNum(toks[k]) || used.has(k)) continue;
    // "बीपी 120 80" (recogniser dropped "by")
    if (isNum(toks[k + 1]) && !isUnitAt(toks, k + 2)) {
      hits.push({ systolic: toks[k].n, diastolic: toks[k + 1].n!, pos: k });
      used.add(k).add(k + 1);
    } else if (!isUnitAt(toks, k + 1)) {
      hits.push({ systolic: toks[k].n, diastolic: null, pos: k });
      used.add(k);
    }
  }
  // c) In answer to a bp question, two bare numbers are a reading.
  if (opts.bareNumbers && hits.length === 0) {
    const nums = toks.map((t, i) => [t, i] as const).filter(([t, i]) => isNum(t) && !isUnitAt(toks, i + 1));
    if (nums.length >= 2) hits.push({ systolic: nums[0][0].n!, diastolic: nums[1][0].n!, pos: nums[0][1] });
  }
  return hits.sort((a, b) => a.pos - b.pos);
}

function isUnitAt(toks: Tok[], i: number) {
  const t = toks[i]?.t;
  return t !== undefined && (LEX.kg.has(t) || LEX.monthKw.has(t) || LEX.ordSuffix.has(t) || LEX.day.has(t) || LEX.week.has(t) || LEX.tareekh.has(t));
}

export interface NumHit {
  value: number;
  pos: number;
}

export function parseWeight(toks: Tok[], opts: { bareNumber?: boolean } = {}): NumHit[] {
  const hits: NumHit[] = [];
  for (let i = 0; i < toks.length; i++) {
    // <n> किलो
    if (isNum(toks[i]) && toks[i + 1] && LEX.kg.has(toks[i + 1].t)) hits.push({ value: toks[i].n!, pos: i });
    // वज़न [fill] <n>   (not when the number is followed by a bp separator)
    if (LEX.weightKw.has(toks[i].t)) {
      const k = skipFill(toks, i + 1);
      if (isNum(toks[k]) && !(toks[k + 1] && LEX.bpSep.has(toks[k + 1].t))) hits.push({ value: toks[k].n, pos: k });
    }
  }
  if (opts.bareNumber && hits.length === 0) {
    const nums = toks.map((t, i) => [t, i] as const).filter(([t]) => isNum(t));
    if (nums.length === 1) hits.push({ value: nums[0][0].n!, pos: nums[0][1] });
  }
  // The same number found by two patterns counts once.
  return dedupe(hits);
}

function dedupe(hits: NumHit[]): NumHit[] {
  const seen = new Set<number>();
  return hits
    .sort((a, b) => a.pos - b.pos)
    .filter((h) => (seen.has(h.pos) ? false : (seen.add(h.pos), true)));
}

export function parseMonth(toks: Tok[], opts: { bareNumber?: boolean } = {}): NumHit[] {
  const hits: NumHit[] = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    const val = isNum(t) ? t.n : ordinalOf(t.t);
    if (val !== undefined) {
      let k = i + 1;
      if (toks[k] && LEX.ordSuffix.has(toks[k].t)) k++;
      if (toks[k] && LEX.monthKw.has(toks[k].t)) {
        // "दो महीने बाद" is a date, not a pregnancy month.
        const nx = toks[k + 1]?.t;
        if (!(nx && (LEX.after.has(nx) || LEX.before.has(nx)))) hits.push({ value: val, pos: i });
        continue;
      }
    }
    // महीना <n>
    if (LEX.monthKw.has(t.t) && isNum(toks[i + 1]) && !isUnitAt(toks, i + 2)) {
      hits.push({ value: toks[i + 1].n!, pos: i + 1 });
    }
  }
  if (opts.bareNumber && hits.length === 0) {
    for (let i = 0; i < toks.length; i++) {
      const v = isNum(toks[i]) ? toks[i].n : ordinalOf(toks[i].t);
      if (v !== undefined) hits.push({ value: v, pos: i });
    }
  }
  return dedupe(hits);
}

export function parseVaccine(toks: Tok[]): string[] {
  return toks.map((t) => vaccineMap.get(t.t)).filter((v): v is string => v !== undefined);
}

export function parseVisitType(toks: Tok[]): VisitType[] {
  return toks.map((t) => visitTypeMap.get(t.t)).filter((v): v is VisitType => v !== undefined);
}

// ---------- dates (PRD 6.4) ----------

export function addDays(iso: string, n: number): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const daysIn = (y: number, m0: number) => new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate();
const iso = (y: number, m0: number, d: number) =>
  `${y}-${String(m0 + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

/** The next occurrence of day-of-month `day`, on or after today. */
export function nextDayOfMonth(today: string, day: number): string | null {
  if (day < 1 || day > 31 || !Number.isInteger(day)) return null;
  let [y, m] = today.split('-').map(Number);
  let m0 = m - 1;
  const d0 = Number(today.slice(8, 10));
  if (day < d0) m0++;
  for (let tries = 0; tries < 12; tries++, m0++) {
    if (m0 > 11) {
      m0 = 0;
      y++;
    }
    if (day <= daysIn(y, m0)) return iso(y, m0, day);
  }
  return null;
}

/** A fixed day and month; this year if not passed, else next year. */
export function dayMonth(today: string, day: number, m0: number): string | null {
  if (day < 1 || !Number.isInteger(day)) return null;
  let y = Number(today.slice(0, 4));
  if (day > daysIn(y, m0) && !(m0 === 1 && day === 29)) return null;
  let cand = iso(y, m0, day);
  if (cand < today) cand = iso(++y, m0, day);
  if (day > daysIn(y, m0)) return null;
  return cand;
}

export interface DateHit {
  iso: string;
  pos: number;
  end: number;
}

/** Try to read a date starting at token i. */
export function dateAt(toks: Tok[], i: number, today: string): DateHit | null {
  const t = toks[i];
  if (!t) return null;
  const nx = toks[i + 1];
  if (LEX.kal.has(t.t)) return { iso: addDays(today, 1), pos: i, end: i + 1 };
  if (LEX.parson.has(t.t)) return { iso: addDays(today, 2), pos: i, end: i + 1 };
  if (LEX.nextKw.has(t.t) && nx && LEX.week.has(nx.t)) return { iso: addDays(today, 7), pos: i, end: i + 2 };
  if (isNum(t)) {
    const n = t.n;
    if (nx && LEX.tareekh.has(nx.t)) {
      const d = nextDayOfMonth(today, n);
      return d ? { iso: d, pos: i, end: i + 2 } : null;
    }
    if (nx && monthMap.has(nx.t)) {
      const d = dayMonth(today, n, monthMap.get(nx.t)!);
      return d ? { iso: d, pos: i, end: i + 2 } : null;
    }
    if (nx && LEX.week.has(nx.t) && Number.isInteger(n) && n > 0) {
      const end = toks[i + 2] && LEX.after.has(toks[i + 2].t) ? i + 3 : i + 2;
      return { iso: addDays(today, 7 * n), pos: i, end };
    }
    if (nx && LEX.day.has(nx.t) && Number.isInteger(n) && n > 0) {
      const end = toks[i + 2] && LEX.after.has(toks[i + 2].t) ? i + 3 : i + 2;
      return { iso: addDays(today, n), pos: i, end };
    }
  }
  // "दिसंबर [की] 20 [तारीख]"
  if (monthMap.has(t.t)) {
    let k = i + 1;
    if (toks[k] && (toks[k].t === 'की' || toks[k].t === 'ki' || toks[k].t === 'को')) k++;
    if (isNum(toks[k])) {
      const d = dayMonth(today, toks[k].n!, monthMap.get(t.t)!);
      if (!d) return null;
      let end = k + 1;
      if (toks[end] && LEX.tareekh.has(toks[end].t)) end++;
      return { iso: d, pos: i, end };
    }
  }
  return null;
}

/** Every date in toks from index `from`. */
export function parseDates(toks: Tok[], today: string, from = 0): DateHit[] {
  const hits: DateHit[] = [];
  for (let i = from; i < toks.length; i++) {
    const h = dateAt(toks, i, today);
    if (h) {
      hits.push(h);
      i = h.end - 1;
    }
  }
  return hits;
}

/** next_due_date: dates after "अगला / agla / next" (or anywhere, when answering that question). */
export function parseNextDue(toks: Tok[], today: string, opts: { anywhere?: boolean } = {}): DateHit[] {
  if (opts.anywhere) return parseDates(toks, today, 0);
  const kw = toks.findIndex((t) => LEX.nextKw.has(t.t));
  if (kw < 0) return [];
  return parseDates(toks, today, kw);
}

// ---------- danger signs (PRD 6.6) ----------

const DANGER_WORDS: Array<[DangerSign, string[]]> = [
  ['bleeding', ['खून', 'ब्लीडिंग', 'रक्तस्राव', 'khoon', 'khun', 'bleeding']],
  ['swelling', ['सूजन', 'सुजन', 'sujan', 'soojan', 'swelling']],
  ['fits', ['दौरा', 'दौरे', 'झटके', 'झटका', 'फिट', 'फिट्स', 'daura', 'daure', 'jhatke', 'jhatka', 'fits', 'fit']],
  ['unconscious', ['बेहोश', 'बेहोशी', 'behosh', 'behoshi', 'unconscious']],
];
const dangerMap = new Map<string, DangerSign>();
for (const [k, ws] of DANGER_WORDS) for (const w of ws) dangerMap.set(normalize(w), k);

const FEVER = set(['बुखार', 'बुख़ार', 'ताप', 'ज्वर', 'bukhar', 'bukhaar', 'taap', 'tap', 'jwar', 'fever']);
const HIGH = set(['तेज', 'तेज़', 'tez', 'tej', 'high', 'बहुत']);
const MILK = set(['दूध', 'doodh', 'dudh', 'feed', 'feeding']);
const DRINK = set(['पी', 'पीता', 'पीती', 'पीत', 'pi', 'pee', 'peeta', 'pita', 'peeti', 'piti', 'le', 'ले', 'leta', 'लेता', 'kar', 'कर']);
const DANGER_FILL = set(['है', 'हैं', 'था', 'थी', 'आया', 'आई', 'हुआ', 'हुई', 'हो', 'रहा', 'रही', 'आ', 'hai', 'tha', 'thi', 'aaya', 'aya', 'hua', 'ho', 'raha', 'rahi', 'aa']);

/** Is the phrase ending at index `end` (exclusive) followed by a negation? "खून नहीं आया" */
function negatedAfter(toks: Tok[], end: number): boolean {
  let k = end;
  while (k < toks.length && k - end < 2 && DANGER_FILL.has(toks[k].t)) k++;
  return toks[k] !== undefined && LEX.neg.has(toks[k].t);
}

export function parseDanger(toks: Tok[]): DangerSign[] {
  const found = new Set<DangerSign>();
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i].t;
    const sign = dangerMap.get(t);
    if (sign && !negatedAfter(toks, i + 1)) found.add(sign);
    // तेज़ बुखार / बुखार तेज
    if (FEVER.has(t)) {
      const highBefore = (toks[i - 1] && HIGH.has(toks[i - 1].t)) || (toks[i - 2] && HIGH.has(toks[i - 2].t));
      const highAfter = toks[i + 1] && HIGH.has(toks[i + 1].t);
      const end = highAfter ? i + 2 : i + 1;
      if ((highBefore || highAfter) && !negatedAfter(toks, end)) found.add('high_fever');
    }
    // दूध नहीं पी रहा / doodh nahi pi raha
    if (MILK.has(t)) {
      const window = toks.slice(i + 1, i + 4).map((x) => x.t);
      const negIdx = window.findIndex((w) => LEX.neg.has(w));
      if (negIdx >= 0 && window.slice(negIdx + 1).some((w) => DRINK.has(w))) found.add('not_feeding');
    }
  }
  return [...found];
}
