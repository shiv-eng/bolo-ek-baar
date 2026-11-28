// Transcript to partial visit + uncertain list (PRD 6.9).
import type { Beneficiary, DangerSign, Visit, VisitType } from '../data/schema';
import { prepare, parseBp, parseWeight, parseMonth, parseVaccine, parseVisitType, parseNextDue, parseDanger } from './fields';
import { matchName, type NameResult } from './names';
import { bpPlausible, systolicPlausible, weightPlausible, monthPlausible, dangerSigns } from '../engine/validate';

export type UncertainField = 'bp' | 'weight' | 'pregnancy_month' | 'name';

/** Why a value is in doubt, with the raw value so the engine can read it back. */
export type Doubt =
  | { field: 'bp'; reason: 'range'; systolic: number; diastolic: number }
  | { field: 'bp'; reason: 'incomplete'; systolic: number }
  | { field: 'weight'; reason: 'range'; value: number }
  | { field: 'pregnancy_month'; reason: 'range'; value: number };

/** What the engine just asked for; lets bare answers ("56", "परसों") be understood. */
export type Hint = 'name' | 'measurement' | 'bp' | 'bp_second' | 'weight' | 'pregnancy_month' | 'next_due_date';

export interface Extraction {
  partial: Partial<Visit>;
  beneficiary: { status: NameResult['status']; candidates: string[] };
  uncertain: UncertainField[];
  dangerSigns: DangerSign[];
  doubts: Doubt[];
  /** visit_type was said out loud (not taken from the beneficiary record). */
  visitTypeStated: boolean;
}

export interface ExtractCtx {
  today: string;
  beneficiaries: Beneficiary[];
}

const last = <T>(a: T[]): T | undefined => a[a.length - 1];

export function extract(text: string, ctx: ExtractCtx, hint?: Hint): Extraction {
  const toks = prepare(text);
  const partial: Partial<Visit> = {};
  const doubts: Doubt[] = [];

  // Name
  const name = matchName(text, ctx.beneficiaries);
  let ben: Beneficiary | undefined;
  if (name.status === 'matched') {
    ben = ctx.beneficiaries.find((b) => b.id === name.candidates[0]);
    if (ben) {
      partial.beneficiary_id = ben.id;
      partial.beneficiary_name_hi = ben.name_hi;
      partial.village_hi = ben.village_hi;
    }
  }

  // Visit type: stated, else from the beneficiary record.
  const statedType = last(parseVisitType(toks));
  let visitType: VisitType | undefined = statedType ?? ben?.visit_type;
  // "बच्चा" said about a newborn's household still means the newborn visit.
  if (statedType === 'child' && ben?.visit_type === 'newborn') visitType = 'newborn';
  if (visitType) partial.visit_type = visitType;

  // BP
  if (hint === 'bp_second') {
    const nums = toks.filter((t) => t.n !== undefined);
    const lastNum = last(nums);
    if (lastNum) partial.bp_diastolic = lastNum.n!;
  } else {
    const bp = last(parseBp(toks, { bareNumbers: hint === 'bp' }));
    if (bp) {
      if (bp.diastolic === null) {
        if (systolicPlausible(bp.systolic)) {
          partial.bp_systolic = bp.systolic;
          doubts.push({ field: 'bp', reason: 'incomplete', systolic: bp.systolic });
        } else {
          doubts.push({ field: 'bp', reason: 'range', systolic: bp.systolic, diastolic: NaN });
        }
      } else if (bpPlausible(bp.systolic, bp.diastolic)) {
        partial.bp_systolic = bp.systolic;
        partial.bp_diastolic = bp.diastolic;
      } else {
        doubts.push({ field: 'bp', reason: 'range', systolic: bp.systolic, diastolic: bp.diastolic });
      }
    }
  }

  // Weight
  if (hint !== 'bp_second') {
    const w = last(parseWeight(toks, { bareNumber: hint === 'weight' }));
    if (w) {
      if (weightPlausible(w.value)) partial.weight_kg = w.value;
      else doubts.push({ field: 'weight', reason: 'range', value: w.value });
    }
  }

  // Pregnancy month
  const m = last(parseMonth(toks, { bareNumber: hint === 'pregnancy_month' }));
  if (m) {
    if (monthPlausible(m.value)) partial.pregnancy_month = m.value;
    else doubts.push({ field: 'pregnancy_month', reason: 'range', value: m.value });
  }

  // Vaccine
  const vac = last(parseVaccine(toks));
  if (vac) partial.vaccine_given = vac;

  // Next due date
  const nd = last(parseNextDue(toks, ctx.today, { anywhere: hint === 'next_due_date' }));
  if (nd) partial.next_due_date = nd.iso;

  // Danger
  const words = parseDanger(toks);
  const danger = dangerSigns(partial, words);
  if (danger.length) partial.danger_signs = danger;

  const uncertain: UncertainField[] = [...new Set(doubts.map((d) => d.field))];
  if (name.status === 'ambiguous' || name.status === 'weak') uncertain.push('name');

  return {
    partial,
    beneficiary: { status: name.status, candidates: name.candidates },
    uncertain,
    dangerSigns: danger,
    doubts,
    visitTypeStated: statedType !== undefined,
  };
}
