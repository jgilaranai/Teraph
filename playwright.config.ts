import { defineConfig, devices } from '@playwright/test'

/**
 * E2E de TERAPH. Usa el Chrome instalado en el equipo (channel: 'chrome'),
 * así que no descarga navegadores. Arranca su propio servidor en el puerto 5300.
 */
export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:5300',
    viewport: { width: 1920, height: 1080 },
    locale: 'es-ES',
    trace: 'off',
  },
  projects: [
    { name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1920, height: 1080 } } },
  ],
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5300 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:5300',
    reuseExistingServer: false,
    timeout: 60_000,
  },
})
