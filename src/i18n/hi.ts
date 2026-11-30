// All spoken and on-screen strings live here (PRD rule 0.6).
// A native Hindi speaker should review every spoken string before the demo.

export const say = {
  open: 'बोलिए, किसके घर गई थीं और क्या हुआ?',
  ask_name: 'किसके घर गई थीं?',
  ask_measurement: 'बीपी या वज़न कितना था?',
  ask_next_date: 'अगला टीका कब है?',
  ask_bp_second: 'बीपी का दूसरा नंबर क्या था?',
  ask_bp: 'बीपी कितना था?',
  ask_weight: 'वज़न कितना था?',
  ask_month: 'कौन सा महीना चल रहा है?',
  ask_what_wrong: 'क्या ग़लत था?',
  saved: 'सेव हो गया।',
  name_none: 'इस नाम की कोई महिला नहीं मिली। नाम फिर बोलिए।',
  noise_1: 'आवाज़ साफ़ नहीं आई, एक बार फिर बोलिए।',
  noise_2: 'धीरे-धीरे, एक-एक बात बोलिए।',
  nudge: 'मैं सुन रही हूँ।',
  draft_saved: 'ठीक है, ड्राफ्ट सेव कर लिया।',
  danger_bp: 'ध्यान दीजिए: बीपी ज़्यादा है। एएनएम को आज बताएं।',
  danger_sign: 'ध्यान दीजिए: ख़तरे का निशान है। एएनएम को आज बताएं।',
  delete_ask: 'पिछली एंट्री हटा दूँ?',
  deleted: 'हटा दी गई।',
  nothing_to_delete: 'कोई एंट्री नहीं है।',
  cancelled: 'ठीक है।',
  service_error: 'अभी दिक्कत है, थोड़ी देर बाद कोशिश करें।',
  offline_type: 'नेटवर्क नहीं है। आवाज़ की जगह यहाँ लिखकर भेजें।',
  mic_denied: 'माइक की अनुमति नहीं मिली। फ़ोन की सेटिंग में माइक चालू करें।',
  briefing_none: 'आज कोई विज़िट बाकी नहीं है।',
  yes_or_no: 'हाँ या नहीं बोलिए।',
  is_correct: 'सही है?',
} as const;

export type SayKey = keyof typeof say;

// Ordinals 1..9 as spoken in read-back ("सातवां महीना").
export const ordinals: Record<number, string> = {
  1: 'पहला',
  2: 'दूसरा',
  3: 'तीसरा',
  4: 'चौथा',
  5: 'पांचवां',
  6: 'छठा',
  7: 'सातवां',
  8: 'आठवां',
  9: 'नौवां',
};

// Month names. Index 0 = January. Each entry: [display, ...recognised spellings].
export const months: string[][] = [
  ['जनवरी', 'january', 'jan', 'janvari'],
  ['फ़रवरी', 'फरवरी', 'february', 'feb', 'farvari', 'farwari'],
  ['मार्च', 'march', 'mar'],
  ['अप्रैल', 'april', 'apr', 'aprail'],
  ['मई', 'may', 'mai'],
  ['जून', 'june', 'jun'],
  ['जुलाई', 'july', 'jul', 'julai'],
  ['अगस्त', 'august', 'aug', 'agast'],
  ['सितंबर', 'सितम्बर', 'september', 'sep', 'sept', 'sitambar'],
  ['अक्टूबर', 'अक्तूबर', 'october', 'oct', 'aktubar'],
  ['नवंबर', 'नवम्बर', 'november', 'nov', 'navambar'],
  ['दिसंबर', 'दिसम्बर', 'december', 'dec', 'disambar'],
];

export const monthDisplay = (i: number) => months[i][0];

// Field labels in read-back and on the entry card.
export const field = {
  month: 'महीना',
  bp: 'बीपी',
  by: 'बाई',
  weight: 'वज़न',
  kilo: 'किलो',
  vaccine: 'टीका',
  given: 'लगा',
  next_due: 'अगला टीका',
  name: 'नाम',
  village: 'गाँव',
  type: 'प्रकार',
  date: 'तारीख',
  danger: 'ख़तरा',
} as const;

