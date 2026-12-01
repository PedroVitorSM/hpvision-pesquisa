import { useState } from 'react'
import { ExternalLink, Settings2, ShieldCheck } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { NavLink } from '@/components/ui/link'
import { GerenciarCookiesModal } from '@/features/legal/components/CookieBanner'
import { useCookieConsent } from '@/features/legal/cookieConsent'
import {
  GrupoDeAjustes,
  LinhaDeAjuste,
} from '@/features/settings/componentes/configuracoes/GrupoDeAjustes'
import { formatDateTime } from '@/utils/format'

/** Seção de configurações para governança de cookies e direitos da LGPD. */
export function PrivacidadeECookies() {
  const [modalAberto, setModalAberto] = useState(false)
  const { consentimento } = useCookieConsent()

  const dataFormatada = consentimento?.dataConsentimento
    ? formatDateTime(consentimento.dataConsentimento)
    : 'Consentimento padrão do sistema'

  return (
    <>
      <GrupoDeAjustes
        titulo="Privacidade e Cookies (LGPD)"
        Icone={ShieldCheck}
        descricao="Em conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018), o HPVISION utiliza apenas cookies estritamente necessários e armazenamento local seguro."
      >
        <div className="divide-border -my-1 divide-y">
          <LinhaDeAjuste
            rotulo="Preferências de dados e cookies"
            nota={`Status: ${consentimento ? 'Personalizado pelo usuário' : 'Padrão do sistema'} · Registrado: ${dataFormatada}`}
            controle={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setModalAberto(true)}
                className="w-full gap-2 justify-center"
              >
                <Settings2 className="size-3.5" aria-hidden="true" />
                Gerenciar cookies
              </Button>
            }
          />

          <LinhaDeAjuste
            rotulo="Política de privacidade e termos"
            nota="Consulte como seus dados de saúde, relatórios e auditoria são protegidos nesta plataforma."
            controle={
              <div className="flex items-center gap-2">
                <NavLink
                  to="/privacidade"
                  className="text-primary hover:underline text-body-sm font-medium inline-flex items-center gap-1"
                >
                  Ver política
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </NavLink>
                <span className="text-foreground-muted">·</span>
                <NavLink
                  to="/termos"
                  className="text-primary hover:underline text-body-sm font-medium inline-flex items-center gap-1"
                >
                  Termos de uso
                </NavLink>
              </div>
            }
          />
        </div>
      </GrupoDeAjustes>

      <GerenciarCookiesModal aberto={modalAberto} onFechar={() => setModalAberto(false)} />
    </>
  )
}
