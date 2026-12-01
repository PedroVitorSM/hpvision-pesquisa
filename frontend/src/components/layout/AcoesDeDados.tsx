import { FileText } from 'lucide-react'
import { useNavigate } from 'react-router'

import { Button } from '@/components/ui/button'
import { gerarRelatorio } from '@/hooks/useGerarRelatorio'
import { useFilterStore } from '@/stores/filterStore'

interface AcoesDeDadosProps {
  /** O conjunto do hub de exportação que corresponde a esta tela. */
  conjunto: string
  /** Título do relatório; sem ele, usa o nome da tela. */
  titulo?: string
  /** Sem dado na tela, o botão fica desligado. */
  desabilitado?: boolean
}

/**
 * "Gerar relatório": guarda o pedido (conjunto da tela + o recorte atual) em Relatórios e avisa.
 * Baixar e imprimir só existem lá, com a prévia real dos dados.
 */
export function AcoesDeDados({ conjunto, titulo, desabilitado = false }: AcoesDeDadosProps) {
  const navegar = useNavigate()
  const filtros = useFilterStore((s) => s.applied)
  return (
    <div data-print-hidden>
      <Button
        variant="outline"
        size="toque"
        disabled={desabilitado}
        onClick={() =>
          gerarRelatorio(navegar, {
            titulo: titulo ?? document.title.replace(/^HPVISION \|\s*/, ''),
            origem: document.title.replace(/^HPVISION \|\s*/, ''),
            conjunto: {
              id: conjunto,
              periodo: filtros.period,
              uf: filtros.uf ?? 'todos',
              sexo: filtros.sex ?? 'todos',
            },
          })
        }
      >
        <FileText className="size-3.5" aria-hidden="true" />
        Gerar relatório
      </Button>
    </div>
  )
}
