/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import { configDefaults } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

import { ROTAS_DE_DADOS } from './src/services/rotasDeDados.ts'

/**
 * Onde mora a API epidemiológica em desenvolvimento.
 *
 * O proxy existe para que o navegador continue chamando `/api` — mesma origem,
 * sem CORS, exatamente como em produção. Trocar isto por uma URL absoluta no
 * `.env` faria o desenvolvimento divergir do que é servido de verdade.
 */
const API_DE_DADOS = process.env.API_DADOS_URL ?? 'http://127.0.0.1:3001'

/** O backend operacional (Postgres): login, perfil, alertas, administração. */
const BACKEND = process.env.BACKEND_URL ?? 'http://127.0.0.1:3001'

/* Os mesmos prefixos de `ehRotaDeDados`, em regex: o Vite aceita chave `^…`. */
const DADOS = `^/api(?:${ROTAS_DE_DADOS.join('|')})(?:[/?]|$)`

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Porta fixa do projeto, para não brigar com outros Vite na 5173. Se ela
    // estiver ocupada o Vite avisa e sobe na próxima livre.
    port: 5190,
    strictPort: false,
    /*
     * Sondagem, e só dentro do contêiner.
     *
     * Um bind mount não propaga evento de arquivo do host para o contêiner: o
     * inotify do Linux não enxerga a escrita que aconteceu do lado de fora. Sem
     * sondar, a recarga quente nunca dispara e a tela fica velha sem dizer por
     * quê. Rodando direto no host, os eventos chegam sozinhos — e aí sondar só
     * gastaria CPU acordando a cada intervalo, por isso a variável.
     */
    watch: process.env.VITE_SONDAGEM === 'true' ? { usePolling: true, interval: 300 } : undefined,
    proxy: {
      /*
       * Os caminhos científicos vão à API epidemiológica; o resto de `/api`
       * (auth, me, alertas, admin, Assistente) ao backend. O cliente chama
       * `/api` na mesma origem para os dois, como em produção, onde o backend
       * serve o site e encaminha ele mesmo as rotas de dados. A ordem importa:
       * o Vite usa a primeira chave que casa.
       */
      [DADOS]: { target: API_DE_DADOS, changeOrigin: true },
      '/api': { target: BACKEND, changeOrigin: true },
      '/arquivos': { target: BACKEND, changeOrigin: true },
      /* A landing mora no backend; sem isto `/` caía no SPA e ia parar no popup de login. */
      '^/(inicio|landing|termos|privacidade)?$': { target: BACKEND, changeOrigin: true },
      '/landing-assets': { target: BACKEND, changeOrigin: true },
      '/fotos': { target: BACKEND, changeOrigin: true },
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    // A landing e a pasta da reconstrução têm suítes e configs próprias.
    exclude: [...configDefaults.exclude, 'landing/**', 'reconstrucao/**'],
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
})
