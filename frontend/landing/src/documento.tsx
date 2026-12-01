import '@fontsource-variable/manrope'
import './styles.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { Legal, type Pagina } from './Legal'

// O app manda para cá com um aviso em `hpv-fora` (contra laço de redirecionamento); chegou, limpa.
try {
  sessionStorage.removeItem('hpv-fora')
} catch {
  /* armazenamento bloqueado: nada a limpar */
}

const pagina = (document.body.dataset.pagina ?? 'termos') as Pagina

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Legal pagina={pagina} />
  </StrictMode>,
)
