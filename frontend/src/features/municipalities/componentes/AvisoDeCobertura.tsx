import { AlertTriangle } from 'lucide-react'

interface AvisoDeCoberturaProps {
  /** Ano de referência do resumo da lacuna, como vem da API. */
  anoReferencia: number | null | undefined
  /** Quantos municípios têm número nesse ano. */
  municipiosComNumero: number | null | undefined
}

/**
 * Aviso que acompanha números parciais. Hoje só o 2026 é parcial: cobre São Paulo
 * (645 municípios) e nove meses, e não pode ser comparado com a média nacional de 2025.
 */
export function AvisoDeCobertura({ anoReferencia, municipiosComNumero }: AvisoDeCoberturaProps) {
  if (anoReferencia !== 2026) return null
  const alcance = municipiosComNumero
    ? `${municipiosComNumero.toLocaleString('pt-BR')} municípios`
    : 'poucos municípios'
  return (
    <div
      role="note"
      className="bg-tint-warning text-tint-warning-fg text-small flex items-start gap-2 rounded-xl px-4 py-3"
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>
        <span className="font-semibold">Dados de 2026 parciais.</span> Esta leitura cobre {alcance},
        principalmente de São Paulo, e nove meses do ano. Use para acompanhar esses municípios. Não
        compare com a média nacional de 2025.
      </p>
    </div>
  )
}
