import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves the app under /<repo>/; everywhere else it lives at the root.
// The deploy workflow sets BASE_PATH=/bolo-ek-baar/.
const base = process.env.BASE_PATH || '/';

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // registered in src/main.tsx
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Bolo Ek Baar',
        short_name: 'Bolo Ek Baar',
        description: 'Voice-first visit register for ASHA workers (Hindi / Hinglish). Demo data is fictional.',
        lang: 'hi',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f6f4ef',
        theme_color: '#0f5c4d',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell, bundled font files and icons are precached so the app opens offline.
        globPatterns: ['**/*.{js,css,html,svg,png,woff,woff2}'],
        navigateFallback: 'index.html',
        // A new version takes over by itself. Without this, a phone that opened an older build keeps
        // showing it, because only the new page code knows how to ask the new service worker to activate.
        skipWaiting: true,
        clientsClaim: true,
        // Reloads pages still showing an old copy once the new version is active (public/sw-reload.js).
        importScripts: ['sw-reload.js'],
      },
    }),
  ],
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
