/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: { port: 5200, strictPort: false },
  build: {
    // El único chunk > 500 kB es ThreeAvatar (Three.js + R3F, ~260 kB gzip), que se carga
    // de forma diferida solo al mostrar un avatar 3D. No forma parte de la carga inicial.
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        // Librerías en chunks separados: mejor caché entre versiones.
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return undefined
          if (/[\\/](react|react-dom|scheduler|react-router)[\\/]/.test(id)) return 'react'
          if (/[\\/](motion|framer-motion|motion-dom|motion-utils)[\\/]/.test(id)) return 'motion'
          // Motor 3D: sin chunk manual. Así el empaquetador lo agrupa con ThreeAvatar (carga
          // diferida) y no lo enlaza desde los chunks iniciales (un chunk manual compartía un
          // helper con `vendor` y forzaba la precarga de ~256 KB gzip).
          if (/[\\/](three|@react-three|its-fine|suspend-react|react-use-measure|use-sync-external-store)[\\/]/.test(id))
            return undefined
          return 'vendor'
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/tests/**/*.test.{ts,tsx}'],
    setupFiles: ['src/tests/setup.ts'],
  },
})
