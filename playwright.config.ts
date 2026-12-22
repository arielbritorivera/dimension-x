import { defineConfig, devices } from '@playwright/test';
const ci = !!process.env['CI'],
  port = 4179;
// En el equipo se usa el Chrome instalado; en GitHub Actions, el Chromium de Playwright.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60000,
  fullyParallel: true,
  workers: ci ? 2 : 4,
  retries: ci ? 1 : 0,
  reporter: ci ? 'line' : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'retain-on-failure',
    ...(ci ? {} : { channel: 'chrome' }),
    launchOptions: {
      args: ci
        ? ['--mute-audio', '--use-gl=swiftshader', '--enable-unsafe-swiftshader']
        : ['--mute-audio', '--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'],
    },
  },
  projects: [
    { name: 'escritorio', testIgnore: /touch/, use: { viewport: { width: 1280, height: 720 } } },
    {
      name: 'telefono',
      testMatch: /touch/,
      use: { ...devices['Pixel 7 landscape'], viewport: { width: 926, height: 380 } },
    },
  ],
  webServer: {
    command: `npm run build && npx vite preview --port ${port} --strictPort`,
    port,
    reuseExistingServer: !ci,
    timeout: 120000,
  },
});
