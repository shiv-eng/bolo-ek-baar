import { useEffect, useRef, useState } from 'react';
import { ui, uiEn, visitTypeLabel } from '../i18n/hi';
import type { Beneficiary, Visit } from '../data/schema';
import type { BrowserSpeechPort } from '../speech/browserPort';
import { sttSupported } from '../speech/stt';
import { dueList, briefingLines, briefingLinesEn } from '../engine/briefing';
import { detectCommand } from '../nlp/intents';
import { displayDate } from './today';
import { En } from './captions';

interface Props {
  port: BrowserSpeechPort;
  bens: Beneficiary[];
  visits: Visit[];
  today: string;
  onBack: () => void;
  beforeSpeak: () => Promise<void>;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** "आज का काम": reads the due list aloud one line at a time. "आगे", "पीछे", "दोबारा बोलिए", "रुको" work by voice and by button. */
export function Briefing({ port, bens, visits, today, onBack, beforeSpeak }: Props) {
  const items = dueList(bens, visits, today);
  const lines = briefingLines(items);
  const linesEn = briefingLinesEn(items);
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

  return (
    <div className="briefing">
      <div className="card-head">
        <h2>
          {ui.briefingTitle} <En>{uiEn.briefingTitle}</En>
        </h2>
        <button onClick={onBack}>
          ← {ui.back} <En>{uiEn.back}</En>
        </button>
      </div>

      <ol className="briefing-lines">
        {lines.map((l, i) => (
          <li key={i} className={i === idx && reading ? 'current' : ''}>
            {l}
            <En block>{linesEn[i]}</En>
          </li>
        ))}
      </ol>

      <div className="controls">
        {!reading ? (
          <button className="primary big" onClick={() => readFrom(0)}>
            🔊 {ui.readAloud} <En>{uiEn.readAloud}</En>
          </button>
        ) : (
          <button className="stop" onClick={stop}>
            ■ {ui.stop} <En>{uiEn.stop}</En>
          </button>
        )}
        <button onClick={() => readFrom(idx - 1)}>
          {ui.prev} <En>{uiEn.prev}</En>
        </button>
        <button onClick={() => readFrom(idx)}>
          {ui.repeat} <En>{uiEn.repeat}</En>
        </button>
        <button onClick={() => readFrom(idx + 1)}>
          {ui.next} <En>{uiEn.next}</En>
        </button>
      </div>
      {reading && sttSupported() && <p className="muted">
          {ui.briefingListenHint} <En block>{uiEn.briefingListenHint}</En>
        </p>}

      {items.length > 0 && (
        <ul className="due-detail">
          {items.map((i) => (
            <li key={i.beneficiary.id}>
              <strong>{i.beneficiary.name_hi}</strong> · {i.beneficiary.village_hi} · {visitTypeLabel[i.beneficiary.visit_type]} · {i.work}
              {i.overdue && <span className="tag overdue">{ui.overdueTag} ({displayDate(i.due_date)})</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
