import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactElement } from 'react';
import { ui, ux } from '../i18n/hi';
import { Driver } from '../engine/driver';
import { BrowserSpeechPort } from '../speech/browserPort';
import { sttSupported } from '../speech/stt';
import { IdbVisitStore, ensureSeeded, getBeneficiaries, resetDemo } from '../data/db';
import type { Beneficiary, Visit } from '../data/schema';
import { dueList } from '../engine/briefing';
import { todayLocal } from './today';
import { Home } from './Home';
import { Register } from './Register';
import { Briefing } from './Briefing';
import { Banner } from './Banner';
import { Bi, En, setCaptions, useCaptions } from './captions';

type Screen = 'entry' | 'today' | 'register';

const Icon = {
  mic: <path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2Z" />,
  today: <path d="M7 2v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2H7Zm-2 8h14v10H5V10Zm2 2v2h2v-2H7Zm4 0v2h2v-2h-2Zm4 0v2h2v-2h-2Z" />,
  register: <path d="M6 2a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6H6Zm7 1.5L18.5 9H13V3.5ZM8 12h8v2H8v-2Zm0 4h8v2H8v-2Z" />,
};

export function App() {
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  const [screen, setScreen] = useState<Screen>('entry');
  const [bens, setBens] = useState<Beneficiary[]>([]);
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [heard, setHeard] = useState('');
  const [typeOpen, setTypeOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [voiceChecked, setVoiceChecked] = useState(false);
  const [justSaved, setJustSaved] = useState<Visit | null>(null);
  const today = todayLocal();
  const captions = useCaptions();

  const benRef = useRef<Beneficiary[]>([]);
  benRef.current = bens;

  // One port, store and driver for the life of the app.
  const core = useMemo(() => {
    const port = new BrowserSpeechPort();
    const store = new IdbVisitStore();
    const driver = new Driver({
      port,
      store,
      beneficiaries: () => benRef.current,
      today: todayLocal,
      onChange: () => rerender(),
      onAction: (a) => {
        if (a.type === 'save' && a.visit.status === 'saved') setJustSaved(a.visit);
        if (a.type === 'say' && a.text) setJustSavedIfNewEntry();
      },
    });
    // A new entry hides the previous "saved" card.
    let wasActive = false;
    function setJustSavedIfNewEntry() {
      const active = driver.state.phase === 'active';
      if (active && !wasActive) setJustSaved(null);
      wasActive = active;
    }
    store.onChange = () => rerender();
    port.stt.onInterim = (t) => setHeard(t);
    return { port, store, driver };
  }, []);
  const { port, store, driver } = core;

  useEffect(() => {
    (async () => {
      await ensureSeeded(today);
      setBens(await getBeneficiaries());
      await store.load();
      setReady(true);
    })();
    if (!sttSupported()) {
      driver.setInputMode('type');
      setTypeOpen(true);
      setNotice(ui.sttUnsupported);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  // App closed or hidden mid-entry: keep a draft (never a confirmed entry).
  useEffect(() => {
    const hide = () => {
      if (document.visibilityState === 'hidden') void driver.pageHidden();
    };
    const leave = () => void driver.pageHidden();
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', leave);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', leave);
    };
  }, [driver]);

  // The engine switched to typed input (mic denied, offline, unsupported): open the box.
  useEffect(() => {
    if (driver.inputMode === 'type') setTypeOpen(true);
  }, [driver.inputMode]);

  useEffect(() => {
    if (driver.status === 'listening') setHeard('');
  }, [driver.status]);

  const checkVoice = useCallback(async () => {
    await port.tts.init();
    if (!voiceChecked) {
      setVoiceChecked(true);
      if (port.tts.supported && !port.tts.hasHindiVoice) setNotice(ui.noHindiVoice);
    }
  }, [port, voiceChecked]);

  /** The big mic: start an entry, pause it, or continue it. */
  const onMic = useCallback(async () => {
    await checkVoice();
    const s = driver.status;
    if (s === 'listening' || s === 'speaking') {
      driver.pause();
      return;
    }
    if (s === 'thinking') return;
    if (sttSupported() && navigator.onLine) driver.setInputMode('voice');
    if (driver.state.phase === 'active') await driver.resume();
    else await driver.dispatch({ type: 'start' });
  }, [checkVoice, driver]);

  const onTyped = useCallback(
    async (text: string) => {
      await checkVoice();
      if (driver.inputMode !== 'type') driver.setInputMode('type');
      await driver.submitTyped(text);
    },
    [checkVoice, driver],
  );

  /** Tap answers (हाँ / नहीं / a name) go through the same engine as speech. */
  const onQuick = useCallback(
    async (text: string) => {
      await checkVoice();
      await driver.submitTyped(text);
    },
    [checkVoice, driver],
  );

  const goto = (s: Screen) => {
    if (s === screen) return;
    // Leaving the entry screen pauses the conversation; the entry stays open and is kept as a draft.
    if (driver.status === 'listening' || driver.status === 'speaking') driver.pause();
    if (driver.state.phase === 'active') void driver.pageHidden();
    setScreen(s);
    window.scrollTo({ top: 0 });
  };

  const loadDemo = async () => {
    if (!window.confirm(ui.loadDemoConfirm)) return;
    driver.interrupt();
    await driver.dispatch({ type: 'command', command: 'cancel' });
    await resetDemo(today);
    setBens(await getBeneficiaries());
    await store.load();
    setJustSaved(null);
  };

  const dueCount = dueList(bens, store.visits, today).length;
  const savedCount = store.visits.filter((v) => v.status === 'saved').length;
  const entryOpen = driver.state.phase === 'active';

  const Tab = ({ id, icon, label, badge }: { id: Screen; icon: ReactElement; label: readonly [string, string]; badge?: number | 'dot' }) => (
    <button
      className={`tab ${screen === id ? 'active' : ''}`}
      onClick={() => goto(id)}
      aria-current={screen === id ? 'page' : undefined}
      aria-label={`${label[0]} (${label[1]})${typeof badge === 'number' ? ` ${badge}` : ''}`}
    >
      <span className="tab-icon">
        <svg viewBox="0 0 24 24" aria-hidden>
          {icon}
        </svg>
        {badge === 'dot' ? <span className="tab-dot" /> : badge ? <span className="tab-badge">{badge}</span> : null}
      </span>
      <span className="tab-label">{label[0]}</span>
      <En>{label[1]}</En>
    </button>
  );

  return (
    <div className="app">
      <header className="topbar no-print">
        <div className="title">{ui.appName}</div>
        <div className="top-right">
          {!online && (
            <span className="chip offline">
              <Bi pair={ux.offline} />
            </span>
          )}
          <span className="chip saved" title={ui.localOnly}>
            ✓ {ux.savedShort[0]}
          </span>
          <button className={`switch ${captions ? 'on' : ''}`} role="switch" aria-checked={captions} onClick={() => setCaptions(!captions)} title={ux.english[1]}>
            <span className="switch-track">
              <span className="switch-thumb" />
            </span>
            EN
          </button>
        </div>
      </header>

      {notice && <Banner level="info" text={notice} onClose={() => setNotice(null)} />}

      <main>
        {!ready ? null : screen === 'entry' ? (
          <Home
            driver={driver}
            store={store}
            bens={bens}
            heard={heard}
            typeOpen={typeOpen}
            setTypeOpen={setTypeOpen}
            onMic={onMic}
            onTyped={onTyped}
            onQuick={onQuick}
            justSaved={justSaved}
            dueCount={dueCount}
            openToday={() => goto('today')}
            openRegister={() => goto('register')}
          />
        ) : screen === 'register' ? (
          <Register
            visits={store.visits}
            today={today}
            onLoadDemo={loadDemo}
            onDeleteLast={() => {
              goto('entry');
              void driver.command('delete_last');
            }}
          />
        ) : (
          <Briefing port={port} bens={bens} visits={store.visits} today={today} beforeSpeak={checkVoice} />
        )}
        {screen !== 'register' && <footer className="footer">{ui.footer}</footer>}
      </main>

      <nav className="tabbar no-print" aria-label="Main">
        <Tab id="entry" icon={Icon.mic} label={ux.tabEntry} badge={entryOpen && screen !== 'entry' ? 'dot' : undefined} />
        <Tab id="today" icon={Icon.today} label={ux.tabToday} badge={dueCount || undefined} />
        <Tab id="register" icon={Icon.register} label={ux.tabRegister} badge={savedCount || undefined} />
      </nav>
    </div>
  );
}
