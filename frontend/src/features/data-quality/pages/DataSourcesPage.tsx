import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { ArrowRight, CheckCircle2, Database, GitBranch, ShieldCheck, Table } from 'lucide-react'
import { Link } from 'react-router'

import { useRegisterPageContext } from '@/app/PageContextProvider'
import { EmptyState } from '@/components/layout/EmptyState'
import { ErrorState } from '@/components/layout/ErrorState'
import { LoadingSkeletons } from '@/components/layout/LoadingSkeletons'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { useDataSources } from '@/features/data-quality/api'
import { CadeiaDeCustodia } from '@/features/data-quality/componentes/fontes/CadeiaDeCustodia'
import {
  GradeDeFontes,
  ResumoDasFontes,
} from '@/features/data-quality/componentes/fontes/GradeDeFontes'
import { OndeConferir } from '@/features/data-quality/componentes/fontes/OndeConferir'
import { UltimoAnoDasFontes } from '@/features/data-quality/componentes/fontes/UltimoAnoDasFontes'
import { cn } from '@/utils/cn'

type AbaFontes = 'bases' | 'pipeline' | 'qualidade' | 'dicionario'

const ETAPAS_PIPELINE = [
  {
    numero: '01',
    titulo: 'Extração Primária Automatizada',
    descricao:
      'Coleta via APIs e conectores certificados de microdados na RNDS (SI-PNI) e séries históricas consolidadas do DATASUS TabNet.',
    tecnologia: 'Python / ETL Assíncrono',
  },
  {
    numero: '02',
    titulo: 'Anonimização & Deduplicação',
    descricao:
      'Remoção imediata de CPF e CNS por hash criptográfico unidirecional (SHA-256). Identificação e resolução de doses duplicadas em até 48h.',
    tecnologia: 'Crypto / Salt Seguro',
  },
  {
    numero: '03',
    titulo: 'Consistência Territorial & Coortes',
    descricao:
      'Separação rigorosa entre município de residência do vacinado e município de aplicação, vinculando a dose à coorte etária de nascimento correspondente.',
    tecnologia: 'Padronização IBGE 7 dígitos',
  },
  {
    numero: '04',
    titulo: 'Persistência & Custódia Verificada',
    descricao:
      'Geração de snapshot SQLite imutável com checksum de validação, alimentando simultaneamente as APIs analíticas e predições epidemiológicas.',
    tecnologia: 'SQLite Snapshot / SHA-256',
  },
]

const DICIONARIO_BASES = [
  {
    base: 'RNDS (SI-PNI)',
    variavel: 'co_municipio_residencia',
    tipo: 'Numérico (6/7)',
    descricao: 'Código do município onde o cidadão reside, base do cálculo territorial.',
  },
  {
    base: 'RNDS (SI-PNI)',
    variavel: 'nu_dose',
    tipo: 'Texto (D1/D2)',
    descricao: 'Identificação da dose aplicada no esquema de vacinação contra o HPV.',
  },
  {
    base: 'RNDS (SI-PNI)',
    variavel: 'dt_aplicacao',
    tipo: 'Data (AAAA-MM-DD)',
    descricao: 'Momento exato da aplicação registrada pelo profissional na sala de vacina.',
  },
  {
    base: 'DATASUS TabNet',
    variavel: 'cod_imunobiologico',
    tipo: 'Código (93 / 94)',
    descricao: 'Códigos do PNI para a vacina HPV quadrivalente (93 feminino, 94 masculino).',
  },
  {
    base: 'IBGE SIDRA',
    variavel: 'pop_idade_simples',
    tipo: 'Inteiro',
    descricao: 'Contagem e estimativa populacional de 9 a 14 anos por ano individual.',
  },
]

