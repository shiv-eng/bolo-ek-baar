import { ux, ordinals, visitTypeLabel, vaccineSpoken, dangerLabel, spokenDate, readback, readbackEn, field, type ReadbackParts } from '../i18n/hi';
import type { Beneficiary, Visit, VisitType } from '../data/schema';
import { displayDate } from './today';
import { Bi, En } from './captions';

export const typeIcon: Record<VisitType, string> = { pregnancy: '🤰', newborn: '👶', child: '🧒' };

/** The read-back sentence for a saved visit, without the trailing "सही है?". */
export function summaryOf(v: Visit, bens: Beneficiary[]): [string, string] {
  const p: ReadbackParts = {
    name: v.beneficiary_name_hi,
    month: v.pregnancy_month,
    bp: v.bp_systolic != null && v.bp_diastolic != null ? [v.bp_systolic, v.bp_diastolic] : null,
    weight: v.weight_kg,
    vaccine: v.vaccine_given,
    nextDue: v.next_due_date,
  };
  const strip = (s: string) => s.replace(/[।.] [^।.]*\?$/, '');
  return [strip(readback(p)), strip(readbackEn(p, bens.find((b) => b.id === v.beneficiary_id)?.name_en))];
}

/** One saved visit as a big card: who, what was measured, and a button that reads it aloud. */
function VisitCard({ v, isNew, showDate, onListen }: { v: Visit; isNew: boolean; showDate?: boolean; onListen: (v: Visit) => void }) {
  const danger = v.danger_signs.length > 0;
  const chips: Array<[string, string]> = [];
  if (v.visit_type === 'pregnancy' && v.pregnancy_month) chips.push(['📆', ordinals[v.pregnancy_month] + ' ' + field.month]);
  if (v.bp_systolic != null && v.bp_diastolic != null) chips.push(['🩺', `${field.bp} ${v.bp_systolic}/${v.bp_diastolic}`]);
  if (v.weight_kg != null) chips.push(['⚖️', `${v.weight_kg} ${field.kilo}`]);
  if (v.vaccine_given) chips.push(['💉', vaccineSpoken[v.vaccine_given] ?? v.vaccine_given]);
  if (v.next_due_date) chips.push(['📅', `${field.next_due}: ${spokenDate(v.next_due_date)}`]);

  return (
    <li className={`visit ${danger ? 'danger' : ''} ${isNew ? 'new' : ''}`}>
      <div className="visit-top">
        <span className="visit-icon" aria-hidden>
          {typeIcon[v.visit_type]}
        </span>
        <span className="visit-who">
          <strong>{v.beneficiary_name_hi}</strong>
          <span className="visit-sub">
            {showDate ? `${displayDate(v.visit_date)} · ` : ''}
            {v.village_hi} · {visitTypeLabel[v.visit_type]}
          </span>
        </span>
        {isNew && (
          <span className="tag today">
            <Bi pair={ux.newTag} />
          </span>
        )}
        <button className="listen" onClick={() => onListen(v)} aria-label={`${ux.listen[0]}: ${v.beneficiary_name_hi}`}>
          🔊
          <span className="listen-label">{ux.listen[0]}</span>
        </button>
      </div>
      {chips.length > 0 && (
        <div className="chips">
          {chips.map(([icon, text]) => (
            <span className="vchip" key={icon}>
              <span aria-hidden>{icon}</span> {text}
            </span>
          ))}
        </div>
      )}
      {danger && <div className="visit-danger">⚠ {v.danger_signs.map((d) => dangerLabel[d]).join(', ')}</div>}
    </li>
  );
}

/** Saved visits on the main screen: today's in full, earlier ones folded by date. */
export function VisitList({ visits, today, newId, onListen }: { visits: Visit[]; today: string; newId: string | null; onListen: (v: Visit) => void }) {
  const saved = visits.filter((v) => v.status === 'saved').sort((a, b) => b.created_at.localeCompare(a.created_at));
  const todays = saved.filter((v) => v.visit_date === today);
  const older = saved.filter((v) => v.visit_date !== today);

  return (
    <section className="visits">
      <h2>
        <Bi pair={ux.todayEntries} /> <span className="count">{todays.length}</span>
      </h2>
      {todays.length === 0 ? (
        <p className="empty">
          {ux.noEntries[0]}
          <En block>{ux.noEntries[1]}</En>
        </p>
      ) : (
        <ul className="visit-list">
          {todays.map((v) => (
            <VisitCard key={v.id} v={v} isNew={v.id === newId} onListen={onListen} />
          ))}
        </ul>
      )}

      {older.length > 0 && (
        <details className="older">
          <summary>
            <Bi pair={ux.olderEntries} /> <span className="count">{older.length}</span>
          </summary>
          <ul className="visit-list">
            {older.map((v) => (
              <VisitCard key={v.id} v={v} isNew={false} showDate onListen={onListen} />
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