export const visitTypeLabel: Record<'pregnancy' | 'newborn' | 'child', string> = {
  pregnancy: 'गर्भवती',
  newborn: 'नवजात',
  child: 'बच्चा',
};

// How a vaccine key is spoken back.
export const vaccineSpoken: Record<string, string> = {
  Td: 'टीटी',
  BCG: 'बीसीजी',
  OPV: 'ओपीवी',
  Penta: 'पेंटा',
  MR: 'एमआर',
  HepB: 'हेपेटाइटिस बी',
};

export const dangerLabel: Record<string, string> = {
  high_bp: 'बीपी ज़्यादा',
  bleeding: 'खून आना',
  swelling: 'सूजन',
  fits: 'दौरे / झटके',
  high_fever: 'तेज़ बुखार',
  not_feeding: 'दूध नहीं पी रहा',
  unconscious: 'बेहोशी',
};

// Templates. Kept as functions so the engine never builds Hindi strings itself.
export const tpl = {
  confirmValue: (label: string, value: string) => `${label} ${value} बोला? सही है?`,
  choiceOption: (name: string, village: string) => `${name} ${village} वाली`,
  choice: (options: string[]) =>
    options.length === 1 ? `${options[0]}? सही है?` : `${options.join(' या ')}?`,
  briefingIntro: (n: number) => `आज ${n} घर`,
  briefingItem: (name: string, village: string, work: string) => `${name}, ${village}, ${work}`,
  briefingOverdue: (name: string, work: string) => `${name} का ${work} बाकी है`,
  dueOn: (date: string) => `${date} को`,
  statsLine: (seconds: number, n: number) =>
    `Average time per entry on this device: ${seconds} s (${n} entries)`,
  correctionsLine: (n: number) => `Corrections: ${n}`,
};

// On-screen UI strings.
export const ui = {
  appName: 'बोलो एक बार',
  appNameEn: 'Bolo Ek Baar',
  mic: 'बोलकर लिखिए',
  micListening: 'सुन रही हूँ…',
  micSpeaking: 'बोल रही हूँ…',
  todayWork: 'आज का काम',
  dueToday: 'आज की विज़िट',
  overdue: 'बाकी',
  noneDue: 'आज कोई विज़िट बाकी नहीं है।',
  savedOnPhone: 'इस फ़ोन पर सेव',
  online: 'ऑनलाइन',
  offline: 'ऑफ़लाइन',
  typeLink: 'आवाज़ नहीं चल रही? यहाँ लिखें',
  typePlaceholder: 'जैसे: rekha aathvan mahina bp 130 by 85 wajan 61 kilo',
  typeSend: 'भेजें',
  typeClose: 'बंद करें',
  footer: 'All beneficiaries are fictional demo data.',
  stop: 'रुको',
  repeat: 'दोबारा बोलिए',
  cancel: 'रहने दो',
  deleteLast: 'पिछली एंट्री हटाओ',
  yes: 'हाँ',
  no: 'नहीं',
  next: 'आगे',
  prev: 'पीछे',
  heard: 'सुना',
  said: 'बोला',
  register: 'रजिस्टर',
  home: 'होम',
  print: 'Print / Save as PDF',
  exportJson: 'Export JSON',
  loadDemo: 'Load demo data',
  loadDemoConfirm: 'Reset this phone to the demo beneficiaries and delete all visits?',
  registerTitle: 'गृह भ्रमण रजिस्टर',
  registerEmpty: 'अभी कोई एंट्री नहीं है।',
  colDate: 'तारीख',
  colName: 'नाम',
  colVillage: 'गाँव',
  colType: 'प्रकार',
  colBp: 'बीपी',
  colWeight: 'वज़न (किलो)',
  colVaccine: 'टीका',
  colNextDue: 'अगला टीका',
  colDanger: 'ख़तरा',
  colStatus: 'स्थिति',
  draft: 'ड्राफ्ट',
  savedStatus: 'सेव',
  resumeDraft: 'ड्राफ्ट जारी रखें',
  discardDraft: 'ड्राफ्ट हटाएँ',
  noHindiVoice:
    'इस फ़ोन में हिंदी आवाज़ नहीं है, इसलिए जवाब सिर्फ़ लिखकर दिखेंगे। (No Hindi text-to-speech voice found; replies are shown as text only.)',
  sttUnsupported:
    'इस ब्राउज़र में आवाज़ पहचान नहीं है। नीचे लिखकर भेजें। (Speech recognition is not available in this browser; use Chrome, or type below.)',
  entryTitle: 'नई एंट्री',
  missing: '—',
  fictionalTag: 'काल्पनिक',
  briefingTitle: 'आज का काम',
  readAloud: 'सुनाइए',
  back: 'वापस',
  continueEntry: 'जारी रखें',
  useVoice: 'आवाज़ से बोलें',
  dueTodayTag: 'आज',
  overdueTag: 'देर हो गई',
  drafts: 'अधूरी एंट्री (ड्राफ्ट)',
  localOnly: 'Entries are stored only on this phone. There is no sync to any server or government system.',
  printedOn: 'छपाई',
  dismiss: 'ठीक है',
  typing: 'लिखकर भेजें',
  waitingTyped: 'नीचे लिखकर भेजें',
  thinking: '…',
  briefingListenHint: 'बोलिए: "आगे", "पीछे", "दोबारा बोलिए" या "रुको"',
  noVisitsForStats: '',
  draftEmpty: '(खाली)',
} as const;

