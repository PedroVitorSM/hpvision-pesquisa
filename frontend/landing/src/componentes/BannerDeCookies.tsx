import { useState } from 'react'

/* Mesma chave e formato do app (frontend/src/features/legal/cookieConsent.ts): o consentimento vale nos dois. */
const CHAVE = 'hpvision.cookie_consent'
const VERSAO = 1

function jaConsentiu(): boolean {
  try {
    const salvo = window.localStorage.getItem(CHAVE)
    if (!salvo) return false
    return JSON.parse(salvo)?.versao === VERSAO
  } catch {
    return false
  }
}

function registrar(preferencias: { preferencias: boolean; metricas: boolean }) {
  try {
    window.localStorage.setItem(
      CHAVE,
      JSON.stringify({
        versao: VERSAO,
        dataConsentimento: new Date().toISOString(),
        preferencias: { essenciais: true, ...preferencias },
      }),
    )
  } catch {
    /* Sem armazenamento: o banner volta na próxima visita. */
  }
}

/**
 * Aviso LGPD na tela inicial. Aparece em TODA visita à página, mesmo com escolha salva:
 * quem já escolheu pode manter ou mudar; quem não escolheu ainda decide aqui.
 */
export function BannerDeCookies() {
  const [visivel, setVisivel] = useState(true)
  const [jaEscolheu] = useState(jaConsentiu)
  if (!visivel) return null

  const escolher = (preferencias: { preferencias: boolean; metricas: boolean }) => {
    registrar(preferencias)
    setVisivel(false)
  }

  return (
    <aside
      role="region"
      aria-label="Consentimento de cookies e privacidade"
      className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-xl rounded-2xl border border-current/15 bg-tinta p-4 text-creme shadow-2xl sm:p-5"
    >
      <p className="text-sm leading-relaxed">
        {jaEscolheu ? 'Suas preferências de cookies estão salvas. Quer manter ou mudar? ' : ''}
        Usamos cookies essenciais para o login seguro e preferências locais de navegação. Não usamos
        cookies de publicidade. Veja a{' '}
        <a href="/privacidade" className="underline underline-offset-4">
          política de privacidade
        </a>
        .
      </p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
        {jaEscolheu ? (
          <button
            type="button"
            onClick={() => setVisivel(false)}
            className="rounded-full border border-current/30 px-4 py-2 text-sm font-medium"
          >
            Manter minha escolha
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => escolher({ preferencias: false, metricas: false })}
          className="rounded-full border border-current/30 px-4 py-2 text-sm font-medium"
        >
          Só essenciais
        </button>
        <button
          type="button"
          onClick={() => escolher({ preferencias: true, metricas: true })}
          className="rounded-full bg-creme px-4 py-2 text-sm font-semibold text-tinta"
        >
          Aceitar todos
        </button>
      </div>
    </aside>
  )
}
