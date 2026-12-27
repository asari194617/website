import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4173';
const cloudflareURL = 'http://127.0.0.1:4174';

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: Boolean(process.env.CI),
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { ...devices['Desktop Chrome'], baseURL, trace: 'retain-on-failure' },
  projects: [
    { name: 'site', testIgnore: 'cloudflare.spec.ts' },
    {
      name: 'cloudflare',
      testMatch: 'cloudflare.spec.ts',
      use: { baseURL: cloudflareURL, javaScriptEnabled: false },
    },
  ],
  webServer: [
    {
      command:
        'vite preview --mode e2e --host 127.0.0.1 --port 4173 --strictPort',
      url: baseURL,
      reuseExistingServer: false,
    },
    {
      command:
        'npm run build && npm run preview -- --host 127.0.0.1 --port 4174 --strictPort',
      url: cloudflareURL,
      reuseExistingServer: false,
    },
  ],
});
