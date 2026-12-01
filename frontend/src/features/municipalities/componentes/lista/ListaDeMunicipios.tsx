import { Eye, GitCompare } from 'lucide-react'

import { AIAnalysisButton } from '@/components/ai/AIAnalysisButton'
import { Cobertura } from '@/components/data/Cobertura'
import { RiskBadge } from '@/components/data/RiskBadge'
import { TrendIndicator } from '@/components/data/TrendIndicator'
import { ResponsiveTable } from '@/components/layout/ResponsiveTable'
import { Button } from '@/components/ui/button'
import { Link } from '@/components/ui/link'
import { cn } from '@/utils/cn'
import { formatDate, formatPercent, formatPercentagePoints } from '@/utils/format'

import type { MunicipalitySummary } from '@/types/domain'

/** Meta de cobertura usada como referência quando nenhuma meta foi gravada (90%). */
const META_PADRAO = 90

/** Ver a ficha, comparar e perguntar à Nira, com alvo de 44 px no celular. */
function Acoes({ m }: { m: MunicipalitySummary }) {
  return (
    <div className="flex items-center gap-1">
      <Button asChild variant="ghost" size="icone-toque" aria-label={`Visualizar ${m.name}`}>
        <Link to={`/municipios/${m.id}`}>
          <Eye className="size-4" aria-hidden="true" />
        </Link>
      </Button>
      <Button asChild variant="ghost" size="icone-toque" aria-label={`Comparar ${m.name}`}>
        <Link to={`/comparar?municipios=${m.id}`}>
          <GitCompare className="size-4" aria-hidden="true" />
        </Link>
      </Button>
      <AIAnalysisButton
        context={{
          kind: 'municipio',
          id: m.id,
          label: `${m.name} — ${m.uf}`,
          snapshot: { cobertura: m.coverage, predicao: m.prediction, risco: m.risk },
        }}
      />
    </div>
  )
}

/**
 * Os municípios da página: cartões em uma (celular) ou duas colunas (tablet) e
 * tabela a partir de 1280 px, montando um OU outro. Tocar no cartão ou na
 * linha abre o painel do município; os botões levam à ficha e à comparação.
 */
export function ListaDeMunicipios({
  itens,
  aoAbrir,
}: {
  itens: MunicipalitySummary[]
  aoAbrir: (m: MunicipalitySummary) => void
}) {
  /* Sem modelo treinado a coluna de predição ficaria toda "Sem dado": nesse caso ela dá
     lugar à distância da meta, que sai da cobertura observada e é o que orienta a ação. */
  const temPredicao = itens.some((m) => m.prediction != null)
  return (
    <ResponsiveTable
      className="md:grid-cols-2"
      rows={itens}
      rowKey={(m) => m.id}
      caption="Municípios do recorte"
      onRowClick={aoAbrir}
      cardActions={(m) => <Acoes m={m} />}
      columns={[
        {
          id: 'nome',
          header: 'Município',
          role: 'titulo',
          expande: true,
          // Texto, não link: o cartão inteiro já é o alvo, e "Visualizar" leva à ficha.
          cell: (m) => m.name,
        },
        { id: 'uf', header: 'UF', role: 'secundario', compacta: true, cell: (m) => m.uf },
        {
          id: 'cobertura',
          header: 'Cobertura',
          numeric: true,
          cell: (m) => <Cobertura value={m.coverage} />,
        },
        temPredicao
          ? {
              id: 'predicao',
              header: 'Predição',
              numeric: true,
              cell: (m) => formatPercent(m.prediction, 'Sem dado'),
            }
          : {
              id: 'meta',
              header: 'Distância da meta',
              numeric: true,
              cell: (m) =>
                m.coverage == null ? (
                  'Sem dado'
                ) : (
                  <span className={cn(m.coverage >= META_PADRAO ? 'text-status-good' : 'text-status-serious')}>
                    {formatPercentagePoints(m.coverage - META_PADRAO)}
                  </span>
                ),
            },
        { id: 'tendencia', header: 'Tendência', cell: (m) => <TrendIndicator trend={m.trend} /> },
        { id: 'risco', header: 'Risco', cell: (m) => <RiskBadge level={m.risk} size="sm" /> },
        {
          id: 'atualizacao',
          header: 'Atualização',
          hideOnCard: true,
          cell: (m) => formatDate(m.updatedAt),
        },
        {
          id: 'acoes',
          header: <span className="sr-only">Ações</span>,
          hideOnCard: true,
          compacta: true,
          cell: (m) => <Acoes m={m} />,
        },
      ]}
    />
  )
}
