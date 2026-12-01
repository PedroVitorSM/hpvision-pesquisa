import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'

import './styles/globals.css'
import './styles/redesenho.css'

import { AppProviders } from '@/app/providers'
import { router } from '@/app/router'
import { PRECISA_DOS_MOCKS } from '@/services/environment'
import { initTheme } from '@/stores/themeStore'

// O tema é aplicado antes do primeiro paint, para não haver piscada de tema.
initTheme()

/**
 * Sobe o Service Worker de demonstração em SEGUNDO PLANO.
 *
 * Isto já foi `await` na frente do `render`, e era o defeito mais caro do
 * carregamento: o `#root` do HTML é vazio, então a tela ficava BRANCA enquanto
 * 186 kB comprimidos de MSW chegavam e um Service Worker era registrado. A
 * landing, que não faz uma única chamada de API, pagava a espera inteira por
 * nada — e, em produção, pagava por um worker de zero regras (ver
 * `PRECISA_DOS_MOCKS`).
 *
 * Renderizar antes é seguro porque a recuperação já existia e estava ligada:
 * `AppProviders` assina `onMocksReady` e refaz TODAS as consultas no instante
 * em que a interceptação passa a valer. Uma tela que tenha carregado cedo
 * demais cai no próprio estado de erro por um momento e se conserta sozinha —
 * em vez de a aplicação inteira esperar por ela.
 *
 * Nada aqui é `await`: quem chama segue em frente.
 */
function subirMocks(): void {
  if (!PRECISA_DOS_MOCKS) return

  void import('@/mocks/browser')
    .then(({ startMockServer }) => startMockServer())
    .then((pronto) => {
      if (!pronto) {
        console.warn(
          '[HPVISION] O Service Worker de dados de demonstração não respondeu a tempo. A interface continua de pé, mas as consultas podem falhar até ele subir.',
        )
      }
    })
    .catch((erro: unknown) => {
      // Sem o Service Worker as consultas falham, mas cada tela sabe mostrar o
      // próprio estado de erro — melhor isso do que uma página em branco.
      console.error('[HPVISION] Não foi possível iniciar os dados de demonstração.', erro)
    })
}

subirMocks()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
)
