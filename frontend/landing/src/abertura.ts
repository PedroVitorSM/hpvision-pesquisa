import { useEffect, useState } from 'react'

/*
 * A tela de abertura (`#abertura`, no index.html) sai quando as fontes e a foto
 * do hero estão prontas: no mínimo 600 ms, para a marca chegar a se montar, e
 * no máximo 3 s, para rede lenta não prender ninguém. Ao sair, o conteúdo vem
 * de desfocado para nítido, como no aura.build.
 */
const MINIMO = 1600
const TETO = 3200

const espera = (ms: number) => new Promise<void>((pronto) => setTimeout(pronto, ms))
const paginaCarregada = new Promise<void>((pronto) => {
  if (document.readyState === 'complete') pronto()
  else addEventListener('load', () => pronto(), { once: true })
})

// Já vista nesta sessão (`abre-v1.js` marcou `ja-aberta`): a tela nem aparece e o hero entra direto.
const jaVista = document.documentElement.classList.contains('ja-aberta')

export const aberta: Promise<void> = (
  jaVista ? Promise.resolve() : Promise.race([Promise.all([espera(MINIMO), paginaCarregada, document.fonts.ready]), espera(TETO)])
).then(() => {
  const tela = document.getElementById('abertura')
  document.documentElement.classList.add('aberta')
  try {
    sessionStorage.setItem('hpv-aberta', '1')
  } catch {
    /* armazenamento bloqueado: a abertura volta na próxima visita */
  }
  if (!tela) return
  tela.classList.add('saindo')
  setTimeout(() => tela.remove(), 800)
})

/** `true` depois que a abertura saiu: o hero só começa a entrar aí. */
export function useAberta() {
  const [ok, setOk] = useState(false)
  useEffect(() => {
    let vivo = true
    void aberta.then(() => vivo && setOk(true))
    return () => {
      vivo = false
    }
  }, [])
  return ok
}
