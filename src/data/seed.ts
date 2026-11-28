// Fictional demo beneficiaries (PRD 5.1). ALL DATA HERE IS FICTIONAL.
import type { Beneficiary } from './schema';
import { addDays } from '../nlp/fields';
import { dueItems } from '../i18n/hi';

const due = (item_key: string, offsetDays: number) => ({ item_hi: dueItems[item_key], item_key, offsetDays });

export const SEED_BENEFICIARIES: Beneficiary[] = [
  { id: 'b01', name_en: 'Sunita Devi', name_hi: 'सुनीता देवी', village_en: 'Rampur', village_hi: 'रामपुर', visit_type: 'pregnancy', pregnancy_month: 6, due: due('td', 0) },
  { id: 'b02', name_en: 'Sunita Kumari', name_hi: 'सुनीता कुमारी', village_en: 'Shivpur', village_hi: 'शिवपुर', visit_type: 'pregnancy', pregnancy_month: 4, due: due('anc', 5) },
  { id: 'b03', name_en: 'Meena Devi', name_hi: 'मीना देवी', village_en: 'Rampur', village_hi: 'रामपुर', visit_type: 'newborn', pregnancy_month: null, due: due('hbnc', 0) },
  { id: 'b04', name_en: 'Kavita Yadav', name_hi: 'कविता यादव', village_en: 'Shivpur', village_hi: 'शिवपुर', visit_type: 'child', pregnancy_month: null, due: due('mr', 0) },
  { id: 'b05', name_en: 'Rekha Singh', name_hi: 'रेखा सिंह', village_en: 'Rampur', village_hi: 'रामपुर', visit_type: 'pregnancy', pregnancy_month: 8, due: due('anc', 2) },
  { id: 'b06', name_en: 'Poonam Devi', name_hi: 'पूनम देवी', village_en: 'Shivpur', village_hi: 'शिवपुर', visit_type: 'pregnancy', pregnancy_month: 3, due: due('td', 12) },
  { id: 'b07', name_en: 'Geeta Kumari', name_hi: 'गीता कुमारी', village_en: 'Nayagaon', village_hi: 'नयागाँव', visit_type: 'newborn', pregnancy_month: null, due: due('hbnc', 1) },
  { id: 'b08', name_en: 'Anita Devi', name_hi: 'अनीता देवी', village_en: 'Nayagaon', village_hi: 'नयागाँव', visit_type: 'pregnancy', pregnancy_month: 5, due: due('anc', 9) },
  { id: 'b09', name_en: 'Savitri Devi', name_hi: 'सावित्री देवी', village_en: 'Nayagaon', village_hi: 'नयागाँव', visit_type: 'child', pregnancy_month: null, due: due('opv', -3) },
  { id: 'b10', name_en: 'Rani Kumari', name_hi: 'रानी कुमारी', village_en: 'Shivpur', village_hi: 'शिवपुर', visit_type: 'pregnancy', pregnancy_month: 9, due: due('anc', 0) },
];

/** Seed beneficiaries with `due_date` materialised relative to `today`. */
export function materialiseSeed(today: string): Beneficiary[] {
  return SEED_BENEFICIARIES.map((b) => ({ ...b, due_date: b.due ? addDays(today, b.due.offsetDays) : null }));
}
