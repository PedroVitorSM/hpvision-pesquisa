import { useState } from 'react'
import { ChevronRight, CircleAlert } from 'lucide-react'

import { DetailSheet, DetailSheetItem } from '@/components/layout/DetailSheet'
import { Button } from '@/components/ui/button'
import { Link } from '@/components/ui/link'
import { cn } from '@/utils/cn'
import { formatDate } from '@/utils/format'

import type { Anomaly } from '@/types/domain'

export const TIPOS: Record<Anomaly['kind'], string> = {
  'entrada-de-fora': 'Registro em não morador',
  'denominador-suspeito': 'Denominador suspeito',
  'fonte-incompleta': 'Fonte incompleta',
  'queda-abrupta': 'Queda abrupta',
  duplicidade: 'Duplicidade',
  'dose-fora-de-faixa': 'Dose fora de faixa',
  'sem-envio': 'Sem envio',
}

export const SEVERIDADES: Record<Anomaly['severity'], { rotulo: string; classe: string }> = {
  informativo: { rotulo: 'Informativo', classe: 'bg-tint-info text-tint-info-fg' },
  atencao: { rotulo: 'Atenção', classe: 'bg-tint-warning text-tint-warning-fg' },
  elevado: { rotulo: 'Elevado', classe: 'bg-tint-serious text-tint-serious-fg' },
  critico: { rotulo: 'Crítico', classe: 'bg-tint-critical text-tint-critical-fg' },
}

export const SITUACOES: Record<Anomaly['status'], string> = {
  aberta: 'Aberta',
  'em-analise': 'Em análise',
  resolvida: 'Resolvida',
}

/** Severidade com ícone e rótulo, nunca só cor. */
export function SeloDeSeveridade({ severidade }: { severidade: Anomaly['severity'] }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold',
        SEVERIDADES[severidade].classe,
      )}
    >
      <CircleAlert className="size-3" aria-hidden="true" />
      {SEVERIDADES[severidade].rotulo}
    </span>
  )
}

/** As ocorrências em cartões-botão (1 coluna no celular, 2 em lg), 20 por vez: o que foi detectado, onde, quando e em que situação. */
export function ListaDeOcorrencias({
  ocorrencias,
  onAbrir,
}: {
  ocorrencias: Anomaly[]
  onAbrir: (a: Anomaly) => void
}) {
  const [quantas, setQuantas] = useState(20)
  return (
    <>
      <ul className="grid gap-2 lg:grid-cols-2">
        {ocorrencias.slice(0, quantas).map((a) => (
          /* O id da API se repete entre sexos (mesmo município, ano e tipo): a descrição desempata. */
          <li key={`${a.id}|${a.description}`}>
            <button
              type="button"
              onClick={() => onAbrir(a)}
              className="border-border/70 bg-surface shadow-card hover:border-border-strong focus-visible:ring-ring flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none"
            >
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-1.5">
                  <SeloDeSeveridade severidade={a.severity} />
                  <span className="text-foreground-muted text-xs">
                    {SITUACOES[a.status]} · {formatDate(a.detectedAt)}
                  </span>
                </span>
                <span className="text-foreground mt-2 block font-semibold">{TIPOS[a.kind]}</span>
                <span className="text-foreground-secondary block text-sm">
                  {a.municipalityLabel}
                </span>
                <span className="text-foreground-secondary mt-1.5 block text-sm text-pretty">
                  {a.description}
                </span>
              </span>
              <ChevronRight
                className="text-foreground-muted mt-1 size-4 shrink-0"
                aria-hidden="true"
              />
            </button>
          </li>
        ))}
      </ul>
      {ocorrencias.length > quantas ? (
        <Button
          variant="outline"
          size="toque"
          className="w-full"
          onClick={() => setQuantas(quantas + 20)}
        >
          Mostrar mais 20 (de {ocorrencias.length.toLocaleString('pt-BR')})
        </Button>
      ) : null}
    </>
  )
}

/** A ficha de uma ocorrência. Lembra que anomalia se confere na origem, não se corrige aqui. */
export function FichaDaOcorrencia({
  anomalia,
  onFechar,
}: {
  anomalia: Anomaly | null
  onFechar: () => void
}) {
  return (
    <DetailSheet
      open={anomalia !== null}
      onOpenChange={(aberto) => !aberto && onFechar()}
      title={anomalia ? TIPOS[anomalia.kind] : ''}
      description={anomalia?.municipalityLabel}
      badge={anomalia ? <SeloDeSeveridade severidade={anomalia.severity} /> : null}
      actions={
        anomalia ? (
          <Button asChild variant="outline" size="toque">
            <Link to={`/municipios/${anomalia.municipalityId}`}>Abrir município</Link>
          </Button>
        ) : null
      }
    >
      {anomalia ? (
        <>
          <p className="text-foreground-secondary mt-1 text-sm text-pretty">
            {anomalia.description}
          </p>
          <dl className="mt-4">
            <DetailSheetItem label="Município">{anomalia.municipalityLabel}</DetailSheetItem>
            <DetailSheetItem label="Tipo">{TIPOS[anomalia.kind]}</DetailSheetItem>
            <DetailSheetItem label="Severidade">
              {SEVERIDADES[anomalia.severity].rotulo}
            </DetailSheetItem>
            <DetailSheetItem label="Detectada em">
              {formatDate(anomalia.detectedAt)}
            </DetailSheetItem>
            <DetailSheetItem label="Situação">{SITUACOES[anomalia.status]}</DetailSheetItem>
          </dl>
          <p className="text-foreground-muted mt-4 text-sm text-pretty">
            Anomalias são apontadas para conferência, não corrigidas automaticamente. Encerrar uma
            ocorrência depende de verificar o registro na base de origem.
          </p>
        </>
      ) : null}
    </DetailSheet>
  )
}
