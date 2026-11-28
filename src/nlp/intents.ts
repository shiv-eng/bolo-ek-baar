// Yes / no and control commands (PRD 6.7).
import { normalize } from './normalize';

export type Command = 'stop' | 'repeat' | 'delete_last' | 'cancel' | 'next' | 'previous';

const phrases = (list: string[]) => list.map((p) => normalize(p).split(' '));

// Order matters: longer, more specific commands first.
const COMMANDS: Array<[Command, string[][]]> = [
  ['delete_last', phrases(['पिछली एंट्री हटाओ', 'पिछली एंट्री हटा दो', 'पिछली एंट्री डिलीट करो', 'pichhli entry hatao', 'pichli entry hatao', 'delete last entry', 'delete last'])],
  ['cancel', phrases(['रहने दो', 'रद्द करो', 'रद्द', 'कैंसिल', 'rehne do', 'rahne do', 'radd karo', 'cancel'])],
  ['repeat', phrases(['दोबारा बोलिए', 'दोबारा बोलो', 'फिर से बोलिए', 'फिर से बोलो', 'dobara boliye', 'dobara bolo', 'phir se boliye', 'phir se bolo', 'repeat'])],
  ['stop', phrases(['रुको', 'रुकिए', 'बस', 'ruko', 'rukiye', 'bas', 'stop'])],
  ['next', phrases(['आगे', 'aage', 'age'])],
  ['previous', phrases(['पीछे', 'peeche', 'pichhe', 'piche'])],
];

const startsWith = (toks: string[], p: string[]) => p.length <= toks.length && p.every((w, i) => toks[i] === w);

/**
 * A control command, only when it is the whole utterance or its leading words,
 * so "रुको" in the middle of a sentence does not stop the app.
 * `next` / `previous` are only meaningful in the briefing; callers decide.
 */
export function detectCommand(text: string): Command | null {
  const toks = normalize(text).split(' ').filter(Boolean);
  if (toks.length === 0) return null;
  for (const [cmd, list] of COMMANDS) {
    for (const p of list) {
      if (!startsWith(toks, p)) continue;
      // A leading "बस" followed by a long report is not a stop ("बस इतना ही" is).
      if (cmd === 'stop' && toks.length > p.length + 3) continue;
      // "आगे" / "पीछे" only as the whole utterance.
      if ((cmd === 'next' || cmd === 'previous') && toks.length !== p.length) continue;
      return cmd;
    }
  }
  return null;
}

const YES = new Set(['हाँ', 'हां', 'हा', 'जी', 'सही', 'ठीक', 'हांजी', 'हाँजी', 'बिल्कुल', 'haan', 'han', 'haa', 'ha', 'ji', 'sahi', 'theek', 'thik', 'ok', 'okay', 'yes', 'हम्म'].map(normalize));
const NO = new Set(['नहीं', 'नही', 'ना', 'गलत', 'ग़लत', 'nahi', 'nahin', 'nai', 'na', 'galat', 'no', 'nope'].map(normalize));

/** 'yes', 'no' or null. A no-word near the start wins ("जी नहीं", "सही नहीं है"). */
export function yesNo(text: string): 'yes' | 'no' | null {
  const toks = normalize(text).split(' ').filter(Boolean);
  if (toks.length === 0) return null;
  const head = toks.slice(0, 4);
  if (head.some((t) => NO.has(t))) return 'no';
  if (YES.has(toks[0]) || (toks.length <= 3 && head.some((t) => YES.has(t)))) return 'yes';
  return null;
}
