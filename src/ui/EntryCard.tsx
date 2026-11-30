import { field, ux, ordinals, vaccineSpoken, visitTypeLabel, dangerLabel, spokenDate } from '../i18n/hi';
import type { EngineState } from '../engine/state';
import type { Beneficiary } from '../data/schema';
import { Bi } from './captions';
import { typeIcon } from './VisitList';

type BpDoubt = Extract<EngineState['doubts'][number], { field: 'bp' }>;
type Chip = { icon: string; text: string; kind: 'ok' | 'doubt' | 'danger' };

/**
 * The entry being filled, drawn like a saved entry card: the name, then one chip per value heard so far.
 * Values the app is unsure about are amber with a "?". Nothing is shown for values not yet said.
 */
export function EntryCard({ state, bens }: { state: EngineState; bens: Beneficiary[] }) {
  const d = state.draft;
  const doubt = (f: string) => state.doubts.find((x) => x.field === f);
  const ben = (id: string) => bens.find((b) => b.id === id);

  let who = '';
  let sub = '';
  if (state.candidates.length) who = state.candidates.map((id) => ben(id)?.name_hi ?? id).join(' / ') + '?';
  else if (d.beneficiary_id) {
    who = d.beneficiary_name_hi ?? '';
    sub = [d.village_hi, d.visit_type ? visitTypeLabel[d.visit_type] : ''].filter(Boolean).join(' · ');
  }

  const chips: Chip[] = [];
  const mD = doubt('pregnancy_month');
  if (mD && 'value' in mD) chips.push({ icon: '📆', text: `${mD.value}? ${field.month}`, kind: 'doubt' });
  else if (d.pregnancy_month) chips.push({ icon: '📆', text: `${ordinals[d.pregnancy_month]} ${field.month}`, kind: 'ok' });

  const bpD = state.doubts.find((x) => x.field === 'bp') as BpDoubt | undefined;
  if (bpD) {
    const dia = bpD.reason === 'incomplete' || Number.isNaN(bpD.diastolic) ? '?' : `${bpD.diastolic}?`;
    chips.push({ icon: '🩺', text: `${field.bp} ${bpD.systolic}/${dia}`, kind: 'doubt' });
  } else if (d.bp_systolic != null && d.bp_diastolic != null) chips.push({ icon: '🩺', text: `${field.bp} ${d.bp_systolic}/${d.bp_diastolic}`, kind: 'ok' });

  const wD = doubt('weight');
  if (wD && 'value' in wD) chips.push({ icon: '⚖️', text: `${wD.value}? ${field.kilo}`, kind: 'doubt' });
  else if (d.weight_kg != null) chips.push({ icon: '⚖️', text: `${d.weight_kg} ${field.kilo}`, kind: 'ok' });

  if (d.vaccine_given) chips.push({ icon: '💉', text: vaccineSpoken[d.vaccine_given] ?? d.vaccine_given, kind: 'ok' });
  if (d.next_due_date) chips.push({ icon: '📅', text: `${field.next_due}: ${spokenDate(d.next_due_date)}`, kind: 'ok' });
  for (const x of d.danger_signs ?? []) chips.push({ icon: '⚠', text: dangerLabel[x], kind: 'danger' });

  return (
    <section className="entry-card" aria-live="polite">
      <h2>
        <Bi pair={ux.thisEntry} />
      </h2>
      <div className={`visit-top ${state.candidates.length ? 'doubt' : ''}`}>
        <span className="visit-icon" aria-hidden>
          {d.visit_type && d.beneficiary_id ? typeIcon[d.visit_type] : '👤'}
        </span>
        <span className="visit-who">
          <strong>{who || '…'}</strong>
          {sub && <span className="visit-sub">{sub}</span>}
        </span>
      </div>
      {chips.length > 0 && (
        <div className="chips">
          {chips.map((c) => (
            <span className={`vchip ${c.kind}`} key={c.icon + c.text}>
              <span aria-hidden>{c.icon}</span> {c.text}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
