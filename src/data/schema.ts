// Data model (PRD section 5).

export type VisitType = 'pregnancy' | 'newborn' | 'child';
export type DangerSign = 'high_bp' | 'bleeding' | 'swelling' | 'fits' | 'high_fever' | 'not_feeding' | 'unconscious';

export interface Beneficiary {
  id: string;
  name_en: string;
  name_hi: string;
  village_en: string;
  village_hi: string;
  visit_type: VisitType;
  pregnancy_month: number | null; // as of seed time, pregnancy only
  due: { item_hi: string; item_key: string; offsetDays: number } | null; // relative to first run
  /** Materialised on first run: today + offsetDays. */
  due_date?: string | null;
}

export interface Visit {
  id: string;
  beneficiary_id: string;
  beneficiary_name_hi: string;
  village_hi: string;
  visit_type: VisitType;
  pregnancy_month: number | null;
  bp_systolic: number | null;
  bp_diastolic: number | null;
  weight_kg: number | null;
  vaccine_given: string | null; // normalised: Td, BCG, OPV, Penta, MR, HepB
  next_due_date: string | null; // ISO date
  danger_signs: DangerSign[];
  visit_date: string; // ISO date, default today
  confirmed: boolean;
  status: 'draft' | 'saved';
  created_at: string;
  duration_ms: number; // mic tap to saved
  turns: number; // number of listen turns used
  corrections: number; // number of spoken corrections
  transcripts: string[]; // raw transcripts, for debugging only
}
