import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as KeyboardEventReact,
} from 'react'
import { createPortal } from 'react-dom'
import { motion, useReducedMotion } from 'motion/react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'

import { AvatarDaNira } from './AvatarDaNira'
import { posicaoDoBalao, type Caixa } from './alvo'
import { CELULAR, iniciarPasseio, usePasseio } from './passeioStore'
import { usePosicaoDoAlvo } from './usePosicaoDoAlvo'
import { Button } from '@/components/ui/button'
import { useMediaQuery } from '@/hooks/useIsMobile'
import { cn } from '@/utils/cn'

/** Largura do balão no computador; no celular ele ocupa a base da tela. */
const LARGURA_DO_BALAO = 344
/** Mola sem quique: a Nira e o recorte chegam firmes, sem balançar (painel profissional). */
const MOLA = { type: 'spring', duration: 0.5, bounce: 0.12 } as const

/**
 * O passeio da Nira (decisão 021): escurece a tela, ilumina a parte da parada, a Nira voa até
 * ela e o balão explica. Montado uma vez no `AppLayout`; só desenha enquanto o passeio está ativo.
 */
export function Passeio() {
  const { ativo, indice, paradas, avancar, voltar, encerrar } = usePasseio()
  const parada = ativo ? (paradas[indice] ?? null) : null
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [busca, setBusca] = useSearchParams()

  /* Link direto da apresentação: `?passeio=1` em qualquer tela começa o passeio e some do endereço. */
  useEffect(() => {
    if (busca.get('passeio') !== '1') return
    const semParametro = new URLSearchParams(busca)
    semParametro.delete('passeio')
    setBusca(semParametro, { replace: true })
    iniciarPasseio()
  }, [busca, setBusca])

  /* Ao CHEGAR numa parada com tela própria, vai até ela. Se a pessoa sair por fora (voltar do
     navegador), o passeio não a puxa de volta: fica na parada e reposiciona. */
  useEffect(() => {
    if (parada?.rota && pathname !== parada.rota) navigate(parada.rota)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só na troca de parada
  }, [parada?.id])

  /* Passeio guiado: o resto da página fica `inert` (nem foco nem clique atrás da camada) e,
     ao terminar, o foco volta para onde estava. */
  const camada = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!ativo) return
    const anterior = document.activeElement
    const desligados = [...document.body.children].filter(
      (el): el is HTMLElement =>
        el instanceof HTMLElement && el !== camada.current && !el.hasAttribute('inert'),
    )
    desligados.forEach((el) => el.setAttribute('inert', ''))
    return () => {
      desligados.forEach((el) => el.removeAttribute('inert'))
      const destino =
        anterior instanceof HTMLElement && anterior.isConnected && anterior !== document.body
          ? anterior
          : document.getElementById('conteudo-principal')
      destino?.focus({ preventScroll: true })
    }
  }, [ativo])

  const naRota = !parada?.rota || pathname === parada.rota
  const { caixa, procurando } = usePosicaoDoAlvo(parada, naRota)

  /* O balão espera o alvo só na primeira parada. Depois fica na tela de uma parada à outra (a
     fala troca na hora e ele voa quando o alvo aparece): sumir e voltar tirava o foco do
     Próximo e fazia o leitor de tela ler de novo. */
  const [balaoNaTela, setBalaoNaTela] = useState(false)
  useEffect(() => {
    if (!ativo) setBalaoNaTela(false)
    else if (!procurando) setBalaoNaTela(true)
  }, [ativo, procurando])
  const mostrarBalao = balaoNaTela || !procurando

  useEffect(() => {
    if (!ativo) return
    const tecla = (e: KeyboardEvent) => {
      /* Quem já tratou a tecla manda: o Enter que escolhe "Passeio pela plataforma" no menu da
         conta chega aqui depois de começar o passeio e pularia as boas-vindas. */
      if (e.defaultPrevented) return
      if (e.key === 'Escape') {
        e.preventDefault()
        encerrar('pulado')
        return
      }
      /* Tecla segurada não dispara uma parada atrás da outra, e Alt+← (voltar página do
         navegador), Ctrl e Cmd ficam com quem são. */
      if (e.repeat) {
        /* Enter segurado num botão vira um clique por repetição no navegador: cancela só ele
           (Tab, zoom e outras teclas seguradas seguem normais). */
        if (e.key === 'Enter') e.preventDefault()
        return
      }
      if (e.altKey || e.ctrlKey || e.metaKey) return
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        avancar()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        voltar()
      } else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        avancar()
      }
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [ativo, avancar, voltar, encerrar])

  if (!parada) return null

  return createPortal(
    /* Acima de tudo, até dos avisos (o Sonner usa z-index ~1e9): o passeio é guiado. */
    <div ref={camada} className="fixed inset-0 z-[1000000000]" data-passeio-camada="">
      <Mascara caixa={procurando ? null : caixa} />
      {mostrarBalao ? (
        <Balao
          key="balao"
          caixa={caixa}
          titulo={parada.titulo}
          texto={parada.texto}
          paradaId={parada.id}
          numero={indice + 1}
          total={paradas.length}
          onVoltar={voltar}
          onAvancar={avancar}
          onPular={() => encerrar('pulado')}
        />
      ) : null}
    </div>,
    document.body,
  )
}

