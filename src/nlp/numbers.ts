// Hindi number words (Devanagari and Roman) to numbers (PRD 6.2).
import { normalize, romanSkeleton, isDevanagari } from './normalize';

// [value, Devanagari spellings..., Roman spellings...]. Roman entries are compared by skeleton.
const TABLE: Array<[number, string[]]> = [
  [0, ['शून्य', 'जीरो', 'shunya', 'zero']],
  [1, ['एक', 'ek']],
  [2, ['दो', 'do']],
  [3, ['तीन', 'teen', 'tin']],
  [4, ['चार', 'chaar', 'char']],
  [5, ['पांच', 'पाँच', 'paanch', 'panch']],
  [6, ['छह', 'छः', 'छे', 'छै', 'chhah', 'chhe', 'chah', 'che', 'chhai']],
  [7, ['सात', 'saat']],
  [8, ['आठ', 'aath']],
  [9, ['नौ', 'nau', 'nao']],
  [10, ['दस', 'das']],
  [11, ['ग्यारह', 'ग्यारा', 'gyarah', 'gyara', 'gyaarah']],
  [12, ['बारह', 'बारा', 'barah', 'bara', 'baarah']],
  [13, ['तेरह', 'तेरा', 'terah', 'tera']],
  [14, ['चौदह', 'चौदा', 'chaudah', 'chauda']],
  [15, ['पंद्रह', 'पन्द्रह', 'पंद्रा', 'pandrah', 'pandra']],
  [16, ['सोलह', 'सोला', 'solah', 'sola']],
  [17, ['सत्रह', 'सतरह', 'सत्रा', 'satrah', 'satra']],
  [18, ['अठारह', 'अठारा', 'atharah', 'athara', 'athaarah']],
  [19, ['उन्नीस', 'unnees', 'unnis', 'unis']],
  [20, ['बीस', 'bees', 'bis']],
  [21, ['इक्कीस', 'ikkees', 'ikkis']],
  [22, ['बाईस', 'baees', 'bais', 'baais']],
  [23, ['तेईस', 'teis', 'teyis', 'teees']],
  [24, ['चौबीस', 'chaubees', 'chaubis']],
  [25, ['पच्चीस', 'pachchees', 'pachees', 'pachis', 'pacchis']],
  [26, ['छब्बीस', 'chhabbees', 'chhabbis', 'chabbis']],
  [27, ['सत्ताईस', 'sattaees', 'sattais', 'sataees']],
  [28, ['अट्ठाईस', 'अठाईस', 'atthaees', 'atthais', 'athais', 'athaees']],
  [29, ['उनतीस', 'untees', 'untis']],
  [30, ['तीस', 'tees', 'tis']],
  [31, ['इकतीस', 'iktees', 'iktis', 'ikattis']],
  [32, ['बत्तीस', 'battees', 'battis', 'batis']],
  [33, ['तैंतीस', 'taintees', 'taintis', 'tentis']],
  [34, ['चौंतीस', 'chauntees', 'chauntis', 'chontis']],
  [35, ['पैंतीस', 'paintees', 'paintis', 'pentis']],
  [36, ['छत्तीस', 'chhattees', 'chhattis', 'chattis']],
  [37, ['सैंतीस', 'saintees', 'saintis', 'sentis']],
  [38, ['अड़तीस', 'adtees', 'adtis', 'artees', 'artis']],
  [39, ['उनतालीस', 'untalees', 'untalis']],
  [40, ['चालीस', 'chalis', 'chaalis', 'chalees', 'chaalees']],
  [41, ['इकतालीस', 'iktalees', 'iktalis']],
  [42, ['बयालीस', 'bayalees', 'bayalis', 'byalis']],
  [43, ['तैंतालीस', 'taintalees', 'taintalis', 'tentalis']],
  [44, ['चवालीस', 'चौवालीस', 'chavalees', 'chawalis', 'chauvalis']],
  [45, ['पैंतालीस', 'paintalees', 'paintalis', 'pentalis']],
  [46, ['छियालीस', 'chhiyalees', 'chhiyalis', 'chiyalis']],
  [47, ['सैंतालीस', 'saintalees', 'saintalis', 'sentalis']],
  [48, ['अड़तालीस', 'adtalees', 'adtalis', 'artalis']],
  [49, ['उनचास', 'unchaas', 'unchas']],
  [50, ['पचास', 'pachas', 'pachaas']],
  [51, ['इक्यावन', 'ikyavan', 'ikyawan', 'ikyaavan']],
  [52, ['बावन', 'baavan', 'bawan', 'baawan', 'bavan']],
  [53, ['तिरेपन', 'तिरपन', 'tirepan', 'tirpan']],
  [54, ['चौवन', 'chauvan', 'chauwan', 'chovan']],
  [55, ['पचपन', 'pachpan']],
  [56, ['छप्पन', 'chhappan', 'chappan']],
  [57, ['सत्तावन', 'sattavan', 'sattawan']],
  [58, ['अट्ठावन', 'अठावन', 'atthavan', 'athavan', 'athawan']],
  [59, ['उनसठ', 'unsath']],
  [60, ['साठ', 'saath']],
  [61, ['इकसठ', 'iksath', 'ikasath']],
  [62, ['बासठ', 'baasath', 'basath']],
  [63, ['तिरसठ', 'tirsath']],
  [64, ['चौंसठ', 'chaunsath', 'chonsath']],
  [65, ['पैंसठ', 'painsath', 'pensath']],
  [66, ['छियासठ', 'chhiyasath', 'chiyasath']],
  [67, ['सड़सठ', 'sadsath', 'sarsath']],
  [68, ['अड़सठ', 'adsath', 'arsath']],
  [69, ['उनहत्तर', 'unhattar']],
  [70, ['सत्तर', 'sattar']],
  [71, ['इकहत्तर', 'ikhattar', 'ikahattar']],
  [72, ['बहत्तर', 'bahattar']],
  [73, ['तिहत्तर', 'tihattar']],
  [74, ['चौहत्तर', 'chauhattar']],
  [75, ['पचहत्तर', 'pachhattar', 'pachahattar']],
  [76, ['छिहत्तर', 'chhihattar', 'chihattar']],
  [77, ['सतहत्तर', 'sathattar', 'satahattar']],
  [78, ['अठहत्तर', 'athhattar', 'athahattar']],
  [79, ['उन्यासी', 'उनासी', 'unyasi', 'unasi']],
  [80, ['अस्सी', 'assi', 'aasi']],
  [81, ['इक्यासी', 'ikyasi']],
  [82, ['बयासी', 'bayasi']],
  [83, ['तिरासी', 'tirasi']],
  [84, ['चौरासी', 'chaurasi']],
  [85, ['पचासी', 'pachasi', 'pachaasi']],
  [86, ['छियासी', 'chhiyasi', 'chiyasi']],
  [87, ['सत्तासी', 'sattasi']],
  [88, ['अट्ठासी', 'atthasi', 'athasi']],
  [89, ['नवासी', 'navasi', 'nawasi']],
  [90, ['नब्बे', 'nabbe']],
  [91, ['इक्यानवे', 'ikyanve', 'ikyanave']],
  [92, ['बानवे', 'baanve', 'banve']],
  [93, ['तिरानवे', 'tiranve']],
  [94, ['चौरानवे', 'chauranve']],
  [95, ['पंचानवे', 'panchanve']],
  [96, ['छियानवे', 'chhiyanve', 'chiyanve']],
  [97, ['सत्तानवे', 'sattanve']],
  [98, ['अट्ठानवे', 'atthanve', 'athanve']],
  [99, ['निन्यानवे', 'ninyanve']],
];

