import { defineConfig } from '@playwright/test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 90000,
  reporter: [['list'], ['html', {open: 'never'}]],
  use: {baseURL: 'http://127.0.0.1:5173', viewport: {width: 1440, height: 1000}, trace: 'retain-on-failure'},
  webServer: [
    {command: 'python -m uvicorn app.main:app --host 127.0.0.1 --port 8000', cwd: '../backend',
     url: 'http://127.0.0.1:8000/docs', reuseExistingServer: false, timeout: 30000,
     env: {DATABASE_PATH: join(tmpdir(), 'gather-e2e-' + process.pid + '.db'),
       JWT_SECRET: 'only-for-isolated-browser-tests-long-enough',
       ADMIN_EMAIL: 'organizer@example.test', ADMIN_PASSWORD: 'test-password-123'}},
    {command: 'npm run dev -- --host 127.0.0.1 --port 5173 --strictPort',
      url: 'http://127.0.0.1:5173', reuseExistingServer: false, timeout: 30000,
      env: {VITE_API_URL: 'http://127.0.0.1:8000/api'}}
  ]
});
