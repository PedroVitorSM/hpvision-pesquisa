import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'

import { ErrorState } from '@/components/layout/ErrorState'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useLacuna } from '@/features/dashboard/hooks/useDashboard'
import {
  ROTULO_DO_MOTIVO,
  ROTULO_DO_TIPO,
  campoService,
  motivoPrincipal,
} from '@/features/campo/api'
import { formatInteger, formatPercent } from '@/utils/format'

import type { VaccinationGap } from '@/types/domain'

const percentualDe = (parte: number, todo: number) => (todo > 0 ? (parte / todo) * 100 : null)

function Indicador({ titulo, valor, legenda }: { titulo: string; valor: string; legenda: string }) {
  return (
    <Card className="p-4">
      <p className="text-foreground-muted text-xs font-semibold tracking-wide uppercase">
        {titulo}
      </p>
      <p className="text-foreground mt-1 text-3xl font-semibold tabular-nums">{valor}</p>
      <p className="text-foreground-secondary text-small mt-1">{legenda}</p>
    </Card>
  )
}

/**
 * Fila de busca ativa: enquanto nenhuma equipe registrou ação, o que a página tem de real é a
 * cobertura oficial. Lista onde mais gente falta vacinar (estimativa, com a faixa de incerteza).
 */
function FilaDeBuscaAtiva({
  itens,
  carregando,
  periodo,
  fonte,
}: {
  itens: VaccinationGap[]
  carregando: boolean
  periodo: string | null
  fonte: string | null
}) {
  if (carregando) return <Skeleton className="h-96 w-full rounded-xl" />
  return (
    <section aria-labelledby="fila-titulo" className="space-y-3">
      <Card className="space-y-2 p-4">
        <p className="text-foreground-muted text-xs font-semibold tracking-wide uppercase">
          Por onde começar
        </p>
        <h2 id="fila-titulo" className="text-foreground text-lg font-semibold">
          Municípios onde mais gente falta vacinar
        </h2>
        <p className="text-foreground-secondary text-sm">
          Ainda não há ações registradas pelas equipes. Enquanto isso, esta é a fila de busca ativa
          calculada da cobertura oficial: a estimativa de pessoas de 9 a 14 anos sem a 1ª dose, com a
          faixa de incerteza. Quando as equipes registrarem visitas, escolas, mutirões e ligações no
          app HPVISION, os registros aparecem aqui, com os motivos de não vacinar.
        </p>
      </Card>
      <Card className="overflow-hidden p-0">
        <ol className="divide-border divide-y">
          {itens.map((l, i) => {
            const cobertura = percentualDe(l.vacinados, l.popAlvo)
            return (
              <li
                key={l.municipalityId}
                className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3"
              >
                <span className="text-foreground-muted text-sm tabular-nums">{i + 1}</span>
                <span className="min-w-0">
                  <span className="text-foreground block truncate font-semibold">
                    {l.name} <span className="text-foreground-muted font-normal">({l.uf})</span>
                  </span>
                  <span className="text-foreground-muted block text-xs">
                    Cobertura {formatPercent(cobertura)} · intervalo de {formatInteger(l.faltamMin)} a{' '}
                    {formatInteger(l.faltamMax)} pessoas
                  </span>
                </span>
                <span className="text-status-serious text-right text-sm font-bold tabular-nums">
                  {formatInteger(l.faltam)}
                  <span className="text-foreground-muted block text-xs font-normal">faltam</span>
                </span>
              </li>
            )
          })}
        </ol>
        {periodo || fonte ? (
          <p className="border-border text-foreground-muted border-t px-4 py-2 text-xs">
            {[periodo, fonte].filter(Boolean).join(' · ')}
          </p>
        ) : null}
      </Card>
    </section>
  )
}

/**
 * Campo: o que as equipes registram nas visitas, escolas, mutirões e ligações (app HPVISION),
 * cruzado com a cobertura oficial. São contagens por município — nunca dado de pessoa — e não
 * formam uma amostra estatística: leia como descrição do que a equipe encontrou, não como estimativa.
 */
