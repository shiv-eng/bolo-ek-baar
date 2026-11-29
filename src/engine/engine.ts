// Dialogue engine: turn(state, input, ctx) -> { state, actions }.
// Pure: no browser APIs, no clock, no randomness. The driver in the UI runs the actions.
import { say, tpl, readback, doubtLabel, field, enFor, readbackEn, tplEn, doubtLabelEn, type ReadbackParts } from '../i18n/hi';
import { extract, type Extraction } from '../nlp/extract';
import { detectCommand, yesNo } from '../nlp/intents';
import { resolveChoice } from '../nlp/names';
import type { Beneficiary, DangerSign, Visit } from '../data/schema';
import { bpPlausible, dangerSigns, hasMeasurement } from './validate';
import {
  initialState,
  type Action,
  type AnswerField,
  type ControlCommand,
  type EngineCtx,
  type EngineInput,
  type EngineState,
  type Expectation,
} from './state';

export { initialState };
export type { Action, EngineCtx, EngineInput, EngineState, Expectation };

/** Below this (and above 0) a transcript is treated as noise. Chrome reports 0 when it has no score. */
export const LOW_CONFIDENCE = 0.5;

type Out = { state: EngineState; actions: Action[] };

const clone = (s: EngineState): EngineState => ({
  ...s,
  draft: { ...s.draft, danger_signs: s.draft.danger_signs ? [...s.draft.danger_signs] : undefined },
  doubts: [...s.doubts],
  candidates: [...s.candidates],
  announcedDanger: [...s.announcedDanger],
  retries: { ...s.retries },
  transcripts: [...s.transcripts],
});

const VISIT_FIELDS: Array<keyof Visit> = [
  'beneficiary_id', 'visit_type', 'pregnancy_month', 'bp_systolic', 'bp_diastolic', 'weight_kg', 'vaccine_given', 'next_due_date',
];

const draftHasContent = (s: EngineState) =>
  VISIT_FIELDS.some((k) => s.draft[k] != null) || s.transcripts.length > 0;

export function turn(prev: EngineState, input: EngineInput, ctx: EngineCtx): Out {
  const s = clone(prev);
  const actions: Action[] = [];
  const out = run(s, input, ctx, actions);
  // Remember what was last said, for "दोबारा बोलिए".
  const said = actions.filter((a): a is Extract<Action, { type: 'say' }> => a.type === 'say');
  if (said.length) {
    out.state.lastPrompt = said.map((a) => a.text).join(' ');
    out.state.lastPromptEn = said.map((a) => a.en ?? '').filter(Boolean).join(' ');
  }
  return out;
}

