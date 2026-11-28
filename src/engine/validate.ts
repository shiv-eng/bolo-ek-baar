// Plausible ranges, required fields and the danger check (PRD section 5).
// These are sanity checks for a prototype, NOT clinical rules.
import type { DangerSign, Visit } from '../data/schema';

export const RANGES = {
  systolic: { min: 70, max: 220 },
  diastolic: { min: 40, max: 140 },
  weight_kg: { min: 2, max: 120 },
  pregnancy_month: { min: 1, max: 9 },
} as const;

/** high_bp when systolic >= 140 or diastolic >= 90. Easy to change in one place. */
export const HIGH_BP = { systolic: 140, diastolic: 90 } as const;

const within = (v: number, r: { min: number; max: number }) => v >= r.min && v <= r.max;

export function bpPlausible(sys: number, dia: number): boolean {
  return within(sys, RANGES.systolic) && within(dia, RANGES.diastolic) && dia < sys;
}
export const systolicPlausible = (sys: number) => within(sys, RANGES.systolic);
export const weightPlausible = (w: number) => within(w, RANGES.weight_kg);
export const monthPlausible = (m: number) => Number.isInteger(m) && within(m, RANGES.pregnancy_month);

export function isHighBp(sys: number | null | undefined, dia: number | null | undefined): boolean {
  return (sys != null && sys >= HIGH_BP.systolic) || (dia != null && dia >= HIGH_BP.diastolic);
}

/** Danger signs for a draft: words already found plus the bp rule. */
export function dangerSigns(v: Partial<Visit>, words: DangerSign[] = []): DangerSign[] {
  const out = new Set<DangerSign>(words.filter((w) => w !== 'high_bp'));
  if (isHighBp(v.bp_systolic, v.bp_diastolic)) out.add('high_bp');
  return [...out];
}

export const hasMeasurement = (v: Partial<Visit>) =>
  (v.bp_systolic != null && v.bp_diastolic != null) || v.weight_kg != null || !!v.vaccine_given;

/** Required to save: a matched beneficiary, a visit type, and at least one measurement or vaccine. */
export function missingRequired(v: Partial<Visit>): Array<'name' | 'visit_type' | 'measurement'> {
  const m: Array<'name' | 'visit_type' | 'measurement'> = [];
  if (!v.beneficiary_id) m.push('name');
  if (!v.visit_type) m.push('visit_type');
  if (!hasMeasurement(v)) m.push('measurement');
  return m;
}