// Ordinal words that the parser recognises for pregnancy month (PRD 6.3).
// Devanagari forms are matched after normalisation; Roman forms by loose spelling.
export const ordinalWords: Array<[number, string[]]> = [
  [1, ['पहला', 'पहले', 'pehla', 'pahla', 'pehle', 'first']],
  [2, ['दूसरा', 'दूसरे', 'doosra', 'dusra', 'doosre', 'dusre', 'second']],
  [3, ['तीसरा', 'तीसरे', 'teesra', 'tisra', 'teesre', 'third']],
  [4, ['चौथा', 'चौथे', 'chautha', 'chotha', 'chauthe', 'fourth']],
  [5, ['पांचवां', 'पांचवा', 'पांचवें', 'पंचवां', 'paanchva', 'panchva', 'paanchvan', 'panchvan', 'paanchve', 'fifth']],
  [6, ['छठा', 'छठवां', 'छठे', 'छठवें', 'chhatha', 'chatha', 'chhata', 'chhathva', 'chhathe', 'sixth']],
  [7, ['सातवां', 'सातवा', 'सातवें', 'saatvaan', 'satvan', 'saatva', 'saatvan', 'saatve', 'seventh']],
  [8, ['आठवां', 'आठवा', 'आठवें', 'aathvaan', 'athvan', 'aathva', 'aathvan', 'aathve', 'eighth']],
  [9, ['नौवां', 'नौवा', 'नौवें', 'नवां', 'नवें', 'nauvaan', 'nauva', 'nauvan', 'nauve', 'navan', 'ninth']],
];

// Ordinals used to pick between two people ("पहली वाली", "दूसरी").
export const choiceOrdinals: Array<[number, string[]]> = [
  [0, ['पहली', 'पहला', 'पहले', 'pehli', 'pahli', 'pehla', 'first', 'ek', 'एक', '1']],
  [1, ['दूसरी', 'दूसरा', 'दूसरे', 'doosri', 'dusri', 'doosra', 'second', 'do', 'दो', '2']],
];

// Work items for the due list and briefing, keyed by Beneficiary.due.item_key.
export const dueItems: Record<string, string> = {
  td: 'टीटी का टीका',
  anc: 'एएनसी जाँच',
  hbnc: 'नवजात गृह भ्रमण',
  mr: 'एमआर का टीका',
  opv: 'ओपीवी का टीका',
};

