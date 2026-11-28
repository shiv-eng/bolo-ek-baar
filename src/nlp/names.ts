// Transliteration and beneficiary matching (PRD 6.5).
import { normalize, romanSkeleton, isDevanagari } from './normalize';
import { lexiconWords } from './fields';
import { choiceOrdinals } from '../i18n/hi';
import type { Beneficiary } from '../data/schema';

const VOWELS: Record<string, string> = {
  'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ii', 'उ': 'u', 'ऊ': 'uu', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऋ': 'ri', 'ऍ': 'e', 'ऑ': 'o',
};
const MATRAS: Record<string, string> = {
  'ा': 'aa', 'ि': 'i', 'ी': 'ii', 'ु': 'u', 'ू': 'uu', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ृ': 'ri', 'ॅ': 'e', 'ॉ': 'o',
};
const CONSONANTS: Record<string, string> = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh',
  'ष': 'sh', 'स': 's', 'ह': 'h', 'ळ': 'l',
};
const VIRAMA = '्';
const ANUSVARA = 'ं';
const VISARGA = 'ः';

/** Devanagari word to a simple Latin form (final inherent "a" dropped). */
export function transliterate(word: string): string {
  const s = normalize(word);
  let out = '';
  let pendingA = false; // a consonant was emitted and still carries its inherent "a"
  const flush = () => {
    if (pendingA) out += 'a';
    pendingA = false;
  };
  for (const ch of s) {
    if (CONSONANTS[ch]) {
      flush();
      out += CONSONANTS[ch];
      pendingA = true;
    } else if (MATRAS[ch]) {
      pendingA = false;
      out += MATRAS[ch];
    } else if (ch === VIRAMA) {
      pendingA = false;
    } else if (ch === ANUSVARA) {
      flush();
      out += 'n';
    } else if (ch === VISARGA) {
      flush();
      out += 'h';
    } else if (VOWELS[ch]) {
      flush();
      out += VOWELS[ch];
    } else if (ch === ' ') {
      pendingA = false; // schwa deletion at word end
      out += ' ';
    } else {
      flush();
      out += ch;
    }
  }
  // Final inherent "a" is not pronounced in Hindi ("यादव" -> "yadav").
  pendingA = false;
  return out;
}

