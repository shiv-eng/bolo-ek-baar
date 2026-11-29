// Morning briefing ("आज का काम"): who is due today and what is overdue. Pure.
import type { Beneficiary, Visit } from '../data/schema';
import { tpl, say, dueItems, sayEn, tplEn, dueItemsEn } from '../i18n/hi';

export interface DueItem {
  beneficiary: Beneficiary;
  work: string;
  due_date: string;
  overdue: boolean;
}

/** A due item is done once a saved visit for that person is dated on or after the due date. */
export function dueList(bens: Beneficiary[], visits: Visit[], today: string): DueItem[] {
  const items: DueItem[] = [];
  for (const b of bens) {
    const dueDate = b.due_date;
    if (!b.due || !dueDate || dueDate > today) continue;
    const done = visits.some((v) => v.status === 'saved' && v.beneficiary_id === b.id && v.visit_date >= dueDate);
    if (done) continue;
    items.push({ beneficiary: b, work: dueItems[b.due.item_key] ?? b.due.item_hi, due_date: dueDate, overdue: dueDate < today });
  }
  return items.sort((a, b) => Number(a.overdue) - Number(b.overdue) || a.due_date.localeCompare(b.due_date) || a.beneficiary.id.localeCompare(b.beneficiary.id));
}

/** Sentences to read aloud, one per step, so "आगे" / "पीछे" can move between them. */
export function briefingLines(items: DueItem[]): string[] {
  if (!items.length) return [say.briefing_none];
  const today = items.filter((i) => !i.overdue);
  const overdue = items.filter((i) => i.overdue);
  const lines: string[] = [];
  if (today.length) {
    lines.push(`${tpl.briefingIntro(today.length)}:`);
    for (const i of today) lines.push(`${tpl.briefingItem(i.beneficiary.name_hi, i.beneficiary.village_hi, i.work)}।`);
  }
  for (const i of overdue) lines.push(`${tpl.briefingOverdue(i.beneficiary.name_hi, i.work)}।`);
  return lines;
}

/** English captions, line for line with briefingLines(). */
export function briefingLinesEn(items: DueItem[]): string[] {
  if (!items.length) return [sayEn.briefing_none];
  const today = items.filter((i) => !i.overdue);
  const overdue = items.filter((i) => i.overdue);
  const work = (i: DueItem) => dueItemsEn[i.beneficiary.due?.item_key ?? ''] ?? i.work;
  const lines: string[] = [];
  if (today.length) {
    lines.push(tplEn.briefingIntro(today.length));
    for (const i of today) lines.push(tplEn.briefingItem(i.beneficiary.name_en, i.beneficiary.village_en, work(i)));
  }
  for (const i of overdue) lines.push(tplEn.briefingOverdue(i.beneficiary.name_en, work(i)));
  return lines;
}
