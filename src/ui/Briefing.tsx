import { useEffect, useRef, useState } from 'react';
import { ui, uiEn, ux, visitTypeLabel, dueSummary } from '../i18n/hi';
import { typeIcon } from './VisitList';
import type { Beneficiary, Visit } from '../data/schema';
import type { BrowserSpeechPort } from '../speech/browserPort';
import { sttSupported } from '../speech/stt';
import { dueList, briefingLines } from '../engine/briefing';
import { detectCommand } from '../nlp/intents';
import { displayDate } from './today';
import { Bi, En } from './captions';

interface Props {
  port: BrowserSpeechPort;
  bens: Beneficiary[];
  visits: Visit[];
  today: string;
  beforeSpeak: () => Promise<void>;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** "आज का काम": reads the due list aloud one line at a time. "आगे", "पीछे", "दोबारा बोलिए", "रुको" work by voice and by button. */
export function Briefing({ port, bens, visits, today, beforeSpeak }: Props) {
  const items = dueList(bens, visits, today);
  const lines = briefingLines(items);
  const [idx, setIdx] = useState(0);
  const [reading, setReading] = useState(false);
  const run = useRef(0);

  useEffect(() => () => {
    run.current++;
    port.cancel();
  }, [port]);

  const stop = () => {
    run.current++;
    port.cancel();
    setReading(false);
  };

  const readFrom = async (start: number) => {
    await beforeSpeak();
    const my = ++run.current;
    port.cancel();
    setReading(true);
    let i = Math.max(0, Math.min(start, lines.length - 1));
    const canListen = sttSupported() && navigator.onLine;
    while (run.current === my && i < lines.length) {
      setIdx(i);
      await port.speak(lines[i]);
      if (run.current !== my) return;
      if (!canListen) {
        i++;
        continue;
      }
      await sleep(300); // half-duplex gap
      if (run.current !== my) return;
      const r = await port.listen({ timeoutMs: 3500 });
      if (run.current !== my) return;
      const cmd = r.kind === 'transcript' ? detectCommand(r.text) : null;
      if (cmd === 'stop' || cmd === 'cancel') break;
      else if (cmd === 'previous') i = Math.max(0, i - 1);
      else if (cmd === 'repeat') continue;
      else i++; // "आगे", silence or anything else moves on
    }
    if (run.current === my) setReading(false);
  };

  // briefingLines() starts with a summary line when anyone is due today; house k is read on line k + offset.
  const offset = items.some((i) => !i.overdue) ? 1 : 0;
  const currentItem = reading ? idx - offset : -1;
  const [summary, summaryEn] = dueSummary(items.length);

  return (
    <div className="briefing">
      <h2>
        <Bi pair={ux.dueTitle} />
      </h2>
      <p className="due-summary">
        {summary}
        <En block>{summaryEn}</En>
      </p>

      {!reading ? (
        <button className="primary big wide" onClick={() => readFrom(0)}>
          🔊 {ui.readAloud} <En>{uiEn.readAloud}</En>
        </button>
      ) : (
        <div className="reading-controls">
          <button onClick={() => readFrom(idx - 1)} aria-label={ui.prev}>
            ◀ {ui.prev}
          </button>
          <button className="stop" onClick={stop}>
            ■ {ui.stop} <En>{uiEn.stop}</En>
          </button>
          <button onClick={() => readFrom(idx + 1)} aria-label={ui.next}>
            {ui.next} ▶
          </button>
        </div>
      )}
      {reading && sttSupported() && (
        <p className="muted">
          {ui.briefingListenHint} <En block>{uiEn.briefingListenHint}</En>
        </p>
      )}

      {items.length > 0 && (
        <ul className="visit-list">
          {items.map((i, k) => (
            <li key={i.beneficiary.id} className={`visit house ${i.overdue ? 'overdue' : ''} ${k === currentItem ? 'current' : ''}`}>
              <div className="visit-top">
                <span className="visit-icon" aria-hidden>
                  {typeIcon[i.beneficiary.visit_type]}
                </span>
                <span className="visit-who">
                  <strong>{i.beneficiary.name_hi}</strong>
                  <span className="visit-sub">
                    {i.beneficiary.village_hi} · {visitTypeLabel[i.beneficiary.visit_type]}
                  </span>
                </span>
              </div>
              <div className="chips">
                <span className="vchip">📝 {i.work}</span>
                {i.overdue && (
                  <span className="vchip danger">
                    {ui.overdueTag} · {displayDate(i.due_date)}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