/** Comparable key for any word, Devanagari or Roman. */
export function nameKey(word: string): string {
  const w = normalize(word);
  return w
    .split(' ')
    .map((p) => romanSkeleton(isDevanagari(p) ? transliterate(p) : p))
    .join(' ');
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

/** Normalised Levenshtein similarity, 0..1. */
export function similarity(a: string, b: string): number {
  if (!a.length && !b.length) return 1;
  return 1 - levenshtein(a, b) / Math.max(a.length, b.length);
}

export const MATCH = 0.8;
export const AMBIGUOUS = 0.85;
export const WEAK = 0.65;

interface Keys {
  first: string[];
  last: string[];
  village: string[];
}

const keyCache = new Map<string, Keys>();
function keysOf(b: Beneficiary): Keys {
  const k = b.id + b.name_en;
  let v = keyCache.get(k);
  if (!v) {
    const hi = b.name_hi.split(' ');
    const en = b.name_en.split(' ');
    v = {
      first: uniq([nameKey(hi[0]), nameKey(en[0])]),
      last: uniq([nameKey(hi.slice(1).join(' ')), nameKey(en.slice(1).join(' '))].filter(Boolean)),
      village: uniq([nameKey(b.village_hi), nameKey(b.village_en)]),
    };
    keyCache.set(k, v);
  }
  return v;
}
const uniq = (a: string[]) => [...new Set(a)];
const best = (word: string, keys: string[]) => Math.max(0, ...keys.map((k) => similarity(word, k)));

let lexicon: Set<string> | null = null;
const STOP = new Set(
  [
    'के', 'की', 'का', 'को', 'घर', 'गई', 'गयी', 'थी', 'था', 'है', 'में', 'से', 'और', 'वाली', 'वाला', 'उसका', 'उसकी', 'उनका', 'उनकी', 'आज', 'लगा', 'लग', 'गया', 'दिया', 'हुआ',
    'ke', 'ki', 'ka', 'ko', 'ghar', 'gayi', 'gai', 'thi', 'tha', 'hai', 'mein', 'se', 'aur', 'wali', 'vali', 'aaj', 'lag', 'laga', 'gaya', 'diya', 'tika', 'teeka',
    'टीका', 'टीके', 'देवी', 'कुमारी', 'devi', 'kumari', 'kumaari',
  ].map(normalize),
);

function isCandidateToken(t: string): boolean {
  if (!lexicon) lexicon = lexiconWords();
  if (/\d/.test(t) || t === '/') return false;
  if (lexicon.has(t) || STOP.has(t)) return false;
  return nameKey(t).length >= 3;
}

export interface NameResult {
  status: 'matched' | 'ambiguous' | 'weak' | 'none';
  candidates: string[]; // beneficiary ids, best first
  score: number;
}

/**
 * Match the spoken name against beneficiaries.
 * Each word is scored against first names. The last word that looks like a name wins
 * ("रेखा नहीं रानी" -> Rani). Surname or village words separate people who share a first name.
 */
export function matchName(text: string, beneficiaries: Beneficiary[]): NameResult {
  const toks = normalize(text).split(' ').filter(Boolean);
  const keys = toks.map((t) => nameKey(t));
  let chosen: { pos: number; scores: Array<{ b: Beneficiary; s: number }> } | null = null;

  for (let i = 0; i < toks.length; i++) {
    if (!isCandidateToken(toks[i])) continue;
    const scores = beneficiaries
      .map((b) => {
        let s = best(keys[i], keysOf(b).first);
        // Full name when two words were spoken: "सुनीता देवी".
        if (keys[i + 1] && keysOf(b).last.length) {
          const full = `${keys[i]} ${keys[i + 1]}`;
          const fullScore = best(full, keysOf(b).first.flatMap((f) => keysOf(b).last.map((l) => `${f} ${l}`)));
          if (fullScore > s && fullScore >= MATCH) s = fullScore;
        }
        return { b, s };
      })
      .sort((x, y) => y.s - x.s);
    if (scores[0] && scores[0].s >= WEAK) {
      // A later name-like word only replaces an earlier one when it scores at least as well
      // as a match; this keeps weak echoes ("मीना" from "महीना") from overriding a real name.
      if (!chosen || scores[0].s >= MATCH) chosen = { pos: i, scores };
    }
  }

  if (!chosen) return { status: 'none', candidates: [], score: 0 };
  const top = chosen.scores[0];

  // Ambiguous: two or more people score high on the first name.
  const close = chosen.scores.filter((x) => x.s >= AMBIGUOUS);
  if (close.length >= 2) {
    const otherKeys = keys.filter((_, i) => i !== chosen!.pos);
    const narrowed = narrow(close.map((x) => x.b), otherKeys);
    if (narrowed.length === 1) return { status: 'matched', candidates: [narrowed[0].id], score: top.s };
    // If one candidate is an exact full-name match and the rest are not, take it.
    return { status: 'ambiguous', candidates: (narrowed.length ? narrowed : close.map((x) => x.b)).map((b) => b.id), score: top.s };
  }
  if (top.s >= MATCH) return { status: 'matched', candidates: [top.b.id], score: top.s };
  return { status: 'weak', candidates: [top.b.id], score: top.s };
}

/** Keep only candidates that a surname or village word in the utterance points to. */
function narrow(cands: Beneficiary[], words: string[]): Beneficiary[] {
  const by = (pick: (k: Keys) => string[]) =>
    cands.filter((b) => words.some((w) => w.length >= 3 && best(w, pick(keysOf(b))) >= AMBIGUOUS));
  const bySurname = by((k) => k.last);
  const byVillage = by((k) => k.village);
  if (bySurname.length === 1) return bySurname;
  if (byVillage.length === 1) return byVillage;
  // Both given, each narrowing to several: intersect.
  if (bySurname.length && byVillage.length) {
    const both = bySurname.filter((b) => byVillage.includes(b));
    if (both.length) return both;
  }
  return bySurname.length ? bySurname : byVillage.length ? byVillage : cands;
}

const ordinalChoice = new Map<string, number>();
for (const [idx, ws] of choiceOrdinals) for (const w of ws) ordinalChoice.set(normalize(w), idx);

/**
 * Resolve a spoken choice between candidates: "रामपुर वाली", "देवी", "पहली", "second",
 * or a full name. Returns the chosen id or null.
 */
export function resolveChoice(text: string, candidateIds: string[], beneficiaries: Beneficiary[]): string | null {
  const cands = candidateIds.map((id) => beneficiaries.find((b) => b.id === id)).filter((b): b is Beneficiary => !!b);
  const toks = normalize(text).split(' ').filter(Boolean);
  if (!cands.length || !toks.length) return null;

  // Ordinal, only as the leading word ("पहली वाली", "second").
  const ord = ordinalChoice.get(toks[0]);
  if (ord !== undefined && ord < cands.length && (toks.length <= 3)) return cands[ord].id;

  const keys = toks.map((t) => nameKey(t));
  const narrowed = narrow(cands, keys);
  if (narrowed.length === 1 && narrowed.length < cands.length) return narrowed[0].id;

  // A name restricted to the candidates.
  const r = matchName(text, cands);
  if (r.status === 'matched' && r.candidates.length === 1) return r.candidates[0];
  return null;
}
