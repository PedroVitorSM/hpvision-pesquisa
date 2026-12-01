import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { meService } from '@/services'
import { useAuthStore } from '@/stores/authStore'
import { useThemeStore } from '@/stores/themeStore'
import { useUIStore } from '@/stores/uiStore'

/** Quanto esperar depois do último ajuste antes de gravar. */
const ESPERA_MS = 700

/**
 * Preferências no servidor, e não só neste navegador.
 *
 * ## Por que os dois lados
 *
 * As lojas locais continuam sendo a verdade da RENDERIZAÇÃO — mexer num switch
 * tem que responder no mesmo quadro, e esperar a rede para trocar o tema seria
 * um passo para trás. O servidor é a verdade da PESSOA: quem ajustou a
 * densidade no computador do trabalho encontra a mesma densidade em casa.
 *
 * ## O laço que não acontece
 *
 * Aplicar o que veio do servidor muda as lojas, e mudança de loja dispara
 * gravação — o que devolveria ao servidor o que ele acabou de mandar, para
 * sempre. `aplicado` corta isso: nada sobe antes de a carga inicial terminar, e
 * a própria aplicação não conta como ajuste da pessoa.
 */
export function usePreferencias(): void {
  const autenticado = useAuthStore((state) => state.user !== null)
  const aplicado = useRef(false)
  /* Pede uma subida quando a marca do passeio feita antes da resposta não estava no servidor. */
  const [reenvio, setReenvio] = useState(0)

  const tema = useThemeStore((state) => state.preference)
  const densidade = useUIStore((state) => state.density)
  const telaInicial = useUIStore((state) => state.startPage)
  const lateralRecolhida = useUIStore((state) => state.sidebarCollapsed)
  const alertas = useUIStore((state) => state.alertas)
  const passeioVisto = useUIStore((state) => state.passeioVisto)

  /* ------------------------------------------------------------ a descida */
  useEffect(() => {
    if (!autenticado) {
      aplicado.current = false
      useUIStore.getState().setPreferenciasProntas(false)
      return
    }
    let cancelado = false
    let subirOPasseio = false

    void meService
      .preferencias()
      .then((preferencias) => {
        if (cancelado) return
        if (preferencias.tema)
          useThemeStore.getState().setPreference(preferencias.tema, { animar: false })
        /* O servidor é a verdade do "já viu": sem isto, o de outra conta neste navegador vazaria.
           A exceção é a marca feita nesta conta antes de ele responder (passeio encerrado com o
           servidor acordando, inclusive de um roteiro com versão nova): ela vale e sobe. */
        const doServidor = preferencias.passeio?.geral ?? null
        const antes = useUIStore.getState().passeioVistoAntesDoServidor
        subirOPasseio = antes !== null && antes !== doServidor
        useUIStore.getState().aplicarDoServidor({
          ...(preferencias.densidade ? { density: preferencias.densidade } : {}),
          ...(preferencias.telaInicial ? { startPage: preferencias.telaInicial } : {}),
          ...(preferencias.lateralRecolhida !== undefined
            ? { sidebarCollapsed: preferencias.lateralRecolhida }
            : {}),
          ...(preferencias.alertas ? { alertas: preferencias.alertas } : {}),
          passeioVisto: antes ?? doServidor,
        })
      })
      .catch(() => {
        /* Servidor fora do ar: as preferências locais seguem valendo. */
      })
      .finally(() => {
        if (cancelado) return
        aplicado.current = true
        useUIStore.getState().setPreferenciasProntas(true)
        if (subirOPasseio) setReenvio((n) => n + 1)
      })

    return () => {
      cancelado = true
    }
  }, [autenticado])

  /* -------------------------------------------------------------- a subida */
  useEffect(() => {
    if (!autenticado || !aplicado.current) return
    const relogio = setTimeout(() => {
      void meService
        .salvarPreferencias({
          tema,
          densidade,
          telaInicial,
          lateralRecolhida,
          alertas,
          /* PUT substitui tudo: sem isto, trocar o tema apagaria o "já viu" do passeio. */
          ...(passeioVisto ? { passeio: { geral: passeioVisto } } : {}),
        })
        .catch(() => {
          /* A preferência já vale aqui; o aviso diz que não subiu (id fixo: um só, não empilha). */
          toast.error('Não foi possível salvar suas preferências na conta.', {
            id: 'preferencias-servidor',
            description: 'Elas continuam valendo neste navegador.',
          })
        })
    }, ESPERA_MS)
    return () => clearTimeout(relogio)
  }, [autenticado, tema, densidade, telaInicial, lateralRecolhida, alertas, passeioVisto, reenvio])
}
