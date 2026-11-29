import { ui, uiEn, visitTypeLabel, visitTypeEn, dueItemsEn } from '../i18n/hi';
import type { Driver } from '../engine/driver';
import type { IdbVisitStore } from '../data/db';
import type { Beneficiary } from '../data/schema';
import { dueList } from '../engine/briefing';
import { EntryCard } from './EntryCard';
import { TypeInstead } from './TypeInstead';
import { Banner } from './Banner';
import { displayDate } from './today';
import { En } from './captions';

interface Props {
  driver: Driver;
  store: IdbVisitStore;
  bens: Beneficiary[];
  today: string;
  heard: string;
  typeOpen: boolean;
  setTypeOpen: (v: boolean) => void;
  onMic: () => void;
  onTyped: (t: string) => void;
  openBriefing: () => void;
}

export function Home({ driver, store, bens, today, heard, typeOpen, setTypeOpen, onMic, onTyped, openBriefing }: Props) {
  const st = driver.state;
  const active = st.phase === 'active';
  const busy = driver.status === 'listening' || driver.status === 'speaking';
  const due = dueList(bens, store.visits, today);
  const drafts = store.visits.filter((v) => v.status === 'draft' && v.id !== st.draftId);

  const [micLabel, micLabelEn] =
    driver.status === 'listening'
      ? [ui.micListening, uiEn.micListening]
      : driver.status === 'speaking'
        ? [ui.micSpeaking, uiEn.micSpeaking]
        : active
          ? [ui.continueEntry, uiEn.continueEntry]
          : [ui.mic, uiEn.mic];

  return (
    <div className={`home ${active ? 'active' : ''}`}>
      {driver.banner && <Banner level={driver.banner.level} text={driver.banner.text} en={driver.banner.en} />}

      <div className="mic-wrap">
        <button
          className={`mic ${driver.status}`}
          onClick={onMic}
          aria-label={busy ? ui.stop : ui.mic}
          aria-pressed={driver.status === 'listening'}
        >
          <svg viewBox="0 0 24 24" aria-hidden>
            {busy ? (
              <rect x="6" y="6" width="12" height="12" rx="2" />
            ) : (
              <path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2Z" />
            )}
          </svg>
        </button>
        <div className="mic-label">{micLabel}</div>
        <En block>{micLabelEn}</En>
      </div>

      {active && (
        <>
          <EntryCard state={st} bens={bens} lastSaid={driver.lastSaid} lastSaidEn={driver.lastSaidEn} heard={heard} />
          <div className="controls">
            <button className="stop" onClick={() => driver.command('stop')}>
              ■ {ui.stop} <En>{uiEn.stop}</En>
            </button>
            <button onClick={() => driver.command('repeat')}>
              ↻ {ui.repeat} <En>{uiEn.repeat}</En>
            </button>
            <button onClick={() => driver.command('cancel')}>
              ✕ {ui.cancel} <En>{uiEn.cancel}</En>
            </button>
          </div>
        </>
      )}

      {!active && driver.lastSaid && (
        <p className="last-said">
          <span className="who">{ui.said}:</span> {driver.lastSaid}
          <En block>{driver.lastSaidEn}</En>
        </p>
      )}

      {typeOpen || driver.inputMode === 'type' ? (
        <TypeInstead
          onSend={onTyped}
          waiting={driver.status === 'waiting_typed'}
          onClose={driver.inputMode === 'type' ? undefined : () => setTypeOpen(false)}
        />
      ) : (
        <button className="link" onClick={() => setTypeOpen(true)}>
          {ui.typeLink} <En>{uiEn.typeLink}</En>
        </button>
      )}
      {driver.inputMode === 'type' && (
        <button
          className="link"
          onClick={() => {
            driver.setInputMode('voice');
            setTypeOpen(false);
          }}
        >
          🎤 {ui.useVoice} <En>{uiEn.useVoice}</En>
        </button>
      )}

      {!active && drafts.length > 0 && (
        <section className="card drafts">
          <h2>
            {ui.drafts} <En>{uiEn.drafts}</En>
          </h2>
          <ul>
            {drafts.map((v) => (
              <li key={v.id}>
                <span>
                  {v.beneficiary_name_hi || ui.draftEmpty} · {displayDate(v.visit_date)}
                </span>
                <span className="row-actions">
                  <button onClick={() => driver.dispatch({ type: 'resume', draft: v })}>{ui.resumeDraft}</button>
                  <button onClick={() => store.discard(v.id)}>{ui.discardDraft}</button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card due">
        <div className="card-head">
          <h2>
            {ui.dueToday} <En>{uiEn.dueToday}</En>
          </h2>
          <button className="primary" onClick={openBriefing}>
            {ui.todayWork} <En>{uiEn.todayWork}</En>
          </button>
        </div>
        {due.length === 0 ? (
          <p className="muted">
            {ui.noneDue} <En>{uiEn.noneDue}</En>
          </p>
        ) : (
          <ul>
            {due.map((i) => (
              <li key={i.beneficiary.id}>
                <span className="due-name">{i.beneficiary.name_hi}</span>
                <span className="muted">
                  {i.beneficiary.village_hi} · {visitTypeLabel[i.beneficiary.visit_type]}
                  <En>
                    {' '}
                    ({i.beneficiary.name_en}, {i.beneficiary.village_en} · {visitTypeEn[i.beneficiary.visit_type]})
                  </En>
                </span>
                <span className="due-work">
                  {i.work} <En>{dueItemsEn[i.beneficiary.due?.item_key ?? '']}</En>
                </span>
                <span className={`tag ${i.overdue ? 'overdue' : 'today'}`}>
                  {i.overdue ? `${ui.overdueTag} (${displayDate(i.due_date)})` : ui.dueTodayTag}
                  <En> {i.overdue ? uiEn.overdueTag : uiEn.dueTodayTag}</En>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {!active && (
        <div className="controls secondary">
          <button onClick={() => driver.command('delete_last')} disabled={!store.lastSaved()}>
            {ui.deleteLast} <En>{uiEn.deleteLast}</En>
          </button>
        </div>
      )}
    </div>
  );
}