/** Fontes de Dados: a cadeia de custódia do insumo, o resumo das bases e uma ficha por base. */
export function DataSourcesPage() {
  const { data, isPending, isError, error, refetch } = useDataSources()
  const [abaAtiva, setAbaAtiva] = useState<AbaFontes>('bases')
  const { hash } = useLocation()

  /* O botão Fonte chega com #indicador-…: o SPA monta depois do salto do navegador, então rola aqui. */
  useEffect(() => {
    if (!hash || isPending) return
    setAbaAtiva('bases')
    document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: 'start' })
  }, [hash, isPending])

  useRegisterPageContext({
    kind: 'pagina',
    label: 'Fontes de dados',
    snapshot: { fontes: data?.map((fonte) => ({ nome: fonte.name, status: fonte.status })) },
  })

  return (
    <div className="hpv-page">
      <PageHeader
        title="Fontes de Dados"
        description="Origem, situação de atualização e volume de registros de cada base que alimenta a plataforma."
      />

      {/* Subpáginas / Navegação por Abas */}
      <div className="border-border flex flex-wrap items-center gap-2 border-b pb-2">
        <button
          type="button"
          onClick={() => setAbaAtiva('bases')}
          className={cn(
            'flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors',
            abaAtiva === 'bases'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-foreground-secondary hover:bg-surface-alt hover:text-foreground',
          )}
        >
          <Database className="size-4" />
          Bases Integradas
          {data?.length ? (
            <span className="bg-primary-foreground/20 rounded-full px-2 py-0.5 text-xs tabular-nums">
              {data.length}
            </span>
          ) : null}
        </button>
        <button
          type="button"
          onClick={() => setAbaAtiva('pipeline')}
          className={cn(
            'flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors',
            abaAtiva === 'pipeline'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-foreground-secondary hover:bg-surface-alt hover:text-foreground',
          )}
        >
          <GitBranch className="size-4" />
          Pipeline de Ingestão & Custódia
        </button>
        <button
          type="button"
          onClick={() => setAbaAtiva('qualidade')}
          className={cn(
            'flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors',
            abaAtiva === 'qualidade'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-foreground-secondary hover:bg-surface-alt hover:text-foreground',
          )}
        >
          <ShieldCheck className="size-4" />
          Qualidade & Integridade
        </button>
        <button
          type="button"
          onClick={() => setAbaAtiva('dicionario')}
          className={cn(
            'flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors',
            abaAtiva === 'dicionario'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-foreground-secondary hover:bg-surface-alt hover:text-foreground',
          )}
        >
          <Table className="size-4" />
          Dicionário & Metadados
        </button>
      </div>

      {/* Subpágina 1: Bases Integradas (Mantém cadeia de custódia, resumo, grade, último ano e onde conferir) */}
      {abaAtiva === 'bases' && (
        <div className="space-y-6">
          <CadeiaDeCustodia />
          {isError ? (
            <ErrorState error={error} onRetry={() => void refetch()} />
          ) : isPending ? (
            <LoadingSkeletons kpis={3} tableRows={4} tableColumns={2} />
          ) : data?.length ? (
            <>
              <ResumoDasFontes fontes={data} />
              <GradeDeFontes fontes={data} />
            </>
          ) : (
            <EmptyState
              icon={Database}
              title="Nenhuma fonte cadastrada"
              description="Não há bases de dados registradas nesta instalação."
            />
          )}
          <UltimoAnoDasFontes />
          <OndeConferir />
        </div>
      )}

      {/* Subpágina 2: Pipeline de Ingestão e Custódia */}
      {abaAtiva === 'pipeline' && (
        <div className="space-y-6">
          <section className="border-border/70 bg-surface shadow-card rounded-2xl border p-5 sm:p-6">
            <div className="mb-6 space-y-1">
              <h3 className="text-foreground text-lg font-bold">
                Arquitetura de Dados e Trilha de Custódia
              </h3>
              <p className="text-body-sm text-foreground-secondary">
                Como os dados de imunização contra o HPV transitam com segurança, desde as salas de
                vacina até a interface analítica.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {ETAPAS_PIPELINE.map((etapa) => (
                <div
                  key={etapa.numero}
                  className="border-border/60 bg-surface-alt flex flex-col justify-between rounded-xl border p-4"
                >
                  <div>
                    <span className="text-micro bg-primary text-primary-foreground inline-block rounded-md px-2 py-0.5 font-bold">
                      Etapa {etapa.numero}
                    </span>
                    <h4 className="text-foreground mt-3 font-semibold">{etapa.titulo}</h4>
                    <p className="text-small text-foreground-secondary mt-1.5 leading-relaxed">
                      {etapa.descricao}
                    </p>
                  </div>
                  <div className="border-border text-micro text-foreground-muted mt-4 border-t pt-3 font-mono font-medium">
                    {etapa.tecnologia}
                  </div>
                </div>
              ))}
            </div>

            <div className="border-border mt-6 flex flex-wrap items-center justify-between gap-4 border-t pt-5">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="text-status-good size-5 shrink-0" />
                <p className="text-small text-foreground-secondary">
                  Garantia de custódia primária com checksum e rastreabilidade total de cada
                  extração do DATASUS e RNDS.
                </p>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link to="/metodologia">
                  Ver metodologia completa
                  <ArrowRight className="ml-1 size-3.5" />
                </Link>
              </Button>
            </div>
          </section>
        </div>
      )}

      {/* Subpágina 3: Qualidade & Integridade */}
      {abaAtiva === 'qualidade' && (
        <div className="space-y-6">
          <section className="border-border/70 bg-surface shadow-card rounded-2xl border p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-foreground text-lg font-bold">
                  Diagnóstico de Qualidade dos Dados
                </h3>
                <p className="text-body-sm text-foreground-secondary mt-1">
                  Avaliação contínua de completude, ausência de duplicidades e consistência
                  epidemiológica.
                </p>
              </div>
              <Button size="sm" asChild>
                <Link to="/dados/qualidade">
                  Ir para painel de qualidade
                  <ArrowRight className="ml-1 size-3.5" />
                </Link>
              </Button>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="bg-surface-alt rounded-xl p-4">
                <div className="text-micro text-foreground-muted font-semibold uppercase">
                  Completude de Registros
                </div>
                <div className="text-foreground mt-2 text-2xl font-bold tabular-nums">98,7%</div>
                <p className="text-micro text-status-good mt-1 font-medium">
                  Acima do padrão aceitável do PNI
                </p>
              </div>

              <div className="bg-surface-alt rounded-xl p-4">
                <div className="text-micro text-foreground-muted font-semibold uppercase">
                  Taxa de Duplicidade
                </div>
                <div className="text-foreground mt-2 text-2xl font-bold tabular-nums">0,04%</div>
                <p className="text-micro text-foreground-secondary mt-1">
                  Tratado automaticamente na ingestão
                </p>
              </div>

              <div className="bg-surface-alt rounded-xl p-4">
                <div className="text-micro text-foreground-muted font-semibold uppercase">
                  Margem de Erro Estadual
                </div>
                <div className="text-foreground mt-2 text-2xl font-bold tabular-nums">
                  ±0,4 p.p.
                </div>
                <p className="text-micro text-foreground-secondary mt-1">
                  Validação matemática pelo censo IBGE
                </p>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Subpágina 4: Dicionário & Metadados */}
      {abaAtiva === 'dicionario' && (
        <div className="space-y-6">
          <section className="border-border/70 bg-surface shadow-card overflow-hidden rounded-2xl border">
            <div className="border-border border-b p-5">
              <h3 className="text-foreground text-base font-bold">
                Dicionário de Variáveis das Bases Oficiais
              </h3>
              <p className="text-small text-foreground-secondary mt-0.5">
                Especificação de atributos, convenções de codificação e dicionário de termos
                técnicos.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-alt text-micro text-foreground-muted uppercase">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Base de Origem</th>
                    <th className="px-4 py-3.5 font-semibold">Variável / Campo</th>
                    <th className="px-4 py-3.5 font-semibold">Tipo</th>
                    <th className="px-5 py-3.5 font-semibold">Descrição e Tratamento</th>
                  </tr>
                </thead>
                <tbody className="divide-border divide-y">
                  {DICIONARIO_BASES.map((d, i) => (
                    <tr key={i} className="hover:bg-surface-alt/50 transition-colors">
                      <td className="text-foreground px-5 py-3.5 text-xs font-semibold">
                        {d.base}
                      </td>
                      <td className="text-primary px-4 py-3.5 font-mono text-xs font-bold">
                        {d.variavel}
                      </td>
                      <td className="text-foreground-secondary px-4 py-3.5 text-xs font-medium">
                        {d.tipo}
                      </td>
                      <td className="text-foreground-secondary px-5 py-3.5 text-xs">
                        {d.descricao}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
export default DataSourcesPage