/** "2026-12-15" -> "15 दिसंबर" */
export function spokenDate(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${monthDisplay(m - 1)}`;
}

export interface ReadbackParts {
  name?: string;
  visitType?: 'pregnancy' | 'newborn' | 'child';
  month?: number | null;
  bp?: [number, number] | null;
  weight?: number | null;
  vaccine?: string | null;
  nextDue?: string | null;
}

/**
 * Read-back sentence (PRD 7.2):
 * "{नाम}, {सातवां} महीना, बीपी {120} बाई {80}, वज़न {52} किलो, {टीटी} लगा, अगला टीका {15 दिसंबर}। सही है?"
 * Clauses whose field is empty are left out.
 */
export function readback(p: ReadbackParts): string {
  const parts: string[] = [];
  if (p.name) parts.push(p.name);
  if (p.visitType) parts.push(visitTypeLabel[p.visitType]);
  if (p.month) parts.push(`${ordinals[p.month] ?? p.month} ${field.month}`);
  if (p.bp) parts.push(`${field.bp} ${p.bp[0]} ${field.by} ${p.bp[1]}`);
  if (p.weight != null) parts.push(`${field.weight} ${p.weight} ${field.kilo}`);
  if (p.vaccine) parts.push(`${vaccineSpoken[p.vaccine] ?? p.vaccine} ${field.given}`);
  if (p.nextDue) parts.push(`${field.next_due} ${spokenDate(p.nextDue)}`);
  return `${parts.join(', ')}। ${say.is_correct}`;
}

/** Label used in "{बीपी} {280} बोला? सही है?" */
export const doubtLabel = { bp: field.bp, weight: field.weight, pregnancy_month: field.month } as const;

// ---------------------------------------------------------------------------
// English captions (shown under the Hindi when the "EN" switch is on).
// They help reviewers who do not read Hindi; they are never spoken.
// ---------------------------------------------------------------------------

export const sayEn: Record<SayKey, string> = {
  open: 'Speak: whose house did you visit, and what happened?',
  ask_name: 'Whose house did you visit?',
  ask_measurement: 'What was the BP or weight?',
  ask_next_date: 'When is the next vaccine?',
  ask_bp_second: 'What was the second BP number?',
  ask_bp: 'What was the BP?',
  ask_weight: 'What was the weight?',
  ask_month: 'Which month of pregnancy is it?',
  ask_what_wrong: 'What was wrong?',
  saved: 'Saved.',
  name_none: 'No woman with this name was found. Please say the name again.',
  noise_1: 'The voice was not clear, please say it once more.',
  noise_2: 'Slowly, one thing at a time.',
  nudge: 'I am listening.',
  draft_saved: 'OK, saved as a draft.',
  danger_bp: 'Attention: BP is high. Tell the ANM today.',
  danger_sign: 'Attention: there is a danger sign. Tell the ANM today.',
  delete_ask: 'Delete the last entry?',
  deleted: 'Deleted.',
  nothing_to_delete: 'There is no entry.',
  cancelled: 'OK.',
  service_error: 'There is a problem right now, please try again later.',
  offline_type: 'No network. Type here instead of speaking.',
  mic_denied: 'Microphone permission was not given. Turn on the mic in phone settings.',
  briefing_none: 'No visits are due today.',
  yes_or_no: 'Please say yes or no.',
  is_correct: 'Is that right?',
};

const enByHindi = new Map<string, string>(Object.entries(say).map(([k, v]) => [v, sayEn[k as SayKey]]));
/** English caption for a fixed spoken line, if there is one. */
export const enFor = (hindi: string): string | undefined => enByHindi.get(hindi);

export const fieldEn = {
  month: 'Month',
  bp: 'BP',
  weight: 'Weight',
  kilo: 'kg',
  vaccine: 'Vaccine',
  next_due: 'Next vaccine',
  name: 'Name',
  village: 'Village',
  type: 'Type',
  date: 'Date',
  danger: 'Danger',
} as const;

export const visitTypeEn: Record<'pregnancy' | 'newborn' | 'child', string> = {
  pregnancy: 'Pregnant',
  newborn: 'Newborn',
  child: 'Child',
};

export const dangerEn: Record<string, string> = {
  high_bp: 'High BP',
  bleeding: 'Bleeding',
  swelling: 'Swelling',
  fits: 'Fits',
  high_fever: 'High fever',
  not_feeding: 'Not feeding',
  unconscious: 'Unconscious',
};

export const dueItemsEn: Record<string, string> = {
  td: 'Td vaccine',
  anc: 'ANC checkup',
  hbnc: 'Newborn home visit',
  mr: 'MR vaccine',
  opv: 'OPV vaccine',
};

const ordinalEn = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
export const monthEn = (n: number) => `${ordinalEn(n)} month`;

const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function spokenDateEn(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${monthsEn[m - 1]}`;
}

