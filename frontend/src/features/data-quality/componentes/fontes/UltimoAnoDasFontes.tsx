import { CalendarCheck, TriangleAlert } from 'lucide-react'

import { ULTIMO_ANO_DAS_FONTES } from '@/constants/ultimoAnoDasFontes'
import { formatDateTime } from '@/utils/format'

/**
 * "Último ano publicado": o ano mais recente que a checagem achou em cada fonte,
 * com o método usado e a hora da conferência. Quando uma fonte não respondeu,
 * a linha diz o motivo em vez de mostrar um ano antigo no lugar.
 */
export function UltimoAnoDasFontes() {
  return (
    <section id="ultimo-ano" aria-labelledby="titulo-ultimo-ano" className="scroll-mt-20 space-y-3">
      <div className="space-y-1">
        <h2 id="titulo-ultimo-ano" className="text-h3 text-foreground font-semibold">
          Último ano publicado em cada fonte
        </h2>
        <p className="text-small text-foreground-secondary">
          Conferido pelo script <code>consultar-ultimo-ano</code>, que tenta a API oficial e, quando
          ela não responde, lê a página pública da própria fonte.
        </p>
      </div>
      <ul className="grid gap-3 lg:grid-cols-2">
        {ULTIMO_ANO_DAS_FONTES.map((fonte) => (
          <li
            key={fonte.id}
            className="border-border/70 bg-surface shadow-card rounded-2xl border p-4"
          >
            <div className="flex items-start gap-2">
              {fonte.erro ? (
                <TriangleAlert className="text-warning mt-0.5 size-4 shrink-0" aria-hidden="true" />
              ) : (
                <CalendarCheck className="text-primary mt-0.5 size-4 shrink-0" aria-hidden="true" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-body-sm text-foreground font-semibold">{fonte.fonte}</p>
                <p className="text-small text-foreground-secondary">
                  {fonte.anoMaisRecente ? (
                    <>
                      Último ano:{' '}
                      <span className="text-foreground font-medium tabular-nums">
                        {fonte.anoMaisRecente}
                      </span>
                      {' · '}
                      {fonte.detalhe}
                    </>
                  ) : (
                    'Não foi possível confirmar o último ano nesta conferência.'
                  )}
                </p>
                {fonte.erro ? (
                  <p className="text-micro text-foreground-muted mt-1 break-words">
                    Motivo: {fonte.erro}
                  </p>
                ) : null}
                <p className="text-micro text-foreground-muted mt-1">
                  Conferido em {formatDateTime(fonte.verificadoEm)}
                </p>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
