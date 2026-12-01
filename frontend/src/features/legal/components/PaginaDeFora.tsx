import { useEffect, type ComponentType } from 'react'

const CHAVE = 'hpv-fora'

/**
 * Termos e Privacidade moram na landing desde 2026-10-21 — `hpvFora` do
 * gabarito.
 *
 * O backend entrega `/termos` e `/privacidade` como páginas da landing; dentro
 * do app, a rota recarrega o documento nesse endereço. Se o backend não servir
 * a landing, a recarga cai de novo aqui: a marca em `sessionStorage` impede o
 * laço e mostra a página antiga do app.
 */
export function PaginaDeFora({ para, antiga: Antiga }: { para: string; antiga: ComponentType }) {
  let jaTentou = false
  try {
    // A marca vale só alguns segundos: serve para quebrar o laço de recarga, não para
    // esconder a landing de quem volta de /termos pelo botão "voltar".
    const [rota, quando] = (sessionStorage.getItem(CHAVE) ?? '').split('|')
    jaTentou = rota === para && Date.now() - Number(quando) < 10_000
  } catch {
    /* Sem armazenamento: tenta sair uma vez. */
  }

  useEffect(() => {
    if (jaTentou) return
    try {
      sessionStorage.setItem(CHAVE, `${para}|${Date.now()}`)
    } catch {
      /* idem */
    }
    window.location.replace(para)
  }, [jaTentou, para])

  return jaTentou ? <Antiga /> : null
}
