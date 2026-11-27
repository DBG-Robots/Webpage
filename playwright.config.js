import { defineConfig, devices } from '@playwright/test';

// Browser liegen projektlokal in node_modules (keine globale Installation)
process.env.PLAYWRIGHT_BROWSERS_PATH ??= '0';

const viewports = { handy: 375, tablet: 768, desktop: 1280 };
const engines = { chromium: devices['Desktop Chrome'], webkit: devices['Desktop Safari'] };

// Schnell (npm test): nur Chromium in Desktop-Breite. Voll (npm run test:alle): beide Browser in allen drei Breiten,
// für Änderungen an Aussehen oder Bedienung und vor dem Upload.
const alle = process.env.ALLE === '1';
// Reine Logik-Tests ohne Browser: einmal genügt, auch im vollen Lauf
const logik = /(team-pr|uebersetzen|demos-sync)\.spec\.js$/;

const projects = Object.entries(engines).flatMap(([engine, device]) =>
  Object.entries(viewports).map(([name, width]) => ({
    name: `${engine}-${width}`,
    use: { ...device, viewport: { width, height: 800 } },
  }))
);

export default defineConfig({
  testDir: 'tests',
  use: { baseURL: 'http://localhost:8080', locale: 'de-DE' }, // Tests laufen auf Deutsch, die Seite folgt der Browsersprache
  webServer: { command: 'node scripts/serve.mjs', url: 'http://localhost:8080/', reuseExistingServer: true },
  projects: (alle ? projects : projects.filter((p) => p.name === 'chromium-1280'))
    .map((p, i) => (i === 0 ? p : { ...p, testIgnore: logik })),
});
