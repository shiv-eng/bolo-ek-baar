/// <reference types="vite-plugin-pwa/client" />
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/noto-sans-devanagari/400.css';
import '@fontsource/noto-sans-devanagari/700.css';
import './ui/styles.css';
import { App } from './ui/App';
import { registerSW } from 'virtual:pwa-register';

// Check for a new version on every load and switch to it right away, so nobody keeps seeing an old cached screen.
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
