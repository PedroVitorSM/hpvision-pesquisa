import { useCallback, useEffect, useRef, useState } from 'react'

/** Espera entre dois reenvios do mesmo código, em segundos. */
const ESPERA_SEGUNDOS = 60
const PREFIXO = 'hpvision.reenvio'

function ler(proposito: string): number {
  try {
    const valor = sessionStorage.getItem(`${PREFIXO}.${proposito}`)
    const hora = valor ? Number(valor) : 0
    return Number.isFinite(hora) ? hora : 0
  } catch {
    return 0
  }
}

function gravar(proposito: string, hora: number): void {
  try {
    sessionStorage.setItem(`${PREFIXO}.${proposito}`, String(hora))
  } catch {
    /* Sem sessionStorage a espera simplesmente não persiste entre passos. */
  }
}

function restante(hora: number): number {
  if (!hora) return 0
  const decorridos = Math.floor((Date.now() - hora) / 1000)
  return Math.max(0, ESPERA_SEGUNDOS - decorridos)
}

/**
 * Contagem regressiva do "Não recebi o código" — `Rg`/`Fg`/`Ig`/`Lg` do gabarito.
 *
 * A espera fica no `sessionStorage` por propósito (`verificacao`,
 * `recuperacao`): trocar de passo não zera o intervalo, e recarregar a página
 * tampouco devolve o botão antes da hora.
 */
export function useEsperaDeReenvio(proposito: string) {
  const [segundos, setSegundos] = useState(() => restante(ler(proposito)))
  const timer = useRef<number | null>(null)

  const parar = useCallback(() => {
    if (timer.current !== null) {
      window.clearInterval(timer.current)
      timer.current = null
    }
  }, [])

  useEffect(() => {
    if (segundos <= 0) {
      parar()
      return
    }
    if (timer.current === null) {
      timer.current = window.setInterval(() => {
        setSegundos(restante(ler(proposito)))
      }, 1000)
      return parar
    }
  }, [segundos, proposito, parar])

  const registrarEnvio = useCallback(() => {
    gravar(proposito, Date.now())
    setSegundos(ESPERA_SEGUNDOS)
  }, [proposito])

  return { segundos, esperando: segundos > 0, registrarEnvio }
}
