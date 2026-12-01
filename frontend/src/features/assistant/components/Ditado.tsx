import { Hint } from '@/components/ui/tooltip'
import { useEffect, useRef, useState } from 'react'
import { Check, X } from 'lucide-react'

import { assistantService } from '@/services'

export type EstadoDoDitado = 'parado' | 'gravando' | 'transcrevendo'

/**
 * O ditado da Nira, como nos chats de IA: grava, mostra a onda e o tempo, e na
 * conclusão o servidor transcreve (Whisper) e o modelo da Nira escreve o texto final.
 *
 * `aoTranscrever` fica num ref: o texto chega depois de uma ida ao servidor, e
 * o callback da renderização em que a gravação começou já pode estar velho.
 */
export function useDitado(aoTranscrever: (texto: string) => void) {
  const [estado, setEstado] = useState<EstadoDoDitado>('parado')
  const [erro, setErro] = useState<string | null>(null)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [inicio, setInicio] = useState(0)
  const gravador = useRef<MediaRecorder | null>(null)
  const descartar = useRef(false)
  const callback = useRef(aoTranscrever)
  callback.current = aoTranscrever

  /* Saiu da tela gravando: solta o microfone sem transcrever. */
  useEffect(
    () => () => {
      descartar.current = true
      if (gravador.current?.state === 'recording') gravador.current.stop()
    },
    [],
  )

  const iniciar = async () => {
    setErro(null)
    let fluxo: MediaStream
    try {
      fluxo = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      setErro('Sem acesso ao microfone. Libere o microfone no navegador e tente de novo.')
      return
    }
    const r = new MediaRecorder(fluxo)
    const pedacos: BlobPart[] = []
    descartar.current = false
    r.ondataavailable = (ev) => {
      if (ev.data.size > 0) pedacos.push(ev.data)
    }
    r.onstop = () => {
      fluxo.getTracks().forEach((t) => t.stop())
      setStream(null)
      if (descartar.current) {
        setEstado('parado')
        return
      }
      setEstado('transcrevendo')
      const leitor = new FileReader()
      leitor.onloadend = () => {
        const base64 = typeof leitor.result === 'string' ? leitor.result : ''
        assistantService
          .transcrever(base64)
          .then((texto) => {
            if (texto.trim()) callback.current(texto.trim())
            else setErro('Não deu para entender o áudio. Tente falar mais perto do microfone.')
          })
          .catch((falha: unknown) =>
            setErro(
              falha instanceof Error ? falha.message : 'Não foi possível transcrever o áudio.',
            ),
          )
          .finally(() => setEstado('parado'))
      }
      leitor.readAsDataURL(new Blob(pedacos, { type: r.mimeType || 'audio/webm' }))
    }
    gravador.current = r
    r.start()
    setStream(fluxo)
    setInicio(Date.now())
    setEstado('gravando')
  }

  return {
    estado,
    erro,
    stream,
    inicio,
    iniciar: () => void iniciar(),
    concluir: () => gravador.current?.stop(),
    cancelar: () => {
      descartar.current = true
      gravador.current?.stop()
    },
    limparErro: () => setErro(null),
  }
}

const BARRAS = 56

function tempo(segundos: number) {
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`
}

/** A barra de gravação: a onda do microfone correndo, o tempo, cancelar e concluir. */
export function BarraDeGravacao({
  stream,
  inicio,
  onCancelar,
  onConcluir,
}: {
  stream: MediaStream | null
  inicio: number
  onCancelar: () => void
  onConcluir: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [segundos, setSegundos] = useState(0)

  useEffect(() => {
    const id = window.setInterval(() => setSegundos(Math.floor((Date.now() - inicio) / 1000)), 250)
    return () => window.clearInterval(id)
  }, [inicio])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!stream || !canvas || typeof AudioContext === 'undefined') return
    const audio = new AudioContext()
    const analisador = audio.createAnalyser()
    analisador.fftSize = 512
    audio.createMediaStreamSource(stream).connect(analisador)
    const amostras = new Uint8Array(analisador.fftSize)
    const niveis: number[] = []
    const desenho = canvas.getContext('2d')
    let quadro = 0
    let passo = 0

    const desenhar = () => {
      quadro = requestAnimationFrame(desenhar)
      if (!desenho) return
      const dpr = window.devicePixelRatio || 1
      const largura = canvas.clientWidth
      const altura = canvas.clientHeight
      if (canvas.width !== largura * dpr) canvas.width = largura * dpr
      if (canvas.height !== altura * dpr) canvas.height = altura * dpr

      /* Um nível a cada 3 quadros: a onda anda como a dos apps de voz. */
      if (passo++ % 3 === 0) {
        analisador.getByteTimeDomainData(amostras)
        let soma = 0
        for (const v of amostras) soma += ((v - 128) / 128) ** 2
        niveis.push(Math.min(1, Math.sqrt(soma / amostras.length) * 4))
        if (niveis.length > BARRAS) niveis.shift()
      }

      desenho.setTransform(dpr, 0, 0, dpr, 0, 0)
      desenho.clearRect(0, 0, largura, altura)
      desenho.fillStyle = getComputedStyle(canvas).color
      const vao = largura / BARRAS
      niveis.forEach((nivel, i) => {
        const h = Math.max(3, nivel * altura)
        const x = largura - (niveis.length - i) * vao
        desenho.beginPath()
        desenho.roundRect(x, (altura - h) / 2, Math.max(2, vao * 0.55), h, 2)
        desenho.fill()
      })
    }
    desenhar()

    return () => {
      cancelAnimationFrame(quadro)
      void audio.close()
    }
  }, [stream])

  return (
    <div className="flex items-center gap-2.5" role="status" aria-live="polite">
      <Hint content="Cancelar">
        <button
          type="button"
          onClick={onCancelar}
          aria-label="Cancelar gravação"
          className="border-iris-borda bg-iris-painel text-iris-texto-2 hover:text-iris-texto flex size-9 shrink-0 items-center justify-center rounded-lg border transition-colors"
        >
          <X className="size-4" />
        </button>
      </Hint>
      <span
        className="bg-status-critical size-2 shrink-0 animate-pulse rounded-full"
        aria-hidden="true"
      />
      <canvas ref={canvasRef} aria-hidden="true" className="text-iris-acento h-9 min-w-0 flex-1" />
      <span className="text-micro text-iris-texto-2 w-10 shrink-0 text-right tabular-nums">
        <span className="sr-only">Gravando, </span>
        {tempo(segundos)}
      </span>
      <Hint content="Concluir">
        <button
          type="button"
          onClick={onConcluir}
          aria-label="Concluir gravação e transcrever"
          className="bg-iris-acento text-iris-sobre-acento hover:bg-iris-acento-claro flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors"
        >
          <Check className="size-4" />
        </button>
      </Hint>
    </div>
  )
}