/** English caption of the read-back sentence. */
export function readbackEn(p: ReadbackParts, nameEn?: string): string {
  const parts: string[] = [];
  if (p.name) parts.push(nameEn ?? p.name);
  if (p.visitType) parts.push(visitTypeEn[p.visitType]);
  if (p.month) parts.push(monthEn(p.month));
  if (p.bp) parts.push(`BP ${p.bp[0]}/${p.bp[1]}`);
  if (p.weight != null) parts.push(`weight ${p.weight} kg`);
  if (p.vaccine) parts.push(`${p.vaccine} given`);
  if (p.nextDue) parts.push(`next vaccine ${spokenDateEn(p.nextDue)}`);
  return `${parts.join(', ')}. ${sayEn.is_correct}`;
}

export const tplEn = {
  confirmValue: (label: string, value: string) => `Did you say ${label} ${value}? Is that right?`,
  choiceOption: (name: string, village: string) => `${name} from ${village}`,
  choice: (options: string[]) => (options.length === 1 ? `${options[0]}? Is that right?` : `${options.join(' or ')}?`),
  briefingIntro: (n: number) => `Today, ${n} ${n === 1 ? 'house' : 'houses'}:`,
  briefingItem: (name: string, village: string, work: string) => `${name}, ${village}, ${work}.`,
  briefingOverdue: (name: string, work: string) => `${name}: ${work} is overdue.`,
};

export const doubtLabelEn = { bp: 'BP', weight: 'weight', pregnancy_month: 'month' } as const;

export const uiEn = {
  mic: 'Tap and speak',
  micListening: 'Listening…',
  micSpeaking: 'Speaking…',
  continueEntry: 'Continue',
  todayWork: "Today's work",
  dueToday: "Today's visits",
  noneDue: 'No visits are due today.',
  typeLink: 'Voice not working? Type here',
  waitingTyped: 'Type your answer below',
  stop: 'Stop',
  repeat: 'Repeat',
  cancel: 'Cancel',
  deleteLast: 'Delete last entry',
  entryTitle: 'New entry',
  said: 'App said',
  heard: 'Heard',
  register: 'Register',
  registerTitle: 'Home visit register',
  drafts: 'Unfinished entries (drafts)',
  resumeDraft: 'Continue draft',
  discardDraft: 'Delete draft',
  dueTodayTag: 'Today',
  overdueTag: 'Overdue',
  savedOnPhone: 'Saved on this phone',
  briefingTitle: "Today's work",
  readAloud: 'Read aloud',
  prev: 'Previous',
  next: 'Next',
  back: 'Back',
  useVoice: 'Speak instead',
  briefingListenHint: 'Say "aage" (next), "peeche" (back), "dobara boliye" (repeat) or "ruko" (stop)',
  captionsOn: 'English captions on',
  captionsOff: 'English captions off',
} as const;

