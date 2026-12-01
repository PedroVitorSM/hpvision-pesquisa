import { useEffect, useState } from 'react'

import { caixaComFolga, comoRolar, encontrarAlvo, esperarAlvo, type Caixa } from './alvo'
import { CELULAR } from './passeioStore'
import type { Parada } from './roteiro'

/** Quadros seguidos sem mudança para dar a tela por parada (~1/3 s a 60 Hz). */
const QUADROS_PARADOS = 20
/** Com a tela parada, uma olhada a cada 250 ms pega o que mexe sem rolar nem redimensionar. */
const CHECAGEM_LENTA_MS = 250

/** A parte útil da tela: no celular o balão fica preso embaixo e cobre o que está atrás dele. */
function telaUtil(): { largura: number; altura: number } {
  const balao = window.matchMedia(CELULAR).matches
    ? document.querySelector<HTMLElement>('[data-passeio-balao]')
    : null
  return {
    largura: window.innerWidth,
    altura: balao ? balao.getBoundingClientRect().top : window.innerHeight,
  }
}

const iguais = (a: Caixa | null, b: Caixa | null) =>
  a === b ||
  (!!a &&
    !!b &&
    Math.abs(a.x - b.x) < 0.5 &&
    Math.abs(a.y - b.y) < 0.5 &&
    Math.abs(a.largura - b.largura) < 0.5 &&
    Math.abs(a.altura - b.altura) < 0.5)

/**
 * Onde está o alvo da parada, com folga, enquanto ela dura. Espera a rota bater (`naRota`),
 * procura o alvo por até 1,5 s, rola até ele se precisar e acompanha: mede a cada quadro enquanto
 * a tela mexe e, com ela parada, só a cada 250 ms (rolar ou redimensionar acorda na hora). Se a
 * tela remonta o alvo (troca de layout), segue o novo. Sem alvo: `caixa` nula e balão no centro.
 */
export function usePosicaoDoAlvo(
  parada: Parada | null,
  naRota: boolean,
): { caixa: Caixa | null; procurando: boolean } {
  const [estado, setEstado] = useState<{ caixa: Caixa | null; procurando: boolean }>({
    caixa: null,
    procurando: true,
  })

  useEffect(() => {
    if (!parada) {
      setEstado({ caixa: null, procurando: false })
      return
    }
    /* Procurando, a última caixa fica: o balão espera onde está, em vez de pular para o centro
       e voltar (o recorte some enquanto isso). */
    const procurar = () => setEstado((atual) => ({ caixa: atual.caixa, procurando: true }))
    if (!naRota) {
      /* A tela da parada ainda não abriu, ou a pessoa saiu dela por fora (voltar do navegador).
         Nunca prender: depois do mesmo prazo do alvo, o balão vai para o centro. */
      procurar()
      const prazo = setTimeout(() => setEstado({ caixa: null, procurando: false }), 1500)
      return () => clearTimeout(prazo)
    }
    const id = parada.alvo
    if (!id) {
      setEstado({ caixa: null, procurando: false })
      return
    }
    procurar()
    const procura = new AbortController()
    let vivo = true
    let quadro = 0
    let relogio: ReturnType<typeof setTimeout> | undefined
    let acordar = () => {}

    void esperarAlvo(id, { sinal: procura.signal }).then((achado) => {
      if (!vivo) return
      if (!achado) {
        setEstado({ caixa: null, procurando: false })
        return
      }
      let el = achado
      /* Decide ao achar e de novo cada vez que a tela assenta: o alvo achado com a tela ainda
         carregando pode ser empurrado para fora dela quando os dados chegam. No celular o balão
         cobre a metade de baixo, então o topo do alvo vai para cima. */
      const rolarSePreciso = () => {
        const rolar = comoRolar(el.getBoundingClientRect(), telaUtil())
        if (rolar)
          el.scrollIntoView({
            block: window.matchMedia(CELULAR).matches ? 'start' : rolar,
            behavior: 'smooth',
          })
      }
      rolarSePreciso()

      let anterior: Caixa | null | undefined
      let parados = 0
      const medir = () => {
        quadro = 0
        relogio = undefined
        if (!vivo) return
        let r = el.getBoundingClientRect()
        if (!el.isConnected || r.width === 0) {
          const outro = encontrarAlvo(id)
          if (outro) {
            el = outro
            r = el.getBoundingClientRect()
          }
        }
        const caixa = el.isConnected && r.width > 0 ? caixaComFolga(r) : null
        parados = anterior !== undefined && iguais(anterior, caixa) ? parados + 1 : 0
        anterior = caixa
        setEstado((atual) =>
          iguais(atual.caixa, caixa) && !atual.procurando ? atual : { caixa, procurando: false },
        )
        if (parados === QUADROS_PARADOS && caixa) rolarSePreciso()
        if (parados < QUADROS_PARADOS) quadro = requestAnimationFrame(medir)
        else relogio = setTimeout(medir, CHECAGEM_LENTA_MS)
      }
      acordar = () => {
        if (quadro || !vivo) return
        clearTimeout(relogio)
        parados = 0
        quadro = requestAnimationFrame(medir)
      }
      medir()
    })

    /* Rolagem de qualquer caixa da página (captura) e mudança de tamanho da janela. */
    const aoMexer = () => acordar()
    window.addEventListener('scroll', aoMexer, { capture: true, passive: true })
    window.addEventListener('resize', aoMexer)
    return () => {
      vivo = false
      procura.abort()
      cancelAnimationFrame(quadro)
      clearTimeout(relogio)
      window.removeEventListener('scroll', aoMexer, { capture: true })
      window.removeEventListener('resize', aoMexer)
    }
  }, [parada, naRota])

  return estado
}
