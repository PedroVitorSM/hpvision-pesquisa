import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

/**
 * Um arranjo candidato: o nome dele e as partes que ele mostra.
 *
 * A ordem da lista é a ordem de preferência — do mais completo ao mais enxuto.
 * O último é o piso: ele é escolhido quando nenhum outro cabe, então precisa
 * caber em qualquer largura que a aplicação suporte.
 */
export interface ArranjoCandidato<A extends string> {
  nome: A
  partes: readonly string[]
}

interface Opcoes<A extends string> {
  arranjos: readonly ArranjoCandidato<A>[]
  /** Recuo interno do contêiner das partes, por lado, em pixels. */
  recuo: number
  /** Espaço entre duas partes vizinhas, em pixels. */
  espaco: number
  /**
   * Folga exigida antes de aceitar um arranjo.
   *
   * Existe por dois motivos: largura medida é subpixel e arredonda, e um bloco
   * que encosta exatamente na borda disponível lê como apertado mesmo sem
   * transbordar.
   */
  folga?: number
  /**
   * Muda quando o CONTEÚDO das partes muda (rótulos, idioma, permissões).
   *
   * É uma string, e não um array de dependências, para que a assinatura do
   * efeito seja estável — um array literal na chamada mudaria de identidade a
   * cada render e reinscreveria o observador sem necessidade.
   */
  chave?: string
}

/**
 * O arranjo-piso: o último da lista.
 *
 * Lança em lista vazia porque isso é erro de programação, não condição de
 * execução — um componente sem nenhum arranjo candidato não tem o que renderizar,
 * e devolver `undefined` só empurraria a falha para longe da causa.
 */
function pisoDe<A extends string>(lista: readonly ArranjoCandidato<A>[]): ArranjoCandidato<A> {
  const ultimo = lista[lista.length - 1]
  if (!ultimo) throw new Error('useArranjoPorMedida: a lista de arranjos não pode ser vazia')
  return ultimo
}

/**
 * Escolhe um arranjo pelo espaço que existe, não pela largura da tela.
 *
 * ## Por que medir, e não perguntar ao breakpoint
 *
 * `md:` responde "que tamanho tem a janela". A pergunta de uma barra de
 * navegação é outra: "estes rótulos cabem lado a lado". As duas divergem — um
 * tablet em retrato e uma janela de desktop dividida ao meio têm a mesma
 * largura, e nada garante que o rótulo mais longo meça o mesmo nas duas, porque
 * a fonte variável carrega depois do primeiro quadro e os rótulos vêm de dados.
 * Com breakpoint, trocar um item de `navigation.ts` exigiria revisar os
 * breakpoints — e ninguém lembraria.
 *
 * ## Por que um espelho, e não medir o próprio bloco
 *
 * A tentação é perguntar se o bloco transbordou. Não funciona: ao esconder uma
 * parte ele deixa de transbordar, o arranjo volta para o completo, transborda
 * de novo — o laço oscila para sempre. A medida tem de ser independente do
 * arranjo em vigor.
 *
 * Daí o espelho: quem usa este hook renderiza uma cópia inerte e invisível com
 * TODAS as partes, em `w-max`, e registra cada uma por `registrar(nome)`. Essa
 * cópia mede sempre o mesmo, qualquer que seja o arranjo escolhido, então a
 * decisão é estável por construção.
 *
 * ```tsx
 * const { arranjo, containerRef, registrar } = useArranjoPorMedida(OPCOES)
 * // …
 * <div ref={containerRef}>
 *   <div aria-hidden inert className="invisible absolute w-max …">
 *     <Marca ref={registrar('marca')} />
 *     <Links ref={registrar('links')} />
 *   </div>
 *   <nav>{arranjo !== 'compacto' ? <Links /> : null}</nav>
 * </div>
 * ```
 */
export function useArranjoPorMedida<A extends string>(opcoes: Opcoes<A>) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const partesRef = useRef(new Map<string, HTMLElement>())

  /*
   * A configuração vive num ref, e não nas dependências de `medir`.
   *
   * Assim quem chama pode passar um objeto literal sem que `medir` troque de
   * identidade a cada render — o que reinscreveria o ResizeObserver e o
   * `document.fonts.ready` em todo ciclo.
   */
  const opcoesRef = useRef(opcoes)
  opcoesRef.current = opcoes

  /*
   * Começa no arranjo mais enxuto: é o único que cabe em qualquer largura,
   * então o primeiro quadro nunca transborda. A medida acontece em
   * `useLayoutEffect`, antes da pintura, e a promoção para um arranjo maior não
   * chega a aparecer como troca.
   */
  const [arranjo, setArranjo] = useState<A>(() => pisoDe(opcoes.arranjos).nome)

  const registrar = useCallback(
    (parte: string) => (elemento: HTMLElement | null) => {
      if (elemento) partesRef.current.set(parte, elemento)
      else partesRef.current.delete(parte)
    },
    [],
  )

  const medir = useCallback(() => {
    const container = containerRef.current
    if (!container) return

    const { arranjos, recuo, espaco, folga = 12 } = opcoesRef.current
    const mapa = partesRef.current

    const necessaria = (partes: readonly string[]) => {
      const larguras = partes
        .map((parte) => mapa.get(parte)?.offsetWidth ?? 0)
        .filter((largura) => largura > 0)
      if (larguras.length === 0) return 0
      const soma = larguras.reduce((total, largura) => total + largura, 0)
      return recuo * 2 + soma + espaco * (larguras.length - 1)
    }

    const piso = pisoDe(arranjos)
    /* Espelho ainda não pintou: não há medida, e chutar seria pior que esperar. */
    if (necessaria(piso.partes) === 0) return

    const disponivel = container.clientWidth - folga
    const escolhido = arranjos.find((a) => disponivel >= necessaria(a.partes)) ?? piso
    setArranjo(escolhido.nome)
  }, [])

  useLayoutEffect(() => {
    medir()
  }, [medir, opcoes.chave])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const observador = new ResizeObserver(medir)
    observador.observe(container)

    /*
     * A Manrope é variável e carrega depois do primeiro quadro. Medida feita na
     * fonte de recurso descreve outro texto — em geral mais estreito, o que
     * escolheria um arranjo largo demais para o que a fonte real ocupa.
     *
     * O `catch` existe porque `fonts.ready` pode rejeitar (timeout do
     * carregamento em rede ruim) — sem ele, a rejeição vira erro não tratado
     * de promise. Sem FontFaceSet, o bloco inteiro é pulado: o `medir` do
     * ResizeObserver cobre o caso.
     */
    let vivo = true
    if (document.fonts) {
      void document.fonts.ready
        .then(() => {
          if (vivo) medir()
        })
        .catch(() => {
          /* A próxima medição vem do ResizeObserver; nada a fazer aqui. */
        })
    }

    return () => {
      vivo = false
      observador.disconnect()
    }
  }, [medir])

  return { arranjo, containerRef, registrar }
}
