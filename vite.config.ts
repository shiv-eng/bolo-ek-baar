import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// PWA plugin is added in milestone M7.
export default defineConfig({
  plugins: [react()],
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
