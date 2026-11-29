import type { ReactElement } from 'react';
import { ui, ux, dueSummary, visitTypeLabel, readback, readbackEn, type ReadbackParts } from '../i18n/hi';
import type { Driver } from '../engine/driver';
import type { IdbVisitStore } from '../data/db';
import type { Beneficiary, Visit } from '../data/schema';
import { EntryCard } from './EntryCard';
import { TypeInstead } from './TypeInstead';
import { Banner } from './Banner';
import { displayDate } from './today';
import { Bi, En } from './captions';

interface Props {
  driver: Driver;
  store: IdbVisitStore;
  bens: Beneficiary[];
  heard: string;
  typeOpen: boolean;
  setTypeOpen: (v: boolean) => void;
  onMic: () => void;
  onTyped: (t: string) => void;
  onQuick: (t: string) => void;
  justSaved: Visit | null;
  dueCount: number;
  openToday: () => void;
  openRegister: () => void;
}

const MicIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2Z" />
  </svg>
);
const PauseIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <rect x="6" y="5" width="4" height="14" rx="1" />
    <rect x="14" y="5" width="4" height="14" rx="1" />
  </svg>
);

function summaryOf(v: Visit, bens: Beneficiary[]): [string, string] {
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

export function Home(props: Props) {
  const { driver, store, bens, typeOpen, setTypeOpen, onMic, onTyped, justSaved, dueCount, openToday, openRegister } = props;
  const active = driver.state.phase === 'active';
  const drafts = store.visits.filter((v) => v.status === 'draft' && v.id !== driver.state.draftId);
  const showType = typeOpen || driver.inputMode === 'type';

  const typeArea = showType ? (
    <TypeInstead
      onSend={onTyped}
      waiting={driver.status === 'waiting_typed'}
      onClose={driver.inputMode === 'type' ? undefined : () => setTypeOpen(false)}
      autoFocus={active || typeOpen}
    />
  ) : null;

  const switchInput = (
    <button
      className="secondary wide"
      aria-label={showType ? ux.speakInstead[0] : ux.typeInstead[0]}
      onClick={() => {
        if (showType) {
          driver.setInputMode('voice');
          setTypeOpen(false);
        } else setTypeOpen(true);
      }}
    >
      {showType ? '🎤' : '⌨'} <Bi pair={showType ? ux.speakInstead : ux.typeInstead} />
    </button>
  );

  if (active) return <ActiveEntry {...props} typeArea={typeArea} switchInput={switchInput} />;

  const [due, dueEn] = dueSummary(dueCount);
  return (
    <div className="home">
      {justSaved && (
        <section className="saved-card" role="status">
          <div className="saved-title">
            <span className="tick" aria-hidden>
              ✓
            </span>
            <Bi pair={ux.savedTitle} />
          </div>
          <p className="saved-summary">
            {summaryOf(justSaved, bens)[0]}
            <En block>{summaryOf(justSaved, bens)[1]}</En>
          </p>
          <button className="secondary" onClick={openRegister}>
            <Bi pair={ux.viewRegister} /> →
          </button>
        </section>
      )}

      <section className="hero">
        <button className="mic" onClick={onMic} aria-label={ux.micStart[0]}>
          <MicIcon />
        </button>
        <div className="hero-label">
          <Bi pair={justSaved ? ux.nextEntry : ux.micStart} block />
        </div>
        <p className="hero-hint">
          {ux.micHint[0]}
          <En block>{ux.micHint[1]}</En>
        </p>
        <p className="example">
          <span className="example-tag">{ux.example[0]}:</span> “{ux.exampleText[0]}”
        </p>
      </section>

      {switchInput}
      {typeArea}

      {drafts.length > 0 && (
        <section className="card drafts">
          <h2>
            <Bi pair={ux.drafts} />
          </h2>
          <ul>
            {drafts.map((v) => (
              <li key={v.id}>
                <span>
                  <strong>{v.beneficiary_name_hi || ui.draftEmpty}</strong> · {displayDate(v.visit_date)}
                  {v.visit_type && v.beneficiary_id ? ` · ${visitTypeLabel[v.visit_type]}` : ''}
                </span>
                <span className="row-actions">
                  <button className="primary small" onClick={() => driver.dispatch({ type: 'resume', draft: v })}>
                    <Bi pair={ux.resume} />
                  </button>
                  <button className="small" onClick={() => store.discard(v.id)}>
                    <Bi pair={ux.remove} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <button className="today-link" onClick={openToday} aria-label={due}>
        <span>
          📋 {due}
          <En block>{dueEn}</En>
        </span>
        <span aria-hidden>→</span>
      </button>
    </div>
  );
}

/** The conversation while an entry is open: status, the current question, tap answers, then the card. */
function ActiveEntry({ driver, bens, heard, onMic, onQuick, typeArea, switchInput }: Props & { typeArea: ReactElement | null; switchInput: ReactElement }) {
  const st = driver.state;
  const status = driver.status;
  const exp = st.expectation;

  const statusPair =
    status === 'listening'
      ? ux.statusListening
      : status === 'speaking'
        ? ux.statusSpeaking
        : status === 'waiting_typed'
          ? ux.statusTyped
          : status === 'thinking'
            ? ux.statusThinking
            : ux.statusPaused;

  // Tap answers, sent through the same engine as speech.
  let quick: Array<{ label: readonly [string, string]; text: string; kind?: 'yes' | 'no' }> = [];
  if (exp.kind === 'confirm') {
    quick = [
      { label: ux.yes, text: 'हाँ', kind: 'yes' },
      { label: ux.noFix, text: 'नहीं', kind: 'no' },
    ];
  } else if (exp.kind === 'confirm_value' || exp.kind === 'confirm_delete' || (exp.kind === 'choice' && st.candidateKind === 'weak')) {
    quick = [
      { label: [ux.yes[0].split(',')[0], ux.yes[1].split(',')[0]], text: 'हाँ', kind: 'yes' },
      { label: ux.no, text: 'नहीं', kind: 'no' },
    ];
  } else if (exp.kind === 'choice') {
    quick = st.candidates
      .map((id) => bens.find((b) => b.id === id))
      .filter((b): b is Beneficiary => !!b)
      .map((b) => ({ label: [`${b.name_hi}, ${b.village_hi}`, `${b.name_en}, ${b.village_en}`] as const, text: `${b.name_hi} ${b.village_hi}` }));
  }

  const busy = status === 'listening' || status === 'speaking';

  return (
    <div className="home active">
      {driver.banner && <Banner level={driver.banner.level} text={driver.banner.text} en={driver.banner.en} />}

      <section className="convo" aria-live="polite">
        <div className={`status ${status}`}>
          <span className="status-dot" aria-hidden />
          <span>
            <Bi pair={statusPair} block />
          </span>
        </div>

        {driver.lastSaid && (
          <div className="question">
            <p className="q-text">{driver.lastSaid}</p>
            <En block>{driver.lastSaidEn}</En>
            <button className="icon-btn" onClick={() => driver.command('repeat')} title={ux.repeat[1]} aria-label={ux.repeat[0]}>
              ↻ <span className="icon-btn-label">{ux.repeat[0]}</span>
            </button>
          </div>
        )}

        {quick.length > 0 && (
          <div className={`quick ${quick.length > 2 ? 'stack' : ''}`}>
            {quick.map((q) => (
              <button key={q.text} className={`quick-btn ${q.kind ?? 'pick'}`} onClick={() => onQuick(q.text)}>
                {q.kind === 'yes' ? '✓ ' : q.kind === 'no' ? '✗ ' : ''}
                <Bi pair={q.label} block />
              </button>
            ))}
          </div>
        )}

        {(heard || st.lastHeard) && (
          <p className="heard">
            <span className="who">{ux.heard[0]}:</span> “{heard || st.lastHeard}”
          </p>
        )}

        <div className="entry-actions">
          <button className="ghost" onClick={() => driver.command('stop')}>
            ■ <Bi pair={ux.stopDraft} block />
          </button>
          <button className={`mic mid ${status}`} onClick={onMic} aria-label={busy ? ux.micPause[0] : ux.micResume[0]}>
            {busy ? <PauseIcon /> : <MicIcon />}
          </button>
          <button className="ghost" onClick={() => driver.command('cancel')}>
            ✕ <Bi pair={ux.cancelEntry} block />
          </button>
        </div>
      </section>

      {typeArea}
      {switchInput}

      <EntryCard state={st} bens={bens} />
    </div>
  );
}
