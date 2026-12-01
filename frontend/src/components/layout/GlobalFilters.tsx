import { AvisoDeCompletude } from '@/components/layout/AvisoDeCompletude'
import { Hint } from '@/components/ui/tooltip'
import { SlidersHorizontal, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { MunicipalitySelect } from '@/components/forms/MunicipalitySelect'
import { SeletorComBusca } from '@/components/forms/SeletorComBusca'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { useAquecerSelecaoDeMunicipios } from '@/features/municipalities/api'
import { useMediaQuery } from '@/hooks/useIsMobile'
import {
  countActiveFilters,
  DEFAULT_FILTERS,
  hasPendingChanges,
  useFilterStore,
} from '@/stores/filterStore'
import { useUIStore } from '@/stores/uiStore'
import { cn } from '@/utils/cn'

import type { AgeGroup, Dose, Sex } from '@/types/domain'

const PRIMEIRO_ANO = 2014
const ULTIMO_ANO = 2026

const ANOS = [
  { value: `${PRIMEIRO_ANO}-${ULTIMO_ANO}`, label: 'Todos os anos' },
  ...Array.from({ length: ULTIMO_ANO - PRIMEIRO_ANO + 1 }, (_, i) => {
    const ano = ULTIMO_ANO - i
    return { value: `${ano}-${ano}`, label: String(ano) }
  }),
]

/* São Paulo primeiro: é a UF com mais dado na base, inclusive 2026. */
const ESTADOS = [
  { value: 'SP', label: 'São Paulo (SP)' },
  { value: 'AC', label: 'Acre (AC)' },
  { value: 'AL', label: 'Alagoas (AL)' },
  { value: 'AP', label: 'Amapá (AP)' },
  { value: 'AM', label: 'Amazonas (AM)' },
  { value: 'BA', label: 'Bahia (BA)' },
  { value: 'CE', label: 'Ceará (CE)' },
  { value: 'DF', label: 'Distrito Federal (DF)' },
  { value: 'ES', label: 'Espírito Santo (ES)' },
  { value: 'GO', label: 'Goiás (GO)' },
  { value: 'MA', label: 'Maranhão (MA)' },
  { value: 'MT', label: 'Mato Grosso (MT)' },
  { value: 'MS', label: 'Mato Grosso do Sul (MS)' },
  { value: 'MG', label: 'Minas Gerais (MG)' },
  { value: 'PA', label: 'Pará (PA)' },
  { value: 'PB', label: 'Paraíba (PB)' },
  { value: 'PR', label: 'Paraná (PR)' },
  { value: 'PE', label: 'Pernambuco (PE)' },
  { value: 'PI', label: 'Piauí (PI)' },
  { value: 'RJ', label: 'Rio de Janeiro (RJ)' },
  { value: 'RN', label: 'Rio Grande do Norte (RN)' },
  { value: 'RS', label: 'Rio Grande do Sul (RS)' },
  { value: 'RO', label: 'Rondônia (RO)' },
  { value: 'RR', label: 'Roraima (RR)' },
  { value: 'SC', label: 'Santa Catarina (SC)' },
  { value: 'SE', label: 'Sergipe (SE)' },
  { value: 'TO', label: 'Tocantins (TO)' },
]

export const FAIXAS = [
  { value: 'todas', label: 'Todas as faixas' },
  { value: '9-14', label: '9 a 14 anos' },
  { value: '15-19', label: '15 a 19 anos' },
  { value: '20-45', label: '20 a 45 anos' },
]

const SEXOS = [
  { value: 'todos', label: 'Todos' },
  { value: 'feminino', label: 'Feminino' },
  { value: 'masculino', label: 'Masculino' },
]

export const DOSES = [
  { value: 'todas', label: 'Todas as doses' },
  { value: 'primeira', label: 'Primeira dose' },
  { value: 'segunda', label: 'Segunda dose' },
  { value: 'esquema-completo', label: 'Esquema completo' },
]

const ROTULO = 'text-micro text-foreground-secondary mb-1.5'

/* Os `as` abaixo são seguros: o valor só pode vir das listas acima. */

/**
 * Os seis campos do recorte, sobre o rascunho — `O` do gabarito.
 *
 * `sufixo` separa os ids da versão de celular, que convive na mesma página com
 * a de computador.
 */
function Campos({
  sufixo = '',
  municipioLargo = false,
}: {
  sufixo?: string
  municipioLargo?: boolean
}) {
  const id = (campo: string) => `filtro-${campo}${sufixo}`
  const rascunho = useFilterStore((state) => state.draft)
  const setDraft = useFilterStore((state) => state.setDraft)

  return (
    <>
      <div className={cn('min-w-0', municipioLargo && 'col-span-2')}>
        <Label htmlFor={id('uf')} className={ROTULO}>
          Estado
        </Label>
        <SeletorComBusca
          id={id('uf')}
          value={rascunho.uf ?? 'todos'}
          onChange={(uf) => setDraft({ uf })}
          placeholderDaBusca="Buscar estado..."
          options={[{ value: 'todos', label: 'Todos os estados' }, ...ESTADOS]}
        />
      </div>
      <div className={cn('min-w-0', municipioLargo && 'col-span-2')}>
        <Label htmlFor={id('municipio')} className={ROTULO}>
          Município
        </Label>
        <MunicipalitySelect
          id={id('municipio')}
          value={rascunho.municipalityId}
          onChange={(municipalityId) => setDraft({ municipalityId })}
          uf={rascunho.uf}
        />
      </div>
      <div className="min-w-0">
        <Label htmlFor={id('faixa')} className={ROTULO}>
          Faixa etária
        </Label>
        <SeletorComBusca
          id={id('faixa')}
          value={rascunho.ageGroup}
          onChange={(valor) => setDraft({ ageGroup: valor as AgeGroup })}
          options={FAIXAS}
          placeholderDaBusca="Buscar faixa…"
        />
      </div>
      <div className="min-w-0">
        <Label htmlFor={id('dose')} className={ROTULO}>
          Dose
        </Label>
        <SeletorComBusca
          id={id('dose')}
          value={rascunho.dose}
          onChange={(valor) => setDraft({ dose: valor as Dose })}
          options={DOSES}
          placeholderDaBusca="Buscar dose…"
        />
      </div>
      <div className="min-w-0">
        <Label htmlFor={id('ano')} className={ROTULO}>
          Ano
        </Label>
        <SeletorComBusca
          id={id('ano')}
          value={rascunho.period}
          onChange={(period) => setDraft({ period })}
          options={ANOS}
          placeholderDaBusca="Buscar ano…"
        />
      </div>
      <div className="min-w-0">
        <Label htmlFor={id('sexo')} className={ROTULO}>
          Sexo
        </Label>
        <SeletorComBusca
          id={id('sexo')}
          value={rascunho.sex}
          onChange={(valor) => setDraft({ sex: valor as Sex })}
          options={SEXOS}
          placeholderDaBusca="Buscar sexo…"
        />
      </div>
    </>
  )
}

/**
 * "Aplicar" e "Limpar filtros" — `k` do gabarito.
 *
 * A confirmação fica ao lado dos botões (`role="status"`), e não num aviso
 * flutuante: o aviso do canto caía em cima do campo de município do painel.
 * Na folha, "Aplicar" fecha e avisa; "Limpar" mantém a folha aberta para a
 * pessoa já escolher outro recorte.
 */
function Acoes({ onAplicado }: { onAplicado?: () => void }) {
  const rascunho = useFilterStore((state) => state.draft)
  const aplicado = useFilterStore((state) => state.applied)
  const aplicar = useFilterStore((state) => state.apply)
  const limpar = useFilterStore((state) => state.reset)
  const pendente = hasPendingChanges(rascunho, aplicado)
  const ativos = countActiveFilters(aplicado)
  const [aviso, setAviso] = useState('')

  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(''), 4000)
    return () => clearTimeout(t)
  }, [aviso])

  return (
    <div className="flex flex-wrap items-center gap-2">
      <p
        role="status"
        aria-live="polite"
        className="text-micro text-foreground-secondary min-h-4 w-full sm:order-last sm:w-auto"
      >
        {aviso}
      </p>
      <Button
        size="toque"
        disabled={!pendente}
        onClick={() => {
          aplicar()
          if (onAplicado) {
            toast.success('Filtros aplicados.')
            onAplicado()
          } else setAviso('Filtros aplicados.')
        }}
      >
        Aplicar
      </Button>
      <Button
        variant="outline"
        size="toque"
        disabled={ativos === 0 && !pendente}
        onClick={() => {
          limpar()
          setAviso('Filtros limpos.')
        }}
      >
        Limpar filtros
      </Button>
    </div>
  )
}

