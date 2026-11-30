import { ui, uiEn, ux, fieldEn, tpl, visitTypeLabel, vaccineSpoken, dangerLabel } from '../i18n/hi';
import type { Visit } from '../data/schema';
import { displayDate } from './today';
import { Bi, En } from './captions';


/** Stats from real, measured `duration_ms` on this device. Shown only with 3 or more entries. */
export function statsLine(visits: Visit[]): string | null {
  const saved = visits.filter((v) => v.status === 'saved' && v.duration_ms > 0);
  if (saved.length < 3) return null;
  const avg = Math.round(saved.reduce((s, v) => s + v.duration_ms, 0) / saved.length / 1000);
  const corrections = saved.reduce((s, v) => s + v.corrections, 0);
  return `${tpl.statsLine(avg, saved.length)} · ${tpl.correctionsLine(corrections)}`;
}

function exportJson(visits: Visit[], today: string) {
  const blob = new Blob([JSON.stringify(visits, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `bolo-ek-baar-register-${today}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The paper-register page. On screen it is hidden; "रजिस्टर छापें / PDF" prints it through the browser's print dialog. */
export function Register({ visits, today }: { visits: Visit[]; today: string }) {
  const saved = visits.filter((v) => v.status === 'saved').sort((a, b) => a.visit_date.localeCompare(b.visit_date) || a.created_at.localeCompare(b.created_at));
  const stats = statsLine(visits);

  return (
    <div className="register print-only">
      <article className="paper">
        <header className="paper-head">
          <h1>
            {ui.registerTitle} <En>{uiEn.registerTitle}</En>
          </h1>
          <div className="paper-meta">
            <span>{ui.appNameEn}</span>
            <span>
              {ui.printedOn}: {displayDate(today)}
            </span>
          </div>
        </header>

        {saved.length === 0 ? (
          <p className="muted">{ui.registerEmpty}</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>
                  {ui.colDate} <En block>{fieldEn.date}</En>
                </th>
                <th>
                  {ui.colName} <En block>{fieldEn.name}</En>
                </th>
                <th>
                  {ui.colVillage} <En block>{fieldEn.village}</En>
                </th>
                <th>
                  {ui.colType} <En block>{fieldEn.type}</En>
                </th>
                <th>
                  {ui.colBp} <En block>{fieldEn.bp}</En>
                </th>
                <th>
                  {ui.colWeight} <En block>{fieldEn.weight}</En>
                </th>
                <th>
                  {ui.colVaccine} <En block>{fieldEn.vaccine}</En>
                </th>
                <th>
                  {ui.colNextDue} <En block>{fieldEn.next_due}</En>
                </th>
                <th>
                  {ui.colDanger} <En block>{fieldEn.danger}</En>
                </th>
              </tr>
            </thead>
            <tbody>
              {saved.map((v, i) => (
                <tr key={v.id} className={v.danger_signs.length ? 'flag' : ''}>
                  <td>{i + 1}</td>
                  <td>{displayDate(v.visit_date)}</td>
                  <td>{v.beneficiary_name_hi}</td>
                  <td>{v.village_hi}</td>
                  <td>
                    {visitTypeLabel[v.visit_type]}
                    {v.pregnancy_month ? ` (${v.pregnancy_month})` : ''}
                  </td>
                  <td>{v.bp_systolic != null && v.bp_diastolic != null ? `${v.bp_systolic}/${v.bp_diastolic}` : ''}</td>
                  <td>{v.weight_kg ?? ''}</td>
                  <td>{v.vaccine_given ? vaccineSpoken[v.vaccine_given] ?? v.vaccine_given : ''}</td>
                  <td>{displayDate(v.next_due_date)}</td>
                  <td className="danger-cell">{v.danger_signs.length ? '⚠ ' + v.danger_signs.map((d) => dangerLabel[d]).join(', ') : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <footer className="paper-foot">
          {stats && <p>{stats}</p>}
          <p>{ui.localOnly}</p>
          <p>{ui.footer}</p>
        </footer>
      </article>
    </div>
  );
}

/** Report tools for the ANM / supervisor, kept below the ASHA's own entries. */
export function ReportTools({ visits, today, onLoadDemo, onDeleteLast }: { visits: Visit[]; today: string; onLoadDemo: () => void; onDeleteLast: () => void }) {
  const savedCount = visits.filter((v) => v.status === 'saved').length;
  return (
    <details className="report no-print">
      <summary>
        📄 <Bi pair={ux.report} />
      </summary>
      <div className="report-body">
        <button className="secondary" onClick={() => window.print()} disabled={!savedCount}>
          🖨 <Bi pair={ux.printReport} />
        </button>
        <button className="secondary" onClick={() => exportJson(visits, today)} disabled={!savedCount}>
          ⬇ <Bi pair={ux.exportFile} />
        </button>
        <button className="danger-outline" onClick={onDeleteLast} disabled={!savedCount}>
          🗑 <Bi pair={ux.deleteLast} />
        </button>
        <p className="muted">
          {ux.localOnly[0]}
          <En block>{ux.localOnly[1]}</En>
        </p>
      </div>
      <details className="demo-tools">
        <summary>
          <Bi pair={ux.demoTools} />
        </summary>
        <p className="muted">{ui.loadDemoConfirm}</p>
        <button className="danger-outline" onClick={onLoadDemo}>
          {ui.loadDemo}
        </button>
      </details>
    </details>
  );
}
