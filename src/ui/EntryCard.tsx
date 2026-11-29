import {
  field,
  fieldEn,
  ui,
  uiEn,
  ordinals,
  vaccineSpoken,
  visitTypeLabel,
  visitTypeEn,
  dangerLabel,
  dangerEn,
  spokenDate,
  spokenDateEn,
  monthEn,
} from '../i18n/hi';
import type { EngineState } from '../engine/state';
import type { Beneficiary } from '../data/schema';
import { En } from './captions';

type Status = 'filled' | 'missing' | 'doubt' | 'danger';

function Field({ label, labelEn, value, valueEn, status }: { label: string; labelEn: string; value: string; valueEn?: string; status: Status }) {
  return (
    <div className={`field ${status}`}>
      <span className="field-label">
        {label} <En>{labelEn}</En>
      </span>
      <span className="field-value">{value || ui.missing}</span>
      {value && valueEn && valueEn !== value && <En block>{valueEn}</En>}
    </div>
  );
}

type BpDoubt = Extract<EngineState['doubts'][number], { field: 'bp' }>;

/** Mirrors the draft as she speaks: filled fields green, missing grey, doubtful amber. */
export function EntryCard({
  state,
  bens,
  lastSaid,
  lastSaidEn,
  heard,
}: {
  state: EngineState;
  bens: Beneficiary[];
  lastSaid: string;
  lastSaidEn: string;
  heard: string;
}) {
  const d = state.draft;
  const doubt = (f: string) => state.doubts.find((x) => x.field === f);
  const ben = (id: string) => bens.find((b) => b.id === id);

  const nameStatus: Status = state.candidates.length ? 'doubt' : d.beneficiary_id ? 'filled' : 'missing';
  let nameValue = '';
  let nameEn = '';
  if (state.candidates.length) {
    nameValue = state.candidates.map((id) => ben(id)?.name_hi ?? id).join(' / ') + '?';
    nameEn = state.candidates.map((id) => ben(id)?.name_en ?? id).join(' / ') + '?';
  } else if (d.beneficiary_id) {
    const b = ben(d.beneficiary_id);
    nameValue = `${d.beneficiary_name_hi}, ${d.village_hi ?? ''}`;
    nameEn = b ? `${b.name_en}, ${b.village_en}` : '';
  }

  const bpD = state.doubts.find((x) => x.field === 'bp') as BpDoubt | undefined;
  let bpValue = '';
  let bpStatus: Status = 'missing';
  if (bpD) {
    bpStatus = 'doubt';
    bpValue = bpD.reason === 'incomplete' ? `${bpD.systolic} / ?` : `${bpD.systolic} / ${Number.isNaN(bpD.diastolic) ? '?' : bpD.diastolic}?`;
  } else if (d.bp_systolic != null && d.bp_diastolic != null) {
    bpStatus = 'filled';
    bpValue = `${d.bp_systolic} / ${d.bp_diastolic}`;
  }

  const wD = doubt('weight');
  const mD = doubt('pregnancy_month');
  const danger = d.danger_signs ?? [];

  return (
    <section className="entry-card" aria-live="polite">
      <h2>
        {ui.entryTitle} <En>{uiEn.entryTitle}</En>
      </h2>
      <div className="dialogue">
        {lastSaid && (
          <p className="said">
            <span className="who">
              {ui.said} <En>({uiEn.said})</En>:
            </span>{' '}
            {lastSaid}
            <En block>{lastSaidEn}</En>
          </p>
        )}
        {(heard || state.lastHeard) && (
          <p className="heard">
            <span className="who">
              {ui.heard} <En>({uiEn.heard})</En>:
            </span>{' '}
            {heard || state.lastHeard}
          </p>
        )}
      </div>
      <div className="fields">
        <Field label={field.name} labelEn={fieldEn.name} value={nameValue} valueEn={nameEn} status={nameStatus} />
        <Field
          label={field.type}
          labelEn={fieldEn.type}
          value={d.visit_type ? visitTypeLabel[d.visit_type] : ''}
          valueEn={d.visit_type ? visitTypeEn[d.visit_type] : ''}
          status={d.visit_type ? 'filled' : 'missing'}
        />
        {(d.visit_type === 'pregnancy' || d.pregnancy_month != null || mD) && (
          <Field
            label={field.month}
            labelEn={fieldEn.month}
            value={mD && 'value' in mD ? `${mD.value}?` : d.pregnancy_month ? ordinals[d.pregnancy_month] : ''}
            valueEn={d.pregnancy_month && !mD ? monthEn(d.pregnancy_month) : ''}
            status={mD ? 'doubt' : d.pregnancy_month ? 'filled' : 'missing'}
          />
        )}
        <Field label={field.bp} labelEn={fieldEn.bp} value={bpValue} status={bpStatus} />
        <Field
          label={`${field.weight} (${field.kilo})`}
          labelEn={`${fieldEn.weight} (${fieldEn.kilo})`}
          value={wD && 'value' in wD ? `${wD.value}?` : d.weight_kg != null ? String(d.weight_kg) : ''}
          status={wD ? 'doubt' : d.weight_kg != null ? 'filled' : 'missing'}
        />
        <Field
          label={field.vaccine}
          labelEn={fieldEn.vaccine}
          value={d.vaccine_given ? vaccineSpoken[d.vaccine_given] ?? d.vaccine_given : ''}
          valueEn={d.vaccine_given ?? ''}
          status={d.vaccine_given ? 'filled' : 'missing'}
        />
        <Field
          label={field.next_due}
          labelEn={fieldEn.next_due}
          value={d.next_due_date ? spokenDate(d.next_due_date) : ''}
          valueEn={d.next_due_date ? spokenDateEn(d.next_due_date) : ''}
          status={d.next_due_date ? 'filled' : 'missing'}
        />
        {danger.length > 0 && (
          <Field
            label={field.danger}
            labelEn={fieldEn.danger}
            value={danger.map((x) => dangerLabel[x]).join(', ')}
            valueEn={danger.map((x) => dangerEn[x]).join(', ')}
            status="danger"
          />
        )}
      </div>
    </section>
  );
}