const HUNDRED = ['सौ', 'sau', 'so'];
const HALF_WORDS: Array<[number, string[]]> = [
  [1.5, ['डेढ़', 'dedh', 'derh']],
  [2.5, ['ढाई', 'dhai', 'dhaai']],
];
const SADHE = ['साढ़े', 'sadhe', 'saadhe', 'sarhe'];

const devMap = new Map<string, number>();
const romanMap = new Map<string, number>();
for (const [value, words] of TABLE) {
  for (const w of words) {
    if (isDevanagari(w)) devMap.set(normalize(w), value);
    else romanMap.set(romanSkeleton(w), value);
  }
}
const devHundred = new Set(HUNDRED.filter(isDevanagari).map(normalize));
const romHundred = new Set(HUNDRED.filter((w) => !isDevanagari(w)).map(romanSkeleton));
const sadheSet = new Set(SADHE.map((w) => (isDevanagari(w) ? normalize(w) : romanSkeleton(w))));
const halfMap = new Map<string, number>();
for (const [v, ws] of HALF_WORDS) for (const w of ws) halfMap.set(isDevanagari(w) ? normalize(w) : romanSkeleton(w), v);

const key = (tok: string) => (isDevanagari(tok) ? tok : romanSkeleton(tok));

/** A single number word (0..99) or digit string, or null. Expects a normalised token. */
export function wordValue(tok: string): number | null {
  if (/^\d+(\.\d+)?$/.test(tok)) return Number(tok);
  if (isDevanagari(tok)) return devMap.get(tok) ?? null;
  // Very short Roman tokens are only numbers when they are exactly in the table.
  return romanMap.get(romanSkeleton(tok)) ?? null;
}

