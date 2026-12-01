import { useState } from 'react'
import { Cookie, ExternalLink, Lock, Settings2, ShieldCheck } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { NavLink } from '@/components/ui/link'
import { useCookieConsent } from '@/features/legal/cookieConsent'
import { cn } from '@/utils/cn'

/** Modal detalhado para escolher categorias de cookies e dados segundo a LGPD. */
export function GerenciarCookiesModal({
  aberto,
  onFechar,
}: {
  aberto: boolean
  onFechar: () => void
}) {
  const { consentimento, salvarPersonalizado, aceitarTodos } = useCookieConsent()

  const [preferencias, setPreferencias] = useState(
    consentimento?.preferencias.preferencias ?? true,
  )
  const [metricas, setMetricas] = useState(consentimento?.preferencias.metricas ?? true)

  /* O aviso de confirmação sai do hook, depois que o servidor confirma; o modal só fecha se deu certo. */
  const salvar = async () => {
    if (await salvarPersonalizado({ preferencias, metricas })) onFechar()
  }

  const aceitarTudo = async () => {
    if (await aceitarTodos()) onFechar()
  }

  return (
    <Modal
      open={aberto}
      onOpenChange={(abrir) => {
        if (!abrir) onFechar()
      }}
      title="Preferências de cookies e privacidade"
      description="Gerencie como o HPVISION utiliza cookies e armazenamento local no seu navegador, em conformidade com a LGPD (Lei nº 13.709/2018)."
    >
      <div className="space-y-4 pt-1 pb-2">
        {/* Essenciais */}
        <div className="border-border bg-surface-alt/60 rounded-xl border p-3.5 sm:p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Lock className="text-primary size-4 shrink-0" aria-hidden="true" />
                <span className="text-body-sm text-foreground font-semibold">
                  Cookies estritamente essenciais
                </span>
                <span className="bg-primary/10 text-primary border-primary/20 text-micro rounded-full border px-2 py-0.5 font-medium">
                  Sempre ativo
                </span>
              </div>
              <p className="text-micro text-foreground-muted leading-relaxed">
                Indispensáveis para a segurança da sua sessão (cookie HttpOnly contra sequestro de
                contas), verificação em duas etapas e integridade operacional. Não podem ser
                desativados.
              </p>
            </div>
          </div>
        </div>

        {/* Preferências */}
        <div className="border-border bg-surface-alt/40 rounded-xl border p-3.5 sm:p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <span className="text-body-sm text-foreground font-semibold">
                Preferências de interface
              </span>
              <p className="text-micro text-foreground-muted leading-relaxed">
                Armazenam seu tema preferido (claro/escuro), densidade visual e preferências de
                layout salvas no seu navegador para evitar que sejam redefinidas a cada visita.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferencias}
              onClick={() => setPreferencias(!preferencias)}
              className="focus-visible:ring-ring mt-0.5 shrink-0 rounded-full focus-visible:ring-2 focus-visible:outline-none"
              aria-label="Alternar cookies de preferências"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'relative inline-flex h-6 w-11 items-center rounded-full transition-colors',
                  preferencias ? 'bg-primary' : 'bg-surface-sunken border-border border',
                )}
              >
                <span
                  className={cn(
                    'inline-block size-4.5 rounded-full transition-transform',
                    preferencias
                      ? 'bg-primary-foreground translate-x-5.5'
                      : 'bg-foreground-muted translate-x-1',
                  )}
                />
              </span>
            </button>
          </div>
        </div>

        {/* Métricas */}
        <div className="border-border bg-surface-alt/40 rounded-xl border p-3.5 sm:p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <span className="text-body-sm text-foreground font-semibold">
                Métricas de desempenho e uso
              </span>
              <p className="text-micro text-foreground-muted leading-relaxed">
                Medições agregadas de tempo de resposta da API e estabilidade para melhoria contínua
                da plataforma, sem qualquer rastreamento cruzado ou identificação pessoal.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={metricas}
              onClick={() => setMetricas(!metricas)}
              className="focus-visible:ring-ring mt-0.5 shrink-0 rounded-full focus-visible:ring-2 focus-visible:outline-none"
              aria-label="Alternar métricas de desempenho"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'relative inline-flex h-6 w-11 items-center rounded-full transition-colors',
                  metricas ? 'bg-primary' : 'bg-surface-sunken border-border border',
                )}
              >
                <span
                  className={cn(
                    'inline-block size-4.5 rounded-full transition-transform',
                    metricas
                      ? 'bg-primary-foreground translate-x-5.5'
                      : 'bg-foreground-muted translate-x-1',
                  )}
                />
              </span>
            </button>
          </div>
        </div>

        <div className="text-micro text-foreground-muted flex items-center justify-between pt-1">
          <NavLink
            to="/privacidade"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline inline-flex items-center gap-1"
          >
            Ler política de privacidade completa
            <ExternalLink className="size-3" aria-hidden="true" />
          </NavLink>
        </div>
      </div>

      <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={onFechar} className="w-full sm:w-auto">
          Cancelar
        </Button>
        <Button variant="outline" onClick={salvar} className="w-full sm:w-auto">
          Salvar preferências
        </Button>
        <Button variant="default" onClick={aceitarTudo} className="w-full sm:w-auto">
          Aceitar todos
        </Button>
      </div>
    </Modal>
  )
}

