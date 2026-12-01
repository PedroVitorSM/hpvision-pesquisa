import { useId } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Printer,
  Download,
  FileCheck2,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  Building2,
  Target,
  Sparkles,
  X,
  FileText,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { gapService } from '@/services'
import { useAuthStore } from '@/stores/authStore'
import { formatPercent, formatInteger, formatDateTime } from '@/utils/format'
import type { MunicipalityDetail } from '@/types/domain'

interface DossieExecutivoModalProps {
  municipio: MunicipalityDetail
  aberto: boolean
  onFechar: () => void
}

export function DossieExecutivoModal({
  municipio,
  aberto,
  onFechar,
}: DossieExecutivoModalProps) {
  const usuario = useAuthStore((s) => s.user)
  const emissaoId = useId().replace(/[:]/g, '')
  const dataEmissao = new Date().toISOString()

  // Consulta lacuna vacinal detalhada do município
  const { data: lacunaRes } = useQuery({
    queryKey: ['dossie-lacuna-municipio', municipio.id],
    queryFn: () => gapService.byMunicipality({ municipalityId: municipio.id } as any),
    enabled: aberto && Boolean(municipio.id),
    staleTime: 60_000,
  })

  const lacuna = lacunaRes?.items?.find((i) => i.municipalityId === municipio.id) ?? lacunaRes?.items?.[0]
  const metaPni = 90.0
  const coberturaAtual = municipio.coverage ?? 0
  const distanciaMeta = coberturaAtual - metaPni
  const popAlvo = lacuna?.popAlvo ?? municipio.targetPopulation ?? 0
  const faltam = lacuna?.faltam ?? null
  /* Intervalo e vacinados SÓ do servidor: inventar 0,75×/1,35× num dossiê de
     saúde pública vinha números de estimativa GROSSA como se fossem da base,
     sem sinal visual nenhum. O que a base não diz, o dossiê declara '—'. */
  const faltamMin = lacuna?.faltamMin ?? null
  const faltamMax = lacuna?.faltamMax ?? null
  const vacinados = lacuna?.vacinados ?? null

  const imprimir = () => {
    window.print()
  }

  const exportarJson = () => {
    const dados = {
      tipo: 'DOSSIE_EXECUTIVO_EPIDEMIOLOGICO_HPV',
      versao: '2.0-SUS-CIB',
      municipio: {
        id: municipio.id,
        nome: municipio.name,
        uf: municipio.uf,
        ufNome: municipio.ufName,
        regiao: municipio.region,
        populacaoTotal: municipio.demographics?.population,
        populacaoAlvo9a14: popAlvo,
      },
      indicadores: {
        coberturaAtual,
        metaPni,
        distanciaMetaPontosPercentuais: distanciaMeta,
        vacinadosEstimados: vacinados,
        lacunaFaltantesEstimada: faltam,
        intervaloIncerteza: { min: faltamMin, max: faltamMax },
        confiabilidade: lacuna?.confiabilidade ?? 'MEDIA',
        nivelRisco: municipio.risk,
        tendencia: municipio.trend,
      },
      serieHistorica: municipio.coverageHistory,
      projecoesModelo: municipio.predictionSeries,
      comparativoRegional: municipio.regionalComparison,
      fatoresRisco: municipio.riskFactors,
      planoAcaoRecomendado: [
        'Busca ativa escolar via PSE (Programa Saúde na Escola)',
        'Mutirão municipal e Dia D de resgate vacinal',
        'Busca nominal das coortes via e-SUS APS e PEC',
        'Capacitação das equipes de ESF contra a hesitação vacinal',
      ],
      emissao: {
        dataEmissao,
        protocolo: `HPV-CIB-${municipio.id}-${Date.now()}`,
        emissor: {
          nome: usuario?.name ?? 'Gestor Local',
          email: usuario?.email,
          instituicao: usuario?.institution ?? 'Secretaria Municipal de Saúde',
          perfil: usuario?.role,
        },
      },
    }

    const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `dossie-executivo-hpv-${municipio.uf}-${municipio.name.toLowerCase().replace(/\s+/g, '-')}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && onFechar()}>
      <DialogContent className="dossie-modal-content max-w-4xl max-h-[92vh] overflow-y-auto p-0 sm:rounded-2xl border-border bg-surface text-foreground shadow-2xl">
        <DialogTitle className="sr-only">Dossiê Executivo de Imunização HPV — {municipio.name}</DialogTitle>
        <DialogDescription className="sr-only">
          Documento técnico formatado para Secretarias Municipais e CIB com diagnóstico e plano de ação.
        </DialogDescription>

        {/* Barra de Ações Superior (Oculta na Impressão) */}
        <header
          data-print-hidden
          className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-surface/95 px-6 py-3.5 backdrop-blur-md"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <FileCheck2 className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-small font-bold text-foreground">Dossiê Executivo de Imunização HPV</h2>
              <p className="text-micro text-foreground-secondary">
                Documento técnico formatado para gestores de saúde, CIB e COSEMS
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={exportarJson}>
              <Download className="size-4 mr-1.5" />
              Dados JSON
            </Button>
            <Button variant="default" size="sm" onClick={imprimir} className="bg-primary hover:bg-primary/90 text-primary-foreground">
              <Printer className="size-4 mr-1.5" />
              Imprimir / Salvar PDF
            </Button>
            <Button variant="ghost" size="sm" onClick={onFechar} className="size-8 p-0 text-foreground-secondary hover:text-foreground">
              <X className="size-4" />
              <span className="sr-only">Fechar</span>
            </Button>
          </div>
        </header>

        {/* Documento A4 Formatado */}
        <div id="dossie-executivo-raiz" className="dossie-documento-a4 p-8 sm:p-12 space-y-8 bg-surface text-foreground print:bg-white print:text-slate-900">

          {/* 1. Timbre e Cabeçalho Oficial */}
          <div className="border-b-2 border-slate-300 pb-6 print:border-slate-800">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex size-14 items-center justify-center rounded-xl bg-slate-900 text-white font-black text-xl tracking-tighter">
                  SUS
                </div>
                <div>
                  <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                    República Federativa do Brasil • Ministério da Saúde
                  </p>
                  <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
                    Plataforma HPVISION — Vigilância Epidemiológica
                  </h1>
                  <p className="text-xs text-slate-600 font-medium">
                    Programa Nacional de Imunizações (PNI) • Secretaria de Vigilância em Saúde e Ambiente (SVSA)
                  </p>
                </div>
              </div>
              <div className="text-right sm:border-l sm:border-slate-200 sm:pl-4 print:border-slate-300">
                <span className="inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-300">
                  Documento Oficial CIB
                </span>
                <p className="text-[11px] text-slate-500 mt-1">
                  Protocolo: <span className="font-mono font-medium">HPV-{municipio.id}-{emissaoId.slice(-6)}</span>
                </p>
                <p className="text-[11px] text-slate-500">
                  Emitido em: {formatDateTime(dataEmissao)}
                </p>
              </div>
            </div>

            <div className="mt-6 rounded-lg bg-slate-50 p-4 border border-slate-200 print:bg-slate-50/50">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div>
                  <span className="text-slate-500 block">Município / UF:</span>
                  <strong className="text-slate-900 text-sm font-bold">{municipio.name} — {municipio.uf}</strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Código IBGE:</span>
                  <strong className="text-slate-900 text-sm font-mono">{municipio.id}</strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Macrorregião / Estado:</span>
                  <strong className="text-slate-900 text-sm">{municipio.region} • {municipio.ufName}</strong>
                </div>
                <div>
                  <span className="text-slate-500 block">População-Alvo (9 a 14a):</span>
                  <strong className="text-slate-900 text-sm">{formatInteger(popAlvo)} jovens</strong>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Síntese Executiva & Quadro de Indicadores Críticos */}
          <section className="space-y-4 dossie-evitar-quebra">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                <Target className="size-4 text-primary" />
                1. Quadro de Indicadores Críticos de Desempenho Vacinal
              </h3>
              <span className="text-xs text-slate-500">Ano de Referência: 2025/2026</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Cobertura Atual vs Meta */}
              <div className="rounded-xl border border-slate-200 p-4 bg-white shadow-xs">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Cobertura Observada</span>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-black tracking-tight text-slate-900">
                    {formatPercent(coberturaAtual)}
                  </span>
                  <span className="text-xs font-medium text-slate-500">/ Meta 90,0%</span>
                </div>
                <div className="mt-2 flex items-center gap-1.5 text-xs font-medium">
                  {distanciaMeta >= 0 ? (
                    <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded flex items-center gap-1">
                      <CheckCircle2 className="size-3.5" /> Meta Atingida (+{distanciaMeta.toFixed(1)} p.p.)
                    </span>
                  ) : (
                    <span className="text-rose-700 bg-rose-50 px-2 py-0.5 rounded flex items-center gap-1">
                      <AlertTriangle className="size-3.5" /> Abaixo da Meta ({distanciaMeta.toFixed(1)} p.p.)
                    </span>
                  )}
                </div>
              </div>

              {/* Lacuna Vacinal Absoluta */}
              <div className="rounded-xl border border-slate-200 p-4 bg-white shadow-xs">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Lacuna Vacinal Absoluta</span>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-black tracking-tight text-slate-900">
                    {faltam !== null ? formatInteger(faltam) : 'Indeterminada'}
                  </span>
                  <span className="text-xs font-medium text-slate-500">pessoas</span>
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  {faltam !== null ? (
                    faltamMin !== null && faltamMax !== null ? (
                      <>Incerteza: <strong>{formatInteger(faltamMin)}</strong> a <strong>{formatInteger(faltamMax)}</strong></>
                    ) : (
                      'Intervalo de incerteza indisponível nesta base.'
                    )
                  ) : (
                    'Excesso de registro em não residentes.'
                  )}
                </p>
              </div>

              {/* Risco Epidemiológico e Confiabilidade */}
              <div className="rounded-xl border border-slate-200 p-4 bg-white shadow-xs">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Vigilância Epidemiológica</span>
                <div className="mt-2 flex items-center gap-2">
                  <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wider ${
                    municipio.risk === 'critico' ? 'bg-rose-100 text-rose-800' :
                    municipio.risk === 'elevado' ? 'bg-amber-100 text-amber-800' :
                    municipio.risk === 'moderado' ? 'bg-yellow-100 text-yellow-800' :
                    'bg-emerald-100 text-emerald-800'
                  }`}>
                    Risco {municipio.risk ?? 'Sob Avaliação'}
                  </span>
                  <span className="text-xs text-slate-500">
                    Tendência: <strong>{municipio.trend ?? 'Estável'}</strong>
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  Confiabilidade da Medida: <strong>{lacuna?.confiabilidade ?? 'Alta'}</strong>
                </p>
              </div>
            </div>
          </section>

          {/* 3. Comparativo Territorial Federativo (Benchmark) */}
          <section className="space-y-4 dossie-evitar-quebra">
            <div className="border-b border-slate-200 pb-2">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                <Building2 className="size-4 text-primary" />
                2. Comparativo Federativo Territorial (Benchmark SUS)
              </h3>
            </div>
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Âmbito Federativo</th>
                    <th className="py-2.5 px-4">Território</th>
                    <th className="py-2.5 px-4 text-right">Cobertura Observada</th>
                    <th className="py-2.5 px-4 text-right">Status em Relação à Meta (90%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr className="bg-primary/5 font-semibold">
                    <td className="py-2.5 px-4 text-primary font-bold">Município</td>
                    <td className="py-2.5 px-4 text-slate-900">{municipio.name} ({municipio.uf})</td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-900">{formatPercent(coberturaAtual)}</td>
                    <td className="py-2.5 px-4 text-right text-slate-700">
                      {distanciaMeta >= 0 ? `+${distanciaMeta.toFixed(1)} p.p.` : `${distanciaMeta.toFixed(1)} p.p.`}
                    </td>
                  </tr>
                  {municipio.regionalComparison?.map((c) => (
                    <tr key={c.label}>
                      <td className="py-2.5 px-4 capitalize text-slate-600">{c.scope}</td>
                      <td className="py-2.5 px-4 text-slate-800">{c.label}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-slate-800">{formatPercent(c.coverage)}</td>
                      <td className="py-2.5 px-4 text-right text-slate-600">
                        {c.coverage !== null ? `${(c.coverage - metaPni).toFixed(1)} p.p.` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 4. Série Histórica e Projeção do Modelo de Machine Learning */}
          <section className="space-y-4 dossie-evitar-quebra">
            <div className="border-b border-slate-200 pb-2 flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                <TrendingUp className="size-4 text-primary" />
                3. Evolução Histórica (2014–2025) e Projeção Preditiva (2026–2028)
              </h3>
              <span className="text-xs text-slate-500">Modelo XGBoost Calibrado HPVISION</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Tabela de Série Histórica */}
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700">Série Observada (DataSUS/RNDS)</div>
                <div className="max-h-56 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 font-medium border-b border-slate-100">
                      <tr>
                        <th className="py-1.5 px-3">Ano</th>
                        <th className="py-1.5 px-3 text-right">Cobertura</th>
                        <th className="py-1.5 px-3">Política em Vigor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {municipio.coverageHistory.map((h) => (
                        <tr key={h.year}>
                          <td className="py-1.5 px-3 font-semibold text-slate-800">{h.year}</td>
                          <td className="py-1.5 px-3 text-right font-mono text-slate-900">{formatPercent(h.value)}</td>
                          <td className="py-1.5 px-3 text-slate-500 text-[11px]">
                            {h.year === 2014 ? 'Início Meninas (9-13a)' :
                             h.year === 2017 ? 'Inclusão Meninos (11-14a)' :
                             h.year === 2024 ? 'Nota Técnica 41 (Dose Única)' :
                             'Rotina PNI'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Projeção Preditiva */}
              <div className="rounded-xl border border-slate-200 overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 flex items-center justify-between">
                    <span>Projeção Futura sem Intervenção</span>
                    <Sparkles className="size-3 text-primary" />
                  </div>
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 font-medium border-b border-slate-100">
                      <tr>
                        <th className="py-2 px-3">Ano</th>
                        <th className="py-2 px-3 text-right">Cobertura Prevista</th>
                        <th className="py-2 px-3 text-right">Gap Esperado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {municipio.predictionSeries.map((p) => (
                        <tr key={p.year} className="bg-amber-50/30">
                          <td className="py-2 px-3 font-bold text-slate-800">{p.year} (Estimado)</td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">{formatPercent(p.value)}</td>
                          <td className="py-2 px-3 text-right text-rose-700 font-medium">
                            {p.value !== null ? `${(p.value - metaPni).toFixed(1)} p.p.` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="p-3 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-600 leading-relaxed">
                  <strong>Parecer do Modelo:</strong> Caso as taxas históricas se mantenham sem ampliação de busca ativa, o município atingirá{' '}
                  <strong>{formatPercent(municipio.predictionSeries.at(-1)?.value)}</strong> até {municipio.predictionSeries.at(-1)?.year}, demandando intervenção intensiva imediata.
                </div>
              </div>
            </div>
          </section>

          {/* 5. Plano de Ação Estratégico Municipal (Recomendações Práticas) */}
          <section className="space-y-4 dossie-evitar-quebra">
            <div className="border-b border-slate-200 pb-2">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                <FileText className="size-4 text-primary" />
                4. Plano de Ação e Intervenções Prioritárias Recomendadas
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/50">
                <h4 className="font-bold text-slate-900 flex items-center gap-1.5 text-xs mb-1.5">
                  <span className="size-5 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-[11px]">1</span>
                  Busca Ativa Escolar — Programa Saúde na Escola (PSE)
                </h4>
                <p className="text-slate-600 leading-relaxed">
                  Articular com a Secretaria Municipal de Educação a vacinação intramuros nas escolas de ensino fundamental II para resgate imediato da coorte de 9 a 14 anos, reduzindo a evasão por falta de comparecimento à UBS.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/50">
                <h4 className="font-bold text-slate-900 flex items-center gap-1.5 text-xs mb-1.5">
                  <span className="size-5 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-[11px]">2</span>
                  Mutirões & Dia D Municipal de Resgate Vacinal
                </h4>
                <p className="text-slate-600 leading-relaxed">
                  Programar postos volantes com horário estendido aos sábados e no contraturno escolar em praças e centros esportivos, garantindo acesso aos pais e responsáveis trabalhadores.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/50">
                <h4 className="font-bold text-slate-900 flex items-center gap-1.5 text-xs mb-1.5">
                  <span className="size-5 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-[11px]">3</span>
                  Cruzamento Nominal via e-SUS APS e PEC
                </h4>
                <p className="text-slate-600 leading-relaxed">
                  Orientar as equipes da Estratégia Saúde da Família (ESF) e Agentes Comunitários de Saúde (ACS) a extrair relatórios nominativos de jovens de 9 a 14 anos com esquema HPV pendente na base do Prontuário Eletrônico.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/50">
                <h4 className="font-bold text-slate-900 flex items-center gap-1.5 text-xs mb-1.5">
                  <span className="size-5 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-[11px]">4</span>
                  Disseminação da Nota Técnica nº 41/2024 (Dose Única)
                </h4>
                <p className="text-slate-600 leading-relaxed">
                  Capacitar os vacinadores e técnicos de enfermagem sobre a consolidação do esquema de DOSE ÚNICA contra o HPV no SUS, facilitando a adesão e o encerramento do esquema com uma única abordagem.
                </p>
              </div>
            </div>
          </section>

          {/* 6. Procedência dos Dados e Respaldo Legal */}
          <section className="text-[11px] text-slate-500 border-t border-slate-200 pt-4 space-y-1.5 dossie-evitar-quebra">
            <p>
              <strong>Fontes Oficiais:</strong> Base consolidada da Rede Nacional de Dados em Saúde (RNDS/MS), Sistema de Informações do PNI (SI-PNI/DataSUS) e Projeções Populacionais do Censo Demográfico do IBGE.
            </p>
            <p>
              <strong>Fundamentação Legal:</strong> Lei Federal nº 8.080/1990 (Lei Orgânica da Saúde), Portaria de Consolidação GM/MS nº 5/2017 e Nota Técnica Conjunta nº 41/2024-DPNI/SVSA/MS.
            </p>
            <p className="text-[10px] text-slate-400">
              Documento gerado pelo sistema analítico HPVISION em {formatDateTime(dataEmissao)}. Válido para prestação de contas perante CIB e CIR.
            </p>
          </section>

          {/* 7. Termo de Homologação e Assinaturas Formais */}
          <div className="border-t-2 border-slate-300 pt-8 mt-8 dossie-evitar-quebra">
            <div className="grid grid-cols-2 gap-12 text-center text-xs">
              <div className="space-y-2">
                <div className="border-b border-slate-400 mx-auto w-4/5 pt-10" />
                <p className="font-bold text-slate-900">{usuario?.name ?? 'Gestor Municipal de Saúde'}</p>
                <p className="text-slate-500 text-[11px]">
                  {usuario?.institution ?? 'Secretaria Municipal de Saúde'} • {municipio.name}/{municipio.uf}
                </p>
              </div>
              <div className="space-y-2">
                <div className="border-b border-slate-400 mx-auto w-4/5 pt-10" />
                <p className="font-bold text-slate-900">Coordenação de Vigilância Epidemiológica / PNI</p>
                <p className="text-slate-500 text-[11px]">
                  Responsável Técnico de Imunização • Região de Saúde
                </p>
              </div>
            </div>
          </div>

        </div>
      </DialogContent>
    </Dialog>
  )
}
