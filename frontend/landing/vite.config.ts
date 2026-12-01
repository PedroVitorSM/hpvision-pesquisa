import { fileURLToPath } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/*
 * Landing pública do HPVISION (spec 2026-10-08).
 *
 * Projeto à parte do app: o backend entrega este `dist` em `/`, e os assets
 * moram em `/landing-assets` para não colidir com o `/assets` do app compilado.
 * Os números vêm em build do mesmo `br-mesh.json` que o app usa.
 */
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: '/',
  resolve: {
    alias: {
      '@mesh': fileURLToPath(new URL('../src/assets/geo/br-mesh.json', import.meta.url)),
    },
  },
  build: {
    assetsDir: 'landing-assets',
    target: 'es2022',
    // Termos e Privacidade são páginas da landing (mesmo visual); o backend as entrega em /termos e /privacidade.
    rollupOptions: {
      input: {
        index: fileURLToPath(new URL('index.html', import.meta.url)),
        termos: fileURLToPath(new URL('termos.html', import.meta.url)),
        privacidade: fileURLToPath(new URL('privacidade.html', import.meta.url)),
      },
    },
  },
  server: { port: 5191 },
})
