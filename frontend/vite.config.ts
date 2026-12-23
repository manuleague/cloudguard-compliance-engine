import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Cererile către /api merg prin proxy la backend, deci nu e nevoie de CORS.
// xfwd trimite X-Forwarded-For, ca jurnalul de audit să păstreze IP-ul real al utilizatorului.
const proxy = { '/api': { target: process.env.API_URL ?? 'http://localhost:8080', xfwd: true } };

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true, proxy },
  preview: { port: 4173, strictPort: true, proxy },
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/unit/setup.ts'],
  },
});
