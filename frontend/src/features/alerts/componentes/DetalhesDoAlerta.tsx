import { cn } from '@/utils/cn'
import { formatDate, formatDateTime } from '@/utils/format'

import type { Alert } from '@/types/domain'

/** Os nomes internos dos indicadores dos alertas automáticos, em português. */
const NOME_DO_INDICADOR: Record<string, string> = {
  cobertura_obs: 'Cobertura observada (%)',
  lacuna_absoluta: 'Pessoas sem a 1ª dose',
}

/** A regra que gerou o alerta, em português (o valor guardado é o identificador interno). */
const NOME_DA_FONTE: Record<string, string> = {
  'disparo-automatico': 'Regra automática sobre a base (RNDS/PNI)',
}

/**
 * O que o alerta afirma e de onde veio: território, indicador e valor, fonte e
 * a data do dado. Campo ausente não aparece (alerta antigo não tem fonte), e a
 * data de abertura fica sempre, para nunca haver aviso sem "quando".
 */
export function DetalhesDoAlerta({
  alerta,
  className,
  resumido = false,
}: {
  alerta: Alert
  className?: string
  /** Só município e indicador: para listas apertadas, como o sino. O resto está na página de alertas. */
  resumido?: boolean
}) {
  const linhas: [string, string][] = []
  if (alerta.municipalityLabel) linhas.push(['Município', alerta.municipalityLabel])
  if (alerta.indicator) {
    const nome = NOME_DO_INDICADOR[alerta.indicator] ?? alerta.indicator
    linhas.push(['Indicador', alerta.value ? `${nome}: ${alerta.value}` : nome])
  }
  if (!alerta.indicator && alerta.value) linhas.push(['Valor', alerta.value])
  if (alerta.referenceDate) linhas.push(['Data do dado', formatDate(alerta.referenceDate)])
  linhas.push(['Fonte', NOME_DA_FONTE[alerta.source ?? ''] ?? (alerta.source || 'Não informada')])
  linhas.push(['Aberto em', formatDateTime(alerta.createdAt)])

  const visiveis = resumido ? linhas.slice(0, 2) : linhas
  return (
    <dl className={cn('text-micro grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5', className)}>
      {visiveis.map(([rotulo, valor]) => (
        <div key={rotulo} className="contents">
          <dt className="text-foreground-muted">{rotulo}</dt>
          <dd className="text-foreground-secondary min-w-0 font-medium break-words">{valor}</dd>
        </div>
      ))}
    </dl>
  )
}