/** Tela escura com um recorte arredondado no alvo; o recorte desliza de uma parada à outra. */
function Mascara({ caixa }: { caixa: Caixa | null }) {
  const reduzir = useReducedMotion()
  const transicao = reduzir ? { duration: 0 } : MOLA
  const id = useId()
  const recorte = caixa
    ? { x: caixa.x, y: caixa.y, width: caixa.largura, height: caixa.altura }
    : null
  return (
    <svg
      className="absolute inset-0 size-full"
      data-recorte={caixa ? 'alvo' : 'nenhum'}
      aria-hidden="true"
    >
      <defs>
        <mask id={id}>
          <rect width="100%" height="100%" fill="white" />
          {recorte ? (
            <motion.rect
              rx={16}
              fill="black"
              initial={false}
              animate={recorte}
              transition={transicao}
            />
          ) : null}
        </mask>
      </defs>
      <motion.rect
        width="100%"
        height="100%"
        mask={`url(#${id})`}
        className="fill-slate-950/60 dark:fill-black/70"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2 }}
      />
      {recorte ? (
        <motion.rect
          rx={16}
          fill="none"
          className="stroke-primary"
          strokeWidth={2}
          initial={false}
          animate={recorte}
          transition={transicao}
        />
      ) : null}
    </svg>
  )
}

interface PropsDoBalao {
  caixa: Caixa | null
  titulo: string
  texto: string
  paradaId: string
  numero: number
  total: number
  onVoltar: () => void
  onAvancar: () => void
  onPular: () => void
}

