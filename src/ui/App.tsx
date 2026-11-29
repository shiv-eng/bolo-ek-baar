import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ui, uiEn } from '../i18n/hi';
import { Driver } from '../engine/driver';
import { BrowserSpeechPort } from '../speech/browserPort';
import { sttSupported } from '../speech/stt';
import { IdbVisitStore, ensureSeeded, getBeneficiaries, resetDemo } from '../data/db';
import type { Beneficiary } from '../data/schema';
import { todayLocal } from './today';
import { Home } from './Home';
import { Register } from './Register';
import { Briefing } from './Briefing';
import { Banner } from './Banner';
import { En, setCaptions, useCaptions } from './captions';

type Screen = 'home' | 'register' | 'briefing';

export function App() {
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  const [screen, setScreen] = useState<Screen>('home');
  const [bens, setBens] = useState<Beneficiary[]>([]);
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [heard, setHeard] = useState('');
  const [typeOpen, setTypeOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [voiceChecked, setVoiceChecked] = useState(false);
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
    });
    store.onChange = () => rerender();
    port.stt.onInterim = (t) => setHeard(t);
    return { port, store, driver };
  }, []);
  const { port, store, driver } = core;

  // Load data.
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

  // Online / offline indicator.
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

  // Clear the live "heard" text when a new listen starts.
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

  const onMic = useCallback(async () => {
    await checkVoice();
    if (driver.status === 'listening' || driver.status === 'speaking') {
      await driver.command('stop');
      return;
    }
    if (sttSupported() && navigator.onLine) driver.setInputMode('voice');
    if (driver.state.phase === 'active') await driver.command('repeat');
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

  const goto = (s: Screen) => {
    if (s !== 'home' && driver.state.phase === 'active') void driver.pageHidden();
    driver.interrupt();
    setScreen(s);
  };

  const loadDemo = async () => {
    if (!window.confirm(ui.loadDemoConfirm)) return;
    driver.interrupt();
    await driver.dispatch({ type: 'command', command: 'cancel' });
    await resetDemo(today);
    setBens(await getBeneficiaries());
    await store.load();
  };

  return (
    <div className="app">
      <header className="topbar no-print">
        <button className={`brand ${screen === 'home' ? 'active' : ''}`} onClick={() => goto('home')}>
          {ui.appName}
        </button>
        <nav>
          <button className={screen === 'register' ? 'active' : ''} onClick={() => goto('register')}>
            {ui.register} <En>{uiEn.register}</En>
          </button>
        </nav>
        <button
          className={`captions-toggle ${captions ? 'on' : ''}`}
          aria-pressed={captions}
          title={captions ? uiEn.captionsOn : uiEn.captionsOff}
          onClick={() => setCaptions(!captions)}
        >
          EN
        </button>
        <div className="badges">
          <span className="badge saved" title={ui.localOnly}>
            ● {ui.savedOnPhone}
          </span>
          <span className={`badge ${online ? 'online' : 'offline'}`}>{online ? ui.online : ui.offline}</span>
        </div>
      </header>

      {notice && <Banner level="info" text={notice} onClose={() => setNotice(null)} />}

      <main>
        {!ready ? null : screen === 'home' ? (
          <Home
            driver={driver}
            store={store}
            bens={bens}
            today={today}
            heard={heard}
            typeOpen={typeOpen}
            setTypeOpen={setTypeOpen}
            onMic={onMic}
            onTyped={onTyped}
            openBriefing={() => goto('briefing')}
          />
        ) : screen === 'register' ? (
          <Register visits={store.visits} today={today} onLoadDemo={loadDemo} onDeleteLast={() => { goto('home'); void driver.command('delete_last'); }} />
        ) : (
          <Briefing port={port} bens={bens} visits={store.visits} today={today} onBack={() => goto('home')} beforeSpeak={checkVoice} />
        )}
      </main>

      <footer className="footer">{ui.footer}</footer>
    </div>
  );
}