export function CampoPage() {
  const painel = useQuery({ queryKey: ['campo', 'painel'], queryFn: campoService.painel })
  const lacuna = useLacuna()

  const porId = useMemo(
    () => new Map((lacuna.data?.items ?? []).map((l) => [l.municipalityId, l])),
    [lacuna.data],
  )
  const dados = painel.data
  const motivos = useMemo(
    () => Object.entries(dados?.total.motivos ?? {}).sort((a, b) => b[1] - a[1]),
    [dados],
  )
  /* Sem ações registradas, a página mostra por onde começar: os municípios onde mais gente falta vacinar. */
  const fila = useMemo(
    () =>
      (lacuna.data?.items ?? [])
        .filter((l) => l.faltam !== null && l.popAlvo > 0)
        .sort((a, b) => (b.faltam ?? 0) - (a.faltam ?? 0))
        .slice(0, 15),
    [lacuna.data],
  )
  const somaMotivos = motivos.reduce((s, [, n]) => s + n, 0)
  const maiorMotivo = motivos[0]?.[1] ?? 0

  return (
    <div className="hpv-page">
      <PageHeader
        title="Campo"
        description="O que as equipes encontram nas visitas, escolas e mutirões, ao lado da cobertura oficial. Contagens por município, sem dado de pessoa."
      />

      {painel.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      ) : painel.isError ? (
        <ErrorState
          error={painel.error}
          title="Não foi possível carregar o campo."
          onRetry={() => void painel.refetch()}
        />
      ) : !dados || dados.total.acoes === 0 ? (
        <FilaDeBuscaAtiva
          itens={fila}
          carregando={lacuna.isPending}
          periodo={lacuna.data?.period ?? null}
          fonte={lacuna.data?.source ?? null}
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Indicador
              titulo="Ações registradas"
              valor={formatInteger(dados.total.acoes)}
              legenda={`em ${dados.porMunicipio.length} municípios`}
            />
            <Indicador
              titulo="Pessoas abordadas"
              valor={formatInteger(dados.total.abordados)}
              legenda="soma das contagens das equipes"
            />
            <Indicador
              titulo="Encaminhadas à unidade"
              valor={formatInteger(dados.total.encaminhados)}
              legenda={`${formatPercent(percentualDe(dados.total.encaminhados, dados.total.abordados))} das abordadas`}
            />
            <Indicador
              titulo="Registros confirmados"
              valor={formatPercent(
                percentualDe(
                  (dados.confirmacoes.biometria ?? 0) + (dados.confirmacoes.senha ?? 0),
                  dados.total.acoes,
                ),
              )}
              legenda={`${dados.confirmacoes.biometria ?? 0} por digital, rosto ou PIN · ${dados.confirmacoes.senha ?? 0} por senha`}
            />
          </div>

          <Card className="p-4">
            <h2 className="text-foreground text-base font-semibold">Por que não vacinaram</h2>
            <p className="text-foreground-secondary text-small mt-1">
              Cada pessoa abordada que não vacinou conta uma vez, no motivo que a equipe anotou.
              Esse dado não existe nos registros oficiais de vacinação.
            </p>
            {motivos.length === 0 ? (
              <p className="text-foreground-muted text-small mt-3">
                As equipes ainda não anotaram motivos.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {motivos.map(([chave, n]) => (
                  <li key={chave}>
                    <div className="text-small flex justify-between gap-3">
                      <span className="text-foreground">{ROTULO_DO_MOTIVO[chave] ?? chave}</span>
                      <span className="text-foreground-secondary tabular-nums">
                        {formatInteger(n)} · {formatPercent(percentualDe(n, somaMotivos))}
                      </span>
                    </div>
                    <div className="bg-surface-sunken mt-1 h-2 overflow-hidden rounded-full">
                      <div
                        className="bg-primary h-full rounded-full"
                        style={{ width: `${maiorMotivo ? (n / maiorMotivo) * 100 : 0}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-4">
            <h2 className="text-foreground text-base font-semibold">
              Campo e cobertura oficial, por município
            </h2>
            <p className="text-foreground-secondary text-small mt-1">
              A cobertura vem do SI-PNI/RNDS no ano do filtro. O campo é o que a equipe registrou:
              use para ver onde a abordagem encontra resistência, não para estimar a população.
            </p>
            <Table>
              <caption>Campo e cobertura oficial, por município (HPVISION + SI-PNI)</caption>
              <TableHeader>
                <TableRow>
                  <TableHead>Município</TableHead>
                  <TableHead>UF</TableHead>
                  <TableHead>Ações</TableHead>
                  <TableHead>Abordadas</TableHead>
                  <TableHead>Encaminhadas</TableHead>
                  <TableHead>Motivo mais citado</TableHead>
                  <TableHead>Cobertura oficial</TableHead>
                  <TableHead>Faltam vacinar</TableHead>
                  <TableHead>Última ação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dados.porMunicipio.map((m) => {
                  const l = porId.get(m.codIbge)
                  return (
                    <TableRow key={m.codIbge}>
                      <TableCell>{l?.name ?? `IBGE ${m.codIbge}`}</TableCell>
                      <TableCell>{l?.uf ?? ''}</TableCell>
                      <TableCell>{m.acoes}</TableCell>
                      <TableCell>{m.abordados}</TableCell>
                      <TableCell>{m.encaminhados}</TableCell>
                      <TableCell>{motivoPrincipal(m.motivos) ?? 'sem motivo anotado'}</TableCell>
                      <TableCell>
                        {l ? formatPercent(percentualDe(l.vacinados, l.popAlvo)) : 'sem dado'}
                      </TableCell>
                      <TableCell>
                        {l?.faltam == null ? 'indeterminado' : formatInteger(l.faltam)}
                      </TableCell>
                      <TableCell>{m.ultima}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </Card>

          <div className="grid gap-3 lg:grid-cols-2">
            <Card className="p-4">
              <h2 className="text-foreground text-base font-semibold">Por tipo de ação</h2>
              <Table>
                <caption>Ações de campo por tipo</caption>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Ações</TableHead>
                    <TableHead>Abordadas</TableHead>
                    <TableHead>Encaminhadas</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dados.porTipo.map((t) => (
                    <TableRow key={t.tipo}>
                      <TableCell>{ROTULO_DO_TIPO[t.tipo] ?? t.tipo}</TableCell>
                      <TableCell>{t.acoes}</TableCell>
                      <TableCell>{t.abordados}</TableCell>
                      <TableCell>{t.encaminhados}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
            <Card className="p-4">
              <h2 className="text-foreground text-base font-semibold">Por mês</h2>
              <Table>
                <caption>Ações de campo por mês</caption>
                <TableHeader>
                  <TableRow>
                    <TableHead>Mês</TableHead>
                    <TableHead>Ações</TableHead>
                    <TableHead>Abordadas</TableHead>
                    <TableHead>Encaminhadas</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dados.porMes.map((t) => (
                    <TableRow key={t.mes}>
                      <TableCell>{t.mes}</TableCell>
                      <TableCell>{t.acoes}</TableCell>
                      <TableCell>{t.abordados}</TableCell>
                      <TableCell>{t.encaminhados}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