/**
 * A folha de filtros globais: uma só para a plataforma inteira, montada no
 * `AppLayout` e aberta pelo botão "Filtros" do cabeçalho (qualquer tela) ou da
 * página. Embaixo no celular, na lateral no computador.
 */
export function FiltrosGlobaisSheet() {
  const aberto = useUIStore((state) => state.filtrosAbertos)
  const setAberto = useUIStore((state) => state.setFiltrosAbertos)
  const emCelular = useMediaQuery('(max-width: 767px)')

  return (
    <Sheet open={aberto} onOpenChange={setAberto}>
      <SheetContent
        side={emCelular ? 'bottom' : 'right'}
        className={cn('gap-1', emCelular && 'max-h-[85dvh]')}
      >
        <SheetHeader>
          <SheetTitle className="text-body font-semibold">Filtros</SheetTitle>
          <SheetDescription className="text-small text-foreground-secondary">
            Defina o território e o período. Toque em Aplicar para atualizar o recorte nas telas de
            análise e na Nira.
          </SheetDescription>
        </SheetHeader>
        <div className="grid min-h-0 flex-1 grid-cols-2 content-start gap-x-3 gap-y-2.5 overflow-y-auto px-4 pb-1">
          <Campos sufixo="-folha" municipioLargo />
        </div>
        <div className="border-border border-t p-4">
          <Acoes onAplicado={() => setAberto(false)} />
        </div>
      </SheetContent>
    </Sheet>
  )
}

