import { Palette, PanelLeft } from 'lucide-react'
import { toast } from 'sonner'

import { OPCOES_DE_TEMA } from '@/components/layout/ThemeSwitcher'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { NavItem } from '@/constants/navigation'
import {
  GrupoDeAjustes,
  LinhaDeAjuste,
} from '@/features/settings/componentes/configuracoes/GrupoDeAjustes'
import { useThemeStore } from '@/stores/themeStore'
import { useUIStore } from '@/stores/uiStore'
import { cn } from '@/utils/cn'

type Densidade = 'confortavel' | 'compacta'

/** Tema em controle segmentado: Automático (padrão, segue o aparelho), Claro ou Escuro. */
export function AjusteDeAparencia() {
  const preference = useThemeStore((s) => s.preference)
  const setPreference = useThemeStore((s) => s.setPreference)
  return (
    <GrupoDeAjustes
      titulo="Aparência"
      Icone={Palette}
      descricao="No Automático (o padrão), o tema acompanha o seu aparelho. Claro ou Escuro fixam o tema."
    >
      <div className="bg-surface-alt grid grid-cols-3 gap-1 rounded-xl p-1">
        {OPCOES_DE_TEMA.map(({ value, label, icon: Icone }) => {
          const ativo = preference === value
          return (
            <button
              key={value}
              type="button"
              aria-pressed={ativo}
              onClick={() => {
                setPreference(value)
                toast.success(`Tema ${label.toLowerCase()} aplicado.`)
              }}
              className={cn(
                'focus-visible:ring-ring flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none sm:min-h-11 sm:flex-row sm:gap-2 sm:px-2 sm:text-sm',
                ativo
                  ? 'bg-surface text-foreground shadow-sm'
                  : 'text-foreground-secondary hover:text-foreground',
              )}
            >
              <Icone className="size-4 shrink-0" aria-hidden="true" />
              {label}
            </button>
          )
        })}
      </div>
    </GrupoDeAjustes>
  )
}

/** A tela que abre depois de entrar e a densidade das tabelas. */
export function AjusteDeInterface({ paginasDisponiveis }: { paginasDisponiveis: NavItem[] }) {
  const density = useUIStore((s) => s.density)
  const setDensity = useUIStore((s) => s.setDensity)
  const startPage = useUIStore((s) => s.startPage)
  const setStartPage = useUIStore((s) => s.setStartPage)

  return (
    <GrupoDeAjustes
      titulo="Interface"
      Icone={PanelLeft}
      descricao="Defina a entrada e a densidade da sua experiência."
    >
      <div className="divide-border divide-y">
        <LinhaDeAjuste
          rotulo={<span id="rotulo-inicial">Tela inicial</span>}
          nota="Para onde o HPVISION leva você ao entrar."
          controle={
            <Select
              value={startPage}
              onValueChange={(valor) => {
                setStartPage(valor)
                const item = paginasDisponiveis.find((p) => p.to === valor)
                toast.success('Tela inicial atualizada.', {
                  description: `Entrar levará direto para ${item?.label ?? valor}.`,
                })
              }}
            >
              <SelectTrigger aria-labelledby="rotulo-inicial" className="h-11 w-full sm:h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {paginasDisponiveis.map((item) => (
                  <SelectItem key={item.to} value={item.to}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          }
        />
        <LinhaDeAjuste
          rotulo={<span id="rotulo-densidade">Densidade dos dados</span>}
          nota="Compacta mostra mais linhas por tela."
          controle={
            <Select
              value={density}
              onValueChange={(valor) => {
                setDensity(valor as Densidade)
                toast.success('Densidade atualizada.')
              }}
            >
              <SelectTrigger aria-labelledby="rotulo-densidade" className="h-11 w-full sm:h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="confortavel">Confortável</SelectItem>
                <SelectItem value="compacta">Compacta</SelectItem>
              </SelectContent>
            </Select>
          }
        />
      </div>
    </GrupoDeAjustes>
  )
}