// ---------------------------------------------------------------------------
// Screen labels as [Hindi, English caption] pairs (navigation, status, buttons).
// ---------------------------------------------------------------------------
export const ux = {
  tabEntry: ['बोलें', 'Speak'],
  tabToday: ['आज के घर', "Today's visits"],
  tabRegister: ['रजिस्टर', 'Register'],
  savedShort: ['फ़ोन पर सेव', 'Saved on phone'],
  offline: ['ऑफ़लाइन', 'Offline'],
  micStart: ['दबाइए और बोलिए', 'Tap and speak'],
  micHint: ['किसके घर गईं, क्या हुआ — बस बोल दीजिए', 'Say whose house you visited and what happened'],
  example: ['जैसे', 'For example'],
  exampleText: ['रेखा आठवां महीना बीपी 130 बाई 85 वज़न 61 किलो', 'Rekha, 8th month, BP 130/85, weight 61 kg'],
  typeInstead: ['लिखें', 'Type'],
  speakInstead: ['बोलें', 'Speak'],
  statusListening: ['सुन रही हूँ — अब बोलिए', 'Listening — speak now'],
  statusSpeaking: ['बोल रही हूँ…', 'Speaking…'],
  statusTyped: ['नीचे लिखकर जवाब दीजिए', 'Type your answer below'],
  statusPaused: ['रुका हुआ — माइक दबाकर जारी रखें', 'Paused — tap the mic to continue'],
  statusThinking: ['…', '…'],
  question: ['सवाल', 'Question'],
  heard: ['सुना', 'Heard'],
  yes: ['हाँ, सही है', 'Yes, correct'],
  no: ['नहीं', 'No'],
  noFix: ['नहीं, बदलें', 'No, change it'],
  someoneElse: ['कोई और', 'Someone else'],
  repeat: ['दोबारा', 'Repeat'],
  stopDraft: ['रुको', 'Stop, keep draft'],
  cancelEntry: ['रहने दो', 'Cancel entry'],
  micPause: ['रोकें', 'Pause'],
  micResume: ['बोलिए', 'Speak'],
  savedTitle: ['सेव हो गया', 'Saved'],
  viewRegister: ['रजिस्टर देखें', 'View register'],
  nextEntry: ['अगली एंट्री', 'Next entry'],
  drafts: ['अधूरी एंट्री', 'Unfinished entries'],
  resume: ['जारी रखें', 'Continue'],
  remove: ['हटाएँ', 'Delete'],
  unfinishedHere: ['एक एंट्री अधूरी है', 'An entry is in progress'],
  demoTools: ['डेमो', 'Demo tools'],
  todayEntries: ['आज की एंट्री', "Today's entries"],
  olderEntries: ['पहले की एंट्री', 'Earlier entries'],
  noEntries: ['अभी कोई एंट्री नहीं — ऊपर माइक दबाइए', 'No entries yet — tap the mic above'],
  listen: ['सुनें', 'Listen'],
  newTag: ['नई', 'New'],
  report: ['रिपोर्ट — ANM / सुपरवाइज़र के लिए', 'Report — for ANM / supervisor'],
  printReport: ['रजिस्टर छापें / PDF', 'Print register / PDF'],
  exportFile: ['फ़ाइल डाउनलोड करें', 'Download file (JSON)'],
  deleteLast: ['पिछली एंट्री हटाएँ', 'Delete last entry'],
  thisEntry: ['अभी की एंट्री', 'This entry'],
  localOnly: ['एंट्री सिर्फ़ इसी फ़ोन में रहती हैं। किसी सर्वर या सरकारी सिस्टम पर नहीं जातीं।', 'Entries stay only on this phone. Nothing is sent to any server or government system.'],
  dueTitle: ['आज किसके घर जाना है', 'Whose house to visit today'],
  english: ['English', 'English captions'],
} as const satisfies Record<string, readonly [string, string]>;

export type UxKey = keyof typeof ux;
export const dueSummary = (n: number): [string, string] => [
  n ? `आज ${n} घर बाकी` : 'आज कोई विज़िट बाकी नहीं',
  n ? `${n} ${n === 1 ? 'visit' : 'visits'} due today` : 'No visits due today',
];