const isHundred = (tok: string) => (isDevanagari(tok) ? devHundred.has(tok) : romHundred.has(romanSkeleton(tok)));

export interface NumberSpan {
  value: number;
  start: number; // token index
  end: number; // exclusive
  fromDigits: boolean;
}

/**
 * Read a number starting at token i. Handles "ek sau bees" (120), "sau bees", "do sau",
 * "डेढ़ सौ" (150), "ढाई" (2.5), "साढ़े तीन" (3.5) and digit strings.
 */
export function readNumber(toks: string[], i: number): NumberSpan | null {
  const t = toks[i];
  if (t === undefined) return null;
  const fromDigits = /^\d/.test(t);

  // "साढ़े तीन" = 3.5
  if (sadheSet.has(key(t))) {
    const n = toks[i + 1] !== undefined ? wordValue(toks[i + 1]) : null;
    if (n !== null && n < 100) return { value: n + 0.5, start: i, end: i + 2, fromDigits: false };
    return null;
  }

  const half = halfMap.get(key(t));
  if (half !== undefined) {
    if (toks[i + 1] !== undefined && isHundred(toks[i + 1])) {
      return { value: half * 100, start: i, end: i + 2, fromDigits: false };
    }
    return { value: half, start: i, end: i + 1, fromDigits: false };
  }

  if (isHundred(t)) {
    // "sau bees" = 120, bare "sau" = 100. Only Devanagari सौ or Roman "sau" (not "so").
    if (!isDevanagari(t) && t !== 'sau') return null;
    const rest = toks[i + 1] !== undefined ? wordValue(toks[i + 1]) : null;
    if (rest !== null && rest < 100 && Number.isInteger(rest)) {
      return { value: 100 + rest, start: i, end: i + 2, fromDigits: false };
    }
    return { value: 100, start: i, end: i + 1, fromDigits: false };
  }

  const v = wordValue(t);
  if (v === null) return null;

  // "<1..9> sau <0..99>"
  if (v >= 1 && v <= 9 && Number.isInteger(v) && toks[i + 1] !== undefined && isHundred(toks[i + 1])) {
    const rest = toks[i + 2] !== undefined ? wordValue(toks[i + 2]) : null;
    if (rest !== null && rest < 100 && Number.isInteger(rest)) {
      return { value: v * 100 + rest, start: i, end: i + 3, fromDigits: false };
    }
    return { value: v * 100, start: i, end: i + 2, fromDigits: false };
  }
  return { value: v, start: i, end: i + 1, fromDigits };
}

/** Parse a whole phrase that is only a number ("ek sau bees", "120"), else null. */
export function parseNumber(text: string): number | null {
  const toks = normalize(text).split(' ').filter(Boolean);
  if (toks.length === 0) return null;
  const span = readNumber(toks, 0);
  return span && span.end === toks.length ? span.value : null;
}

/** Exposed for tests: every table entry must map back to its own value. */
export const _numberTable = TABLE;
