import { useNavigate } from 'react-router'

import { IrisLogo, SparkIcon } from '@/components/ai/SparkIcon'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useAssistantStore } from '@/stores/assistantStore'
import { cn } from '@/utils/cn'
import { animarTransicaoLateral } from '@/utils/transicaoDeTema'

import type { AnalysisContext } from '@/features/assistant/types'

interface AIAnalysisButtonProps {
  context: AnalysisContext
  /** Pergunta já escrita na caixa do Assistente. */
  draft?: string
  variant?: 'icon' | 'inline'
  className?: string
}

/**
 * ⊙ "Analisar com Nira" — abre diretamente a página dedicada da Nira (`/iris`)
 * com o contexto do gráfico/bloco anexado e o efeito circular de revelação.
 */
export function AIAnalysisButton({
  context,
  draft,
  variant = 'icon',
  className,
}: AIAnalysisButtonProps) {
  const analyse = useAssistantStore((state) => state.analyse)
  const closeDrawer = useAssistantStore((state) => state.closeDrawer)
  const navigate = useNavigate()
  const rotulo = `Analisar com Nira: ${context.label}`

  const abrirPaginaDaIris = () => {
    /* Sem pergunta própria, a Nira recebe uma análise do indicador: a pergunta sai sozinha. */
    analyse(
      context,
      draft || `Analise este indicador e diga o que ele mostra neste recorte: ${context.label}.`,
    )
    closeDrawer()
    animarTransicaoLateral(navigate, '/iris', 'entrar')
  }

  if (variant === 'inline')
    return (
      <Button
        variant="outline"
        size="toque"
        className={cn('gap-2', className)}
        onClick={abrirPaginaDaIris}
      >
        <SparkIcon className="size-5" />
        Analisar com Nira
      </Button>
    )

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icone-toque"
          aria-label={rotulo}
          className={cn('text-foreground-secondary hover:text-foreground rounded-full', className)}
          onClick={abrirPaginaDaIris}
        >
          {/* O emblema, não o olho solto: ao lado do "ver" (olho) os dois se confundiam. */}
          <IrisLogo size="sm" className="size-5" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>Analisar com Nira</TooltipContent>
    </Tooltip>
  )
}
