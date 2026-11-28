// Script and digit normalisation (PRD 6.1).
// Every lexicon in src/nlp is passed through normalize() too, so matching is
// always like-for-like regardless of nukta, chandrabindu or spacing variants.

const DEV_DIGITS = '०१२३४५६७८९';

// Precomposed nukta letters U+0958..U+095F map to their plain forms.
const NUKTA_PRECOMPOSED: Record<string, string> = {
  '\u0958': '\u0915',
  '\u0959': '\u0916',
  '\u095A': '\u0917',
  '\u095B': '\u091C',
  '\u095C': '\u0921',
  '\u095D': '\u0922',
  '\u095E': '\u092B',
  '\u095F': '\u092F',
};

// Spelled-out abbreviations that recognisers often split into letters.
const JOINS: Array<[RegExp, string]> = [
  [/(^| )बी पी( |$)/g, '$1बीपी$2'],
  [/(^| )b p( |$)/g, '$1bp$2'],
  [/(^| )ब्लड प्रेशर( |$)/g, '$1बीपी$2'],
  [/(^| )blood pressure( |$)/g, '$1bp$2'],
  [/(^| )टी टी( |$)/g, '$1टीटी$2'],
  [/(^| )t t( |$)/g, '$1tt$2'],
  [/(^| )बी सी जी( |$)/g, '$1बीसीजी$2'],
  [/(^| )b c g( |$)/g, '$1bcg$2'],
  [/(^| )ओ पी वी( |$)/g, '$1ओपीवी$2'],
  [/(^| )o p v( |$)/g, '$1opv$2'],
  [/(^| )एम आर( |$)/g, '$1एमआर$2'],
  [/(^| )m r( |$)/g, '$1mr$2'],
  [/(^| )के जी( |$)/g, '$1केजी$2'],
  [/(^| )k g( |$)/g, '$1kg$2'],
  [/(^| )hep b( |$)/g, '$1hepb$2'],
  [/(^| )हेप बी( |$)/g, '$1हेपेटाइटिस$2'],
  [/(^| )हेपेटाइटिस बी( |$)/g, '$1हेपेटाइटिस$2'],
  [/(^| )hepatitis b( |$)/g, '$1hepatitis$2'],
  [/(^| )new born( |$)/g, '$1newborn$2'],
];

export function normalize(input: string): string {
  let s = input.normalize('NFC').toLowerCase();
  // Devanagari digits to ASCII.
  s = s.replace(/[०-९]/g, (d) => String(DEV_DIGITS.indexOf(d)));
  // Nukta forms to plain forms.
  s = s.replace(/[\u0958-\u095F]/g, (c) => NUKTA_PRECOMPOSED[c] ?? c);
  s = s.replace(/\u093C/g, '');
  // Chandrabindu to anusvara.
  s = s.replace(/\u0901/g, '\u0902');
  // Zero-width joiners.
  s = s.replace(/[\u200B-\u200D\uFEFF]/g, '');
  // Danda and punctuation to spaces; keep letters, marks, digits and '/'.
  s = s.replace(/[^\p{L}\p{M}\p{N}/. ]+/gu, ' ');
  // Keep a decimal point only between digits ("2.8 किलो").
  s = s.replace(/\.(?!\d)|(?<!\d)\./g, ' ');
  // Separate '/' and split digit-letter boundaries ("7वां" -> "7 वां", "120/80" -> "120 / 80").
  s = s.replace(/\//g, ' / ');
  s = s.replace(/(\d)(?=[^\d\s/.])/g, '$1 ').replace(/([^\d\s/.])(?=\d)/g, '$1 ');
  s = s.replace(/\s+/g, ' ').trim();
  for (const [re, rep] of JOINS) {
    // Run twice so overlapping matches ("बी पी बी पी") are both joined.
    s = s.replace(re, rep).replace(re, rep);
  }
  return s;
}

export function tokens(input: string): string[] {
  const n = normalize(input);
  return n ? n.split(' ') : [];
}

export const isDevanagari = (s: string) => /[ऀ-ॿ]/.test(s);

/**
 * A loose Roman "skeleton" so spelling variants compare equal:
 * lowercase, letters only, w->v, z->j, q->k, ph->f, chh->ch, long vowels shortened,
 * doubled letters collapsed.
 */
export function romanSkeleton(word: string): string {
  let s = word.toLowerCase().replace(/[^a-z]/g, '');
  s = s
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/q/g, 'k')
    .replace(/ph/g, 'f')
    .replace(/chh/g, 'ch')
    .replace(/aa/g, 'a')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u');
  s = s.replace(/(.)\1+/g, '$1');
  return s;
}
