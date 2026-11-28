import { field, ui, ordinals, vaccineSpoken, visitTypeLabel, dangerLabel, spokenDate } from '../i18n/hi';
import type { EngineState } from '../engine/state';
import type { Beneficiary } from '../data/schema';

type Status = 'filled' | 'missing' | 'doubt';

function Field({ label, value, status }: { label: string; value: string; status: Status }) {
  return (
    <div className={`field ${status}`}>
      <span className="field-label">{label}</span>
      <span className="field-value">{value || ui.missing}</span>
    </div>
  );
}

/** Mirrors the draft as she speaks: filled fields green, missing grey, doubtful amber. */
export function EntryCard({ state, bens, lastSaid, heard }: { state: EngineState; bens: Beneficiary[]; lastSaid: string; heard: string }) {
  const d = state.draft;
  const doubt = (f: string) => state.doubts.find((x) => x.field === f);

  const nameStatus: Status = state.candidates.length ? 'doubt' : d.beneficiary_id ? 'filled' : 'missing';
  const nameValue = state.candidates.length
    ? state.candidates.map((id) => bens.find((b) => b.id === id)?.name_hi ?? id).join(' / ') + '?'
    : d.beneficiary_name_hi
      ? `${d.beneficiary_name_hi}, ${d.village_hi ?? ''}`
      : '';

  const bpD = state.doubts.find((x) => x.field === 'bp') as Extract<EngineState['doubts'][number], { field: 'bp' }> | undefined;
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
      <h2>{ui.entryTitle}</h2>
      <div className="fields">
        <Field label={field.name} value={nameValue} status={nameStatus} />
        <Field label={field.type} value={d.visit_type ? visitTypeLabel[d.visit_type] : ''} status={d.visit_type ? 'filled' : 'missing'} />
        {(d.visit_type === 'pregnancy' || d.pregnancy_month != null || mD) && (
          <Field
            label={field.month}
            value={mD && 'value' in mD ? `${mD.value}?` : d.pregnancy_month ? ordinals[d.pregnancy_month] : ''}
            status={mD ? 'doubt' : d.pregnancy_month ? 'filled' : 'missing'}
          />
        )}
        <Field label={field.bp} value={bpValue} status={bpStatus} />
        <Field
          label={`${field.weight} (${field.kilo})`}
          value={wD && 'value' in wD ? `${wD.value}?` : d.weight_kg != null ? String(d.weight_kg) : ''}
          status={wD ? 'doubt' : d.weight_kg != null ? 'filled' : 'missing'}
        />
        <Field label={field.vaccine} value={d.vaccine_given ? vaccineSpoken[d.vaccine_given] ?? d.vaccine_given : ''} status={d.vaccine_given ? 'filled' : 'missing'} />
        <Field label={field.next_due} value={d.next_due_date ? spokenDate(d.next_due_date) : ''} status={d.next_due_date ? 'filled' : 'missing'} />
        {danger.length > 0 && <Field label={field.danger} value={danger.map((x) => dangerLabel[x]).join(', ')} status="doubt" />}
      </div>
      <div className="dialogue">
        {lastSaid && (
          <p className="said">
            <span className="who">{ui.said}:</span> {lastSaid}
          </p>
        )}
        {(heard || state.lastHeard) && (
          <p className="heard">
            <span className="who">{ui.heard}:</span> {heard || state.lastHeard}
          </p>
        )}
      </div>
    </section>
  );
}