/** O botão "Filtros" com a contagem de ativos; abre a folha global. */
export function BotaoDeFiltros({
  className,
  rotulo = true,
  'data-passeio': dataPasseio,
}: {
  className?: string
  rotulo?: boolean
  /** Alvo do passeio da Nira (decisão 021). */
  'data-passeio'?: string
}) {
  const ativos = useFilterStore((state) => countActiveFilters(state.applied))
  const abrir = useUIStore((state) => state.setFiltrosAbertos)
  const nome = ativos > 0 ? `Filtros (${ativos} ativos)` : 'Filtros'

  return (
    <Hint content={rotulo ? undefined : nome}>
      <Button
        variant="outline"
        size={rotulo ? 'toque' : 'icon'}
        onClick={() => abrir(true)}
        aria-label={rotulo ? undefined : nome}
        data-passeio={dataPasseio}
        className={cn('relative gap-2', className)}
      >
        <SlidersHorizontal className="size-4" aria-hidden="true" />
        {rotulo ? 'Filtros' : null}
        {ativos > 0 ? (
          rotulo ? (
            <span className="bg-accent text-micro rounded-full px-1.5 font-semibold">{ativos}</span>
          ) : (
            <span
              aria-hidden="true"
              className="bg-primary text-primary-foreground absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full text-[10px] font-semibold"
            >
              {ativos}
            </span>
          )
        ) : null}
      </Button>
    </Hint>
  )
}

/**
 * Barra de ações da página. Os filtros moram só no botão do cabeçalho (folha
 * global); aqui fica o resumo do recorte aplicado e as ações da tela:
 * limpar o recorte e imprimir/salvar em PDF.
 */
export function GlobalFilters({ className }: { className?: string }) {
  useAquecerSelecaoDeMunicipios()
  const aplicado = useFilterStore((state) => state.applied)
  const limpar = useFilterStore((state) => state.reset)
  const ativos = countActiveFilters(aplicado)
  const [de, ate] = aplicado.period.split('-')
  const recorte = [
    de === ate ? `Ano ${de}` : `Período ${de}–${ate}`,
    aplicado.uf ?? 'Brasil',
    aplicado.municipalityId,
    aplicado.ageGroup !== DEFAULT_FILTERS.ageGroup ? aplicado.ageGroup : null,
    aplicado.sex !== DEFAULT_FILTERS.sex ? aplicado.sex : null,
    aplicado.dose !== DEFAULT_FILTERS.dose ? aplicado.dose : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <section
      aria-label="Ações da página"
      className={cn('flex flex-wrap items-center justify-between gap-2', className)}
      data-print-hidden
    >
      <div className="min-w-0 space-y-1">
        <p className="text-small text-foreground-secondary min-w-0 truncate">{recorte}</p>
        <AvisoDeCompletude />
      </div>
      <div className="flex items-center gap-2">
        {ativos > 0 ? (
          <Button variant="outline" size="toque" onClick={() => limpar()} className="gap-2">
            <X className="size-4" aria-hidden="true" />
            Limpar filtros
          </Button>
        ) : null}
      </div>
    </section>
  )
}
