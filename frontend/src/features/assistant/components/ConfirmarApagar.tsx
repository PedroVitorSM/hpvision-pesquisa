import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'

export type AlvoDeApagar = { tipo: 'conversa'; id: string } | { tipo: 'mensagem'; id: string }

/** Confirmação antes de apagar uma fala ou a conversa inteira — não dá para desfazer. */
export function ConfirmarApagar({
  alvo,
  onCancelar,
  onConfirmar,
}: {
  alvo: AlvoDeApagar | null
  onCancelar: () => void
  onConfirmar: (alvo: AlvoDeApagar) => Promise<void>
}) {
  const [apagando, setApagando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const confirmar = async () => {
    if (!alvo) return
    setApagando(true)
    setErro(null)
    try {
      await onConfirmar(alvo)
      toast.success(alvo.tipo === 'mensagem' ? 'Mensagem apagada.' : 'Conversa apagada.')
      onCancelar()
    } catch (causa) {
      setErro(causa instanceof Error && causa.message ? causa.message : 'Não foi possível apagar.')
    } finally {
      setApagando(false)
    }
  }

  const ehMensagem = alvo?.tipo === 'mensagem'

  return (
    <Modal
      open={alvo !== null}
      onOpenChange={(aberto) => {
        if (!aberto) {
          setErro(null)
          onCancelar()
        }
      }}
      title={ehMensagem ? 'Apagar esta mensagem?' : 'Apagar esta conversa?'}
      description={
        ehMensagem
          ? 'Esta mensagem será removida do histórico desta conversa. Não dá para desfazer.'
          : 'Todas as perguntas e respostas desta conversa saem do seu histórico. Não dá para desfazer.'
      }
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" size="toque" onClick={onCancelar}>
            Cancelar
          </Button>
          <Button
            variant="destructive"
            size="toque"
            disabled={apagando}
            onClick={() => void confirmar()}
          >
            {apagando ? 'Apagando…' : 'Apagar'}
          </Button>
        </div>
      }
    >
      {erro ? (
        <p
          role="alert"
          className="bg-tint-critical text-tint-critical-fg text-small rounded-lg px-3 py-2"
        >
          {erro}
        </p>
      ) : null}
    </Modal>
  )
}
