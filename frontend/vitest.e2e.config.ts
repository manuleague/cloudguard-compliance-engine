import { defineConfig } from 'vitest/config';

/** Testele funcționale Selenium: Chrome real, frontend real, backend real (pornit separat, cu profilul demo). */
export default defineConfig({
  test: {
    include: ['tests/e2e/**/*.e2e.ts'],
    globalSetup: ['tests/e2e/globalSetup.ts'],
    // Fiecare fișier are browserul lui; doar violations.e2e.ts rulează evaluări, deci nu se încurcă între ele.
    maxWorkers: 4,
    testTimeout: 40_000,
    hookTimeout: 40_000,
  },
});