/** Banner flutuante no rodapé para consentimento de cookies e privacidade LGPD. */
export function CookieBanner() {
  const {
    consentido,
    verificando,
    modalAberto,
    abrirModal,
    fecharModal,
    aceitarTodos,
    aceitarEssenciais,
  } = useCookieConsent()

  /* Enquanto o servidor não responde, nada aparece (sem piscar); com escolha válida, some de vez. */
  if (verificando || (consentido && !modalAberto)) return null

  const handleAceitarTodos = () => void aceitarTodos()
  const handleAceitarEssenciais = () => void aceitarEssenciais()

  return (
    <>
      {!consentido ? (
        <aside
          role="region"
          aria-label="Consentimento de cookies e privacidade"
          className="animate-in fade-in slide-in-from-bottom-4 fixed right-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] left-3 z-[100] transition-all duration-300 motion-reduce:animate-none sm:bottom-6 sm:right-6 sm:left-auto sm:max-w-xl"
        >
          <div className="border-border-strong bg-surface text-foreground shadow-raised backdrop-blur-md flex flex-col gap-3.5 rounded-2xl border p-4.5 sm:p-5 ring-1 ring-border/50">
            <div className="flex items-start gap-3">
              <div className="bg-primary/10 text-primary mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl">
                <Cookie className="size-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-body-sm text-foreground">
                  <ShieldCheck className="text-primary size-4" aria-hidden="true" />
                  <span>Sua privacidade e cookies (LGPD)</span>
                </div>
                <p className="text-micro text-foreground-muted leading-relaxed">
                  O HPVISION utiliza cookies essenciais para autenticação segura e funcionamento do
                  sistema, além de preferências locais de navegação. Não utilizamos cookies para
                  rastreamento publicitário. Saiba mais em nossa{' '}
                  <NavLink
                    to="/privacidade"
                    className="text-primary hover:underline font-medium inline-inline"
                  >
                    Política de Privacidade
                  </NavLink>
                  .
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse items-stretch gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end">
              <Button
                variant="ghost"
                size="sm"
                onClick={abrirModal}
                className="text-foreground-muted hover:text-foreground text-micro h-9 justify-center gap-1.5"
              >
                <Settings2 className="size-3.5" aria-hidden="true" />
                Personalizar
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleAceitarEssenciais}
                className="text-micro h-9 justify-center"
              >
                Apenas essenciais
              </Button>
              <Button
                variant="default"
                size="sm"
                onClick={handleAceitarTodos}
                className="text-micro h-9 justify-center font-semibold"
              >
                Aceitar todos
              </Button>
            </div>
          </div>
        </aside>
      ) : null}

      <GerenciarCookiesModal aberto={modalAberto} onFechar={fecharModal} />
    </>
  )
}
