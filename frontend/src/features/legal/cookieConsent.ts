import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { toast } from 'sonner'

import { privacyService, type ConsentimentoDoServidor } from '@/services'

export interface CookiePreferences {
  /** Cookies estritamente necessários para autenticação e segurança (HttpOnly, CSRF). */
  essenciais: true
  /** Armazenamento de preferências de interface (tema, densidade, navegação). */
  preferencias: boolean
  /** Métricas agregadas de desempenho e diagnóstico sem identificação pessoal. */
  metricas: boolean
}

export interface CookieConsentRecord {
  versao: number
  dataConsentimento: string
  preferencias: CookiePreferences
}

/** Espelho local, só para leitura rápida por outras telas. NÃO decide se o aviso aparece: quem decide é o servidor. */
export const CHAVE_COOKIE_CONSENT = 'hpvision.cookie_consent'
export const VERSAO_COOKIE_CONSENT = 1

type Situacao = 'verificando' | 'sem-escolha' | 'confirmado'
interface Estado {
  situacao: Situacao
  registro: CookieConsentRecord | null
}

const PREFERENCIAS_PADRAO = { preferencias: true, metricas: true }
const APENAS_ESSENCIAIS = { preferencias: false, metricas: false }

const paraRegistro = (c: ConsentimentoDoServidor): CookieConsentRecord => ({
  versao: c.versao,
  dataConsentimento: c.confirmadoEm,
  preferencias: { essenciais: true, preferencias: c.preferencias, metricas: c.metricas },
})

/* ------------------------------------------------------------------ estado */

let estado: Estado = { situacao: 'verificando', registro: null }
const ouvintes = new Set<() => void>()
let consulta: Promise<void> | null = null

function definir(novo: Estado) {
  estado = novo
  try {
    if (novo.registro) window.localStorage.setItem(CHAVE_COOKIE_CONSENT, JSON.stringify(novo.registro))
    else window.localStorage.removeItem(CHAVE_COOKIE_CONSENT)
  } catch {
    /* modo privado restritivo: o espelho é opcional */
  }
  ouvintes.forEach((f) => f())
}

/** Pergunta ao servidor se ESTE navegador ainda tem uma escolha válida (assinatura, versão e validade). */
export function validarConsentimento(): Promise<void> {
  consulta ??= privacyService
    .consentimento()
    .then((r) => {
      definir(
        r.valido && r.consentimento
          ? { situacao: 'confirmado', registro: paraRegistro(r.consentimento) }
          : { situacao: 'sem-escolha', registro: null },
      )
    })
    .catch(() => {
      /* Sem resposta do servidor não dá para afirmar nada: não mostra o aviso por engano nem o esconde. */
    })
    .finally(() => {
      consulta = null
    })
  return consulta
}

/** Só para os testes: volta ao estado de antes de qualquer consulta. */
export function reiniciarConsentimentoParaTestes() {
  estado = { situacao: 'verificando', registro: null }
  consulta = null
  ouvintes.forEach((f) => f())
}

/** Lê o espelho local (leitura rápida; a decisão de mostrar o aviso não passa por aqui). */
export function lerConsentimento(): CookieConsentRecord | null {
  if (typeof window === 'undefined') return null
  try {
    const salvo = window.localStorage.getItem(CHAVE_COOKIE_CONSENT)
    if (!salvo) return null
    const p = JSON.parse(salvo) as Partial<CookieConsentRecord>
    if (!p || p.versao !== VERSAO_COOKIE_CONSENT || !p.preferencias) return null
    return {
      versao: p.versao,
      dataConsentimento: p.dataConsentimento || new Date().toISOString(),
      preferencias: { essenciais: true, preferencias: Boolean(p.preferencias.preferencias), metricas: Boolean(p.preferencias.metricas) },
    }
  } catch {
    return null
  }
}

/** Grava a escolha NO SERVIDOR (cookie assinado). Só vale quando ele confirma. */
export async function salvarConsentimento(escolhas: { preferencias: boolean; metricas: boolean }): Promise<CookieConsentRecord> {
  const r = await privacyService.registrarConsentimento(escolhas)
  const registro = paraRegistro(r.consentimento)
  definir({ situacao: 'confirmado', registro })
  return registro
}

/** Apaga a escolha (no servidor e aqui) para o aviso voltar. */
export async function redefinirConsentimento(): Promise<void> {
  try {
    await privacyService.removerConsentimento()
  } finally {
    definir({ situacao: 'sem-escolha', registro: null })
  }
}

const inscrever = (f: () => void) => {
  ouvintes.add(f)
  return () => ouvintes.delete(f)
}
const instantaneo = () => estado

const quando = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

/** Hook que sincroniza o consentimento (validado no servidor) em toda a aplicação. */
export function useCookieConsent() {
  const atual = useSyncExternalStore(inscrever, instantaneo, instantaneo)
  const [modalAberto, setModalAberto] = useState(false)

  useEffect(() => {
    void validarConsentimento()
    /* Voltou para a aba (ou apagou cookies em outra): confere de novo, para o aviso reaparecer. */
    const aoVoltar = () => {
      if (document.visibilityState === 'visible') void validarConsentimento()
    }
    document.addEventListener('visibilitychange', aoVoltar)
    window.addEventListener('focus', aoVoltar)
    return () => {
      document.removeEventListener('visibilitychange', aoVoltar)
      window.removeEventListener('focus', aoVoltar)
    }
  }, [])

  const registrar = useCallback(async (escolhas: { preferencias: boolean; metricas: boolean }, titulo: string): Promise<boolean> => {
    try {
      const registro = await salvarConsentimento(escolhas)
      setModalAberto(false)
      toast.success(titulo, {
        description: `Confirmado em ${quando(registro.dataConsentimento)}. Você pode mudar em Configurações > Privacidade.`,
      })
      return true
    } catch {
      toast.error('Não foi possível confirmar sua escolha de cookies.', {
        description: 'Verifique a conexão e tente de novo. Enquanto isso, só os cookies essenciais ficam ativos.',
      })
      return false
    }
  }, [])

  return {
    consentimento: atual.registro,
    /** Verdadeiro só quando o servidor confirmou uma escolha válida neste navegador. */
    consentido: atual.situacao === 'confirmado',
    /** Ainda perguntando ao servidor: o aviso espera, para não piscar. */
    verificando: atual.situacao === 'verificando',
    modalAberto,
    abrirModal: () => setModalAberto(true),
    fecharModal: () => setModalAberto(false),
    aceitarTodos: () => registrar(PREFERENCIAS_PADRAO, 'Cookies confirmados'),
    aceitarEssenciais: () => registrar(APENAS_ESSENCIAIS, 'Apenas cookies essenciais confirmados'),
    salvarPersonalizado: (escolhas: Partial<CookiePreferences>) =>
      registrar({ preferencias: escolhas.preferencias ?? true, metricas: escolhas.metricas ?? true }, 'Preferências de cookies confirmadas'),
  }
}