function run(s: EngineState, input: EngineInput, ctx: EngineCtx, actions: Action[]): Out {
  const sayIt = (text: string, en: string | undefined = enFor(text)) => actions.push(en ? { type: 'say', text, en } : { type: 'say', text });
  const listen = (expect: Expectation) => {
    s.expectation = expect;
    actions.push({ type: 'listen', expect });
  };
  const done = (): Out => ({ state: s, actions });

  // ---------- helpers that need the closure ----------

  const goIdle = (): Out => {
    const keep = { lastPrompt: s.lastPrompt, lastPromptEn: s.lastPromptEn, lastHeard: s.lastHeard };
    Object.assign(s, initialState(), keep);
    actions.push({ type: 'idle' });
    return done();
  };

  const buildVisit = (status: 'draft' | 'saved'): Visit => {
    const d = s.draft;
    const id = s.draftId ?? `v${ctx.now}`;
    s.draftId = id;
    return {
      id,
      beneficiary_id: d.beneficiary_id ?? '',
      beneficiary_name_hi: d.beneficiary_name_hi ?? '',
      village_hi: d.village_hi ?? '',
      visit_type: d.visit_type ?? 'pregnancy',
      pregnancy_month: d.pregnancy_month ?? null,
      bp_systolic: d.bp_systolic ?? null,
      bp_diastolic: d.bp_diastolic ?? null,
      weight_kg: d.weight_kg ?? null,
      vaccine_given: d.vaccine_given ?? null,
      next_due_date: d.next_due_date ?? null,
      danger_signs: d.danger_signs ?? [],
      visit_date: d.visit_date ?? ctx.today,
      confirmed: status === 'saved',
      status,
      created_at: new Date(ctx.now).toISOString(),
      duration_ms: s.startedAt != null ? Math.max(0, ctx.now - s.startedAt) : 0,
      turns: s.turns,
      corrections: s.corrections,
      transcripts: [...s.transcripts],
    };
  };

  const saveDraft = (spoken = true): Out => {
    actions.push({ type: 'save', visit: buildVisit('draft') });
    if (spoken) sayIt(say.draft_saved);
    return goIdle();
  };

  const saveConfirmed = (): Out => {
    actions.push({ type: 'save', visit: buildVisit('saved') });
    sayIt(say.saved);
    return goIdle();
  };

  const setBeneficiary = (b: Beneficiary) => {
    s.draft.beneficiary_id = b.id;
    s.draft.beneficiary_name_hi = b.name_hi;
    s.draft.village_hi = b.village_hi;
    if (!s.typeStated) s.draft.visit_type = b.visit_type;
    else if (s.draft.visit_type === 'child' && b.visit_type === 'newborn') s.draft.visit_type = 'newborn';
    s.candidates = [];
    s.candidateKind = null;
    s.retries.name = 0;
    s.retries.choice = 0;
  };

  const findBen = (id: string) => ctx.beneficiaries.find((b) => b.id === id);

  /** Merge an extraction into the draft. Returns the visit fields that changed. */
  const merge = (e: Extraction): Array<keyof Visit> => {
    const changed: Array<keyof Visit> = [];
    const d = s.draft;

    // Name
    if (e.beneficiary.status === 'matched') {
      const b = findBen(e.beneficiary.candidates[0]);
      if (b && d.beneficiary_id !== b.id) {
        setBeneficiary(b);
        changed.push('beneficiary_id');
      } else if (b) {
        s.candidates = [];
        s.candidateKind = null;
      }
    } else if (e.beneficiary.status === 'ambiguous') {
      if (!(d.beneficiary_id && e.beneficiary.candidates.includes(d.beneficiary_id))) {
        s.candidates = e.beneficiary.candidates;
        s.candidateKind = 'ambiguous';
      }
    } else if (e.beneficiary.status === 'weak' && !d.beneficiary_id) {
      s.candidates = e.beneficiary.candidates;
      s.candidateKind = 'weak';
    }

    // Visit type, only when said out loud.
    if (e.visitTypeStated && e.partial.visit_type) {
      let vt = e.partial.visit_type;
      const b = d.beneficiary_id ? findBen(d.beneficiary_id) : undefined;
      if (vt === 'child' && b?.visit_type === 'newborn') vt = 'newborn';
      if (d.visit_type !== vt) changed.push('visit_type');
      d.visit_type = vt;
      s.typeStated = true;
    }

    // Measurements: last one wins, across turns too.
    const p = e.partial;
    if (p.bp_systolic != null) {
      d.bp_systolic = p.bp_systolic;
      d.bp_diastolic = p.bp_diastolic ?? null;
      changed.push('bp_systolic');
    }
    for (const k of ['weight_kg', 'pregnancy_month', 'vaccine_given', 'next_due_date'] as const) {
      if (p[k] != null) {
        (d as Record<string, unknown>)[k] = p[k];
        changed.push(k);
      }
    }

    // Doubts: a fresh value or a fresh doubt replaces the old doubt for that field.
    const touched = new Set<string>();
    if (p.bp_systolic != null) touched.add('bp');
    if (p.weight_kg != null) touched.add('weight');
    if (p.pregnancy_month != null) touched.add('pregnancy_month');
    e.doubts.forEach((x) => touched.add(x.field));
    s.doubts = s.doubts.filter((x) => !touched.has(x.field)).concat(e.doubts);

    // Danger: words accumulate, high_bp follows the current bp.
    const words = new Set<DangerSign>([...(d.danger_signs ?? []), ...e.dangerSigns]);
    d.danger_signs = dangerSigns(d, [...words]);
    return changed;
  };

  const anyField = (e: Extraction) =>
    e.beneficiary.status === 'matched' || e.visitTypeStated || e.doubts.length > 0 ||
    (['bp_systolic', 'bp_diastolic', 'weight_kg', 'pregnancy_month', 'vaccine_given', 'next_due_date'] as const).some((k) => e.partial[k] != null) ||
    e.dangerSigns.length > 0;

  const announceDanger = () => {
    const now = s.draft.danger_signs ?? [];
    const fresh = now.filter((x) => !s.announcedDanger.includes(x));
    if (!fresh.length) return;
    const lines: string[] = [];
    if (fresh.includes('high_bp')) lines.push(say.danger_bp);
    if (fresh.some((x) => x !== 'high_bp')) lines.push(say.danger_sign);
    actions.push({ type: 'banner', level: 'danger', text: lines.join(' '), en: lines.map((l) => enFor(l) ?? '').join(' ') });
    lines.forEach((l) => sayIt(l));
    s.announcedDanger = [...s.announcedDanger, ...fresh];
  };

  const partsOf = (keys: Array<keyof Visit> | 'all'): ReadbackParts => {
    const d = s.draft;
    const has = (k: keyof Visit) => keys === 'all' || keys.includes(k);
    return {
      name: has('beneficiary_id') ? d.beneficiary_name_hi : undefined,
      visitType: keys !== 'all' && has('visit_type') ? d.visit_type : undefined,
      month: has('pregnancy_month') ? d.pregnancy_month : undefined,
      bp: has('bp_systolic') && d.bp_systolic != null && d.bp_diastolic != null ? [d.bp_systolic, d.bp_diastolic] : undefined,
      weight: has('weight_kg') ? d.weight_kg : undefined,
      vaccine: has('vaccine_given') ? d.vaccine_given : undefined,
      nextDue: has('next_due_date') ? d.next_due_date : undefined,
    };
  };

  const sayRead = (keys: Array<keyof Visit> | 'all') => {
    const p = partsOf(keys);
    const nameEn = p.name && s.draft.beneficiary_id ? findBen(s.draft.beneficiary_id)?.name_en : undefined;
    sayIt(readback(p), readbackEn(p, nameEn));
  };

  const askField = (field: AnswerField) => {
    const q: Record<AnswerField, string> = {
      name: say.ask_name,
      measurement: say.ask_measurement,
      bp: say.ask_bp,
      bp_second: say.ask_bp_second,
      weight: say.ask_weight,
      pregnancy_month: say.ask_month,
      next_due_date: say.ask_next_date,
    };
    sayIt(q[field]);
    listen({ kind: 'answer', field });
  };

  /** PRD 7.1 step 3: the first rule that applies. */
  const next = (): Out => {
    s.phase = 'active';
    const d = s.draft;
    // 1. Something in doubt.
    const doubt = s.doubts[0];
    if (doubt) {
      if (doubt.field === 'bp' && doubt.reason === 'incomplete') {
        askField('bp_second');
        return done();
      }
      const value =
        doubt.field === 'bp'
          ? Number.isNaN(doubt.diastolic) ? `${doubt.systolic}` : `${doubt.systolic} ${field.by} ${doubt.diastolic}`
          : `${doubt.value}`;
      sayIt(tpl.confirmValue(doubtLabel[doubt.field], value), tplEn.confirmValue(doubtLabelEn[doubt.field], value.replace(` ${field.by} `, '/')));
      listen({ kind: 'confirm_value', field: doubt.field });
      return done();
    }
    // 2. Name ambiguous or weak.
    if (s.candidates.length) {
      const cands = s.candidates.map(findBen).filter((b): b is Beneficiary => !!b);
      sayIt(
        tpl.choice(cands.map((b) => tpl.choiceOption(b.name_hi, b.village_hi))),
        tplEn.choice(cands.map((b) => tplEn.choiceOption(b.name_en, b.village_en))),
      );
      listen({ kind: 'choice' });
      return done();
    }
    // 3. Name missing.
    if (!d.beneficiary_id) {
      askField('name');
      return done();
    }
    // 4. No measurement or vaccine.
    if (!hasMeasurement(d)) {
      askField(s.oneAtATime ? 'bp' : 'measurement');
      return done();
    }
    // 5. Vaccine given, no next date, not yet asked.
    if (d.vaccine_given && !d.next_due_date && !s.askedNextDate) {
      s.askedNextDate = true;
      askField('next_due_date');
      return done();
    }
    // 6. Danger check.
    announceDanger();
    // 7. Full read-back.
    sayRead('all');
    listen({ kind: 'confirm' });
    return done();
  };

  const repeatQuestion = (): Out => {
    if (s.lastPrompt) sayIt(s.lastPrompt, s.lastPromptEn || undefined);
    listen(s.expectation);
    return done();
  };

  const command = (c: ControlCommand): Out => {
    switch (c) {
      case 'stop':
        if (s.phase === 'active' && draftHasContent(s) && hasAnyVisitField(s)) return saveDraft();
        return goIdle();
      case 'cancel':
        actions.push({ type: 'discard' });
        sayIt(say.cancelled);
        return goIdle();
      case 'repeat':
        if (s.phase !== 'active') return goIdle();
        return repeatQuestion();
      case 'delete_last':
        if (!ctx.lastVisit) {
          sayIt(say.nothing_to_delete);
          if (s.phase === 'active' && hasAnyVisitField(s)) {
            listen(s.expectation);
            return done();
          }
          return goIdle();
        }
        s.resumeExpectation = s.phase === 'active' && hasAnyVisitField(s) ? s.expectation : null;
        s.phase = 'active';
        if (s.startedAt == null) s.startedAt = ctx.now;
        sayIt(say.delete_ask);
        listen({ kind: 'confirm_delete' });
        return done();
    }
  };

  const hasAnyVisitField = (st: EngineState) => VISIT_FIELDS.some((k) => st.draft[k] != null);

  // ---------- inputs ----------

  switch (input.type) {
    case 'start': {
      Object.assign(s, initialState());
      s.phase = 'active';
      s.startedAt = ctx.now;
      sayIt(say.open);
      listen({ kind: 'report' });
      return done();
    }

    case 'resume': {
      const v = input.draft;
      Object.assign(s, initialState());
      s.phase = 'active';
      s.draftId = v.id;
      s.startedAt = ctx.now - (v.duration_ms || 0);
      s.turns = v.turns;
      s.corrections = v.corrections;
      s.transcripts = [...v.transcripts];
      s.draft = {
        beneficiary_id: v.beneficiary_id || undefined,
        beneficiary_name_hi: v.beneficiary_name_hi || undefined,
        village_hi: v.village_hi || undefined,
        visit_type: v.beneficiary_id ? v.visit_type : undefined,
        pregnancy_month: v.pregnancy_month,
        bp_systolic: v.bp_systolic,
        bp_diastolic: v.bp_diastolic,
        weight_kg: v.weight_kg,
        vaccine_given: v.vaccine_given,
        next_due_date: v.next_due_date,
        danger_signs: v.danger_signs,
        visit_date: v.visit_date,
      };
      if (v.bp_systolic != null && v.bp_diastolic == null) s.doubts = [{ field: 'bp', reason: 'incomplete', systolic: v.bp_systolic }];
      return next();
    }

    case 'page_hidden': {
      // Save what we have as a draft; never as a confirmed entry. The dialogue state stays as it was.
      if (s.phase === 'active' && hasAnyVisitField(s)) actions.push({ type: 'save', visit: buildVisit('draft') });
      return done();
    }

    case 'command':
      return command(input.command);

    case 'silence': {
      if (s.phase !== 'active') return goIdle();
      s.turns++;
      s.retries.silence++;
      if (s.retries.silence >= 2) return saveDraft();
      sayIt(say.nudge);
      listen(s.expectation);
      return done();
    }

    case 'error': {
      if (s.phase !== 'active') return goIdle();
      switch (input.code) {
        case 'not-allowed':
        case 'audio-capture':
          sayIt(say.mic_denied);
          actions.push({ type: 'input_mode', mode: 'type' });
          listen(s.expectation);
          return done();
        case 'network':
          sayIt(say.offline_type);
          actions.push({ type: 'input_mode', mode: 'type' });
          listen(s.expectation);
          return done();
        case 'unsupported':
          actions.push({ type: 'input_mode', mode: 'type' });
          listen(s.expectation);
          return done();
        case 'other':
          s.retries.service++;
          if (s.retries.service <= 1) {
            listen(s.expectation); // one automatic retry
            return done();
          }
          sayIt(say.service_error);
          if (hasAnyVisitField(s)) {
            actions.push({ type: 'save', visit: buildVisit('draft') });
          }
          return goIdle();
      }
      return done();
    }

    case 'transcript':
      break;
  }

  // ---------- transcript ----------
  if (s.phase !== 'active') {
    // A transcript while idle (e.g. typed text with no entry open) starts a new entry.
    Object.assign(s, initialState());
    s.phase = 'active';
    s.startedAt = ctx.now;
  }
  const text = input.text.trim();
  s.turns++;
  s.lastHeard = text;
  if (text) s.transcripts.push(text);

  // Noise ladder.
  const lowConf = input.confidence != null && input.confidence > 0 && input.confidence < LOW_CONFIDENCE;
  if (!text || lowConf) {
    s.retries.noise++;
    if (s.retries.noise === 1) {
      sayIt(say.noise_1);
      listen(s.expectation);
      return done();
    }
    if (s.retries.noise === 2) {
      s.oneAtATime = true;
      sayIt(say.noise_2);
      return next();
    }
    return saveDraft();
  }
  s.retries.noise = 0;
  s.retries.silence = 0;
  s.retries.service = 0;

  // Commands first.
  const cmd = detectCommand(text);
  if (cmd && cmd !== 'next' && cmd !== 'previous') return command(cmd);

  const exp = s.expectation;
  const yn = yesNo(text);

  switch (exp.kind) {
    case 'confirm_delete': {
      if (yn === 'yes') {
        actions.push({ type: 'delete_last' });
        sayIt(say.deleted);
      } else if (yn === 'no') {
        sayIt(say.cancelled);
      } else {
        sayIt(say.yes_or_no);
        listen(exp);
        return done();
      }
      const resume = s.resumeExpectation;
      s.resumeExpectation = null;
      if (resume) return next();
      return goIdle();
    }

    case 'confirm': {
      const e = extract(text, ctx);
      const fields = anyField(e);
      if (yn === 'yes' && !fields) return saveConfirmed();
      if (fields) {
        // A correction: update only those fields and read back only those fields.
        const changed = merge(e);
        s.corrections++;
        if (s.doubts.length || s.candidates.length) return next();
        announceDanger();
        if (!changed.length) {
          sayRead('all');
        } else {
          sayRead(changed);
        }
        listen({ kind: 'confirm' });
        return done();
      }
      if (yn === 'no') {
        s.correcting = true;
        sayIt(say.ask_what_wrong);
        listen({ kind: 'report' });
        return done();
      }
      sayIt(say.yes_or_no);
      listen(exp);
      return done();
    }

    case 'confirm_value': {
      const field = exp.field;
      const doubt = s.doubts.find((x) => x.field === field);
      const e = extract(text, ctx, field);
      const gaveValue =
        (field === 'bp' && e.partial.bp_systolic != null) ||
        (field === 'weight' && e.partial.weight_kg != null) ||
        (field === 'pregnancy_month' && e.partial.pregnancy_month != null) ||
        e.doubts.some((x) => x.field === field);
      if (yn === 'yes' && !gaveValue && doubt) {
        // She confirmed the unusual value; keep it as said.
        s.doubts = s.doubts.filter((x) => x !== doubt);
        if (doubt.field === 'bp' && doubt.reason === 'range') {
          s.draft.bp_systolic = doubt.systolic;
          if (Number.isNaN(doubt.diastolic)) {
            s.draft.bp_diastolic = null;
            s.doubts.unshift({ field: 'bp', reason: 'incomplete', systolic: doubt.systolic });
          } else s.draft.bp_diastolic = doubt.diastolic;
        } else if (doubt.field === 'weight') s.draft.weight_kg = doubt.value;
        else if (doubt.field === 'pregnancy_month') s.draft.pregnancy_month = doubt.value;
        s.draft.danger_signs = dangerSigns(s.draft, s.draft.danger_signs ?? []);
        return next();
      }
      if (gaveValue) {
        if (yn === 'no') s.corrections++;
        merge(e);
        return next();
      }
      if (yn === 'no') {
        s.corrections++;
        s.doubts = s.doubts.filter((x) => x.field !== field);
        askField(field);
        return done();
      }
      sayIt(say.yes_or_no);
      listen(exp);
      return done();
    }

    case 'choice': {
      if (s.candidateKind === 'weak' && yn) {
        const b = findBen(s.candidates[0]);
        if (yn === 'yes' && b) {
          setBeneficiary(b);
          return next();
        }
        s.candidates = [];
        s.candidateKind = null;
        askField('name');
        return done();
      }
      const id = resolveChoice(text, s.candidates, ctx.beneficiaries);
      const e = extract(text, ctx);
      if (id) {
        const b = findBen(id);
        if (b) setBeneficiary(b);
        // Keep any measurements said along with the choice, but not a different name.
        merge({ ...e, beneficiary: { status: 'none', candidates: [] } });
        return next();
      }
      if (e.beneficiary.status === 'matched') {
        merge(e);
        return next();
      }
      s.retries.choice++;
      if (s.retries.choice >= 2) {
        s.candidates = [];
        s.candidateKind = null;
        askField('name');
        return done();
      }
      return next();
    }

    case 'answer': {
      const field = exp.field;
      if (field === 'bp_second') {
        const e = extract(text, ctx, 'bp_second');
        const sys = s.draft.bp_systolic;
        const full = extract(text, ctx);
        if (full.partial.bp_systolic != null || full.doubts.some((x) => x.field === 'bp')) {
          // She repeated the whole reading ("120 बाई 80").
          merge(full);
          return next();
        }
        if (e.partial.bp_diastolic != null && sys != null) {
          const dia = e.partial.bp_diastolic;
          s.doubts = s.doubts.filter((x) => x.field !== 'bp');
          if (bpPlausible(sys, dia)) {
            s.draft.bp_diastolic = dia;
            s.draft.danger_signs = dangerSigns(s.draft, s.draft.danger_signs ?? []);
          } else {
            s.draft.bp_systolic = null;
            s.draft.bp_diastolic = null;
            s.doubts.unshift({ field: 'bp', reason: 'range', systolic: sys, diastolic: dia });
          }
          return next();
        }
        return notUnderstood(field);
      }

      const e = extract(text, ctx, field);
      const changed = merge(e);
      if (s.correcting && changed.length) {
        s.corrections++;
        s.correcting = false;
      }
      const got: Record<AnswerField, boolean> = {
        name: e.beneficiary.status !== 'none',
        measurement: hasMeasurement(s.draft) || e.doubts.length > 0,
        bp: (e.partial.bp_systolic != null) || e.doubts.length > 0 || e.partial.weight_kg != null,
        bp_second: false,
        weight: e.partial.weight_kg != null || e.doubts.length > 0,
        pregnancy_month: e.partial.pregnancy_month != null || e.doubts.length > 0,
        next_due_date: true, // asked only once; move on either way
      };
      if (field === 'name' && e.beneficiary.status === 'none') {
        s.retries.name++;
        if (s.retries.name > 2) return saveDraft();
        sayIt(say.name_none);
        listen({ kind: 'answer', field: 'name' });
        return done();
      }
      if (!got[field] && !changed.length) return notUnderstood(field);
      s.retries.answer = 0;
      return next();
    }

    case 'report': {
      const e = extract(text, ctx);
      const changed = merge(e);
      if (s.correcting && changed.length) {
        s.corrections++;
        s.correcting = false;
      }
      return next();
    }
  }

  function notUnderstood(field: AnswerField): Out {
    // Dialect word not understood: ask only for that field again; give up into a draft after two tries.
    s.retries.answer++;
    if (s.retries.answer > 2) return saveDraft();
    askField(field);
    return done();
  }

  // Unreachable, but keeps TypeScript happy about returns.
  return repeatQuestion();
}