function Balao({
  caixa,
  titulo,
  texto,
  paradaId,
  numero,
  total,
  onVoltar,
  onAvancar,
  onPular,
}: PropsDoBalao) {
  const emCelular = useMediaQuery(CELULAR)
  const reduzir = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const proximo = useRef<HTMLButtonElement>(null)
  const [altura, setAltura] = useState(200)
  const idTitulo = useId()
  const idTexto = useId()
  const ultima = numero === total

  useLayoutEffect(() => {
    /* `offsetHeight`, e não o retângulo: ele vem com a escala de entrada (0,96) e o balão de cima
       ficaria ~8 px colado no alvo. */
    const h = ref.current?.offsetHeight
    if (h && Math.abs(h - altura) > 1) setAltura(h)
  }, [paradaId, altura])

  useEffect(() => {
    /* Foco no Próximo ao abrir e a cada parada. Quem fecha depois não o rouba: o menu da conta,
       por exemplo, só devolve o foco ao seu botão quando termina de sair, e aí o botão está
       dentro do resto da página, `inert`. */
    const t = setTimeout(() => proximo.current?.focus({ preventScroll: true }), 0)
    return () => clearTimeout(t)
  }, [paradaId])

  const tela = { largura: window.innerWidth, altura: window.innerHeight }
  const pos = posicaoDoBalao(caixa, { largura: LARGURA_DO_BALAO, altura }, tela)
  const lado = emCelular ? 'centro' : pos.lado
  const centroDoAlvo = caixa ? caixa.x + caixa.largura / 2 : null
  const apontandoPara =
    lado === 'direita'
      ? 'esquerda'
      : lado === 'esquerda'
        ? 'direita'
        : centroDoAlvo === null
          ? 'centro'
          : centroDoAlvo < pos.x + LARGURA_DO_BALAO / 3
            ? 'esquerda'
            : centroDoAlvo > pos.x + (LARGURA_DO_BALAO * 2) / 3
              ? 'direita'
              : 'centro'

  /* Tab circula dentro do balão: o passeio é guiado, a tela atrás não recebe foco. */
  const prenderFoco = (e: KeyboardEventReact<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !ref.current) return
    const focaveis = [...ref.current.querySelectorAll<HTMLElement>('button:not([disabled])')]
    const primeiro = focaveis[0]
    const ultimo = focaveis.at(-1)
    if (!primeiro || !ultimo) return
    if (e.shiftKey && document.activeElement === primeiro) {
      e.preventDefault()
      ultimo.focus()
    } else if (!e.shiftKey && document.activeElement === ultimo) {
      e.preventDefault()
      primeiro.focus()
    }
  }

  return (
    <motion.div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby={idTitulo}
      aria-describedby={idTexto}
      data-passeio-balao=""
      onKeyDown={prenderFoco}
      className={cn(
        'bg-surface text-foreground border-border shadow-raised absolute rounded-2xl border p-5 pt-9',
        emCelular
          ? 'right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] left-4'
          : 'top-0 left-0',
      )}
      style={emCelular ? undefined : { width: LARGURA_DO_BALAO }}
      initial={{ opacity: 0, scale: 0.96, ...(emCelular ? {} : { x: pos.x, y: pos.y }) }}
      animate={{ opacity: 1, scale: 1, ...(emCelular ? {} : { x: pos.x, y: pos.y }) }}
      transition={reduzir ? { duration: 0.15 } : { ...MOLA, opacity: { duration: 0.2 } }}
    >
      {/* UMA região viva, dentro do diálogo (o VoiceOver descarta a que fica fora de um
          `aria-modal`) e fora da parte que remonta a cada parada: anuncia cada fala nova. */}
      <p aria-live="polite" className="sr-only">
        {`Parada ${numero} de ${total}: ${titulo}. ${texto}`}
      </p>
      <AvatarDaNira
        apontandoPara={apontandoPara}
        className={cn(
          'absolute',
          lado === 'baixo' && '-top-7 left-5',
          lado === 'cima' && '-bottom-7 left-5',
          lado === 'direita' && 'top-5 -left-7',
          lado === 'esquerda' && 'top-5 -right-7',
          lado === 'centro' && '-top-7 left-1/2 -translate-x-1/2',
        )}
      />
      <motion.div
        key={paradaId}
        initial={reduzir ? false : { opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
      >
        <h2
          id={idTitulo}
          className="font-display text-lg leading-tight font-semibold tracking-[-0.01em]"
        >
          {titulo}
        </h2>
        <p
          id={idTexto}
          className="text-foreground-secondary mt-1.5 text-sm leading-relaxed text-pretty"
        >
          {texto}
        </p>
      </motion.div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-3 gap-y-3">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          {Array.from({ length: total }, (_, i) => (
            <span
              key={i}
              className={cn(
                'h-1.5 rounded-full transition-[width,background-color] duration-200 ease-out',
                i === numero - 1 ? 'bg-primary w-4' : 'bg-border w-1.5',
              )}
            />
          ))}
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            onClick={onVoltar}
            disabled={numero === 1}
            className="active:scale-[0.97]"
          >
            Voltar
          </Button>
          <Button ref={proximo} size="sm" onClick={onAvancar} className="active:scale-[0.97]">
            {ultima ? 'Concluir' : 'Próximo'}
          </Button>
        </div>
      </div>
      <button
        type="button"
        onClick={onPular}
        className="text-foreground-muted hover:text-foreground focus-visible:ring-ring absolute top-3 right-3 rounded-md px-1.5 py-0.5 text-xs outline-none focus-visible:ring-2"
      >
        Pular passeio
      </button>
    </motion.div>
  )
}
