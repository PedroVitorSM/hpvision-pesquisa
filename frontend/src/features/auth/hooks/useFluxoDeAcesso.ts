import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { FormEvent } from 'react'

import { useEsperaDeReenvio } from '@/features/auth/components/reenvio'
import {
  destinoInternoValido,
  gravarSegundosRateLimit,
  lerLoopSalvo,
  lerSegundosRateLimit,
  salvarLoop,
  type AuthView,
  type EstadoLoopVerificacao,
} from '@/features/auth/estadoDeAcesso'
import {
  mensagensDeFalhaDeLogin,
  mensagensDeFalhaGoogle,
  recoverySchema,
  signInSchema,
} from '@/features/auth/validation'
import { authService } from '@/services'
import { ApiError } from '@/services/apiClient'
import { API_URL } from '@/services/environment'
import { queryKeys } from '@/services/queryKeys'
import { useAuthStore } from '@/stores/authStore'
import { useFilterStore } from '@/stores/filterStore'

/** A coluna do formulário some antes de abrir o painel. */
const TEMPO_DE_SAIDA_MS = 450

/**
 * O backend sabe se as credenciais do Google existem nesta instalação.
 *
 * A pergunta é pública, sem cache e com prazo curto: se não houver resposta
 * (rede fora, versão antiga do backend), o clique segue para a rota do Google,
 * que também sabe devolver ao login com um aviso em vez de despejar JSON.
 */
async function googleEstaDisponivel(): Promise<boolean | null> {
  try {
    const resposta = await fetch(`${API_URL}/auth/google/disponivel`, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(2500),
    })
    if (!resposta.ok) return null
    const corpo = (await resposta.json()) as { disponivel?: boolean }
    return typeof corpo.disponivel === 'boolean' ? corpo.disponivel : null
  } catch {
    return null
  }
}

export interface OpcoesDoFluxo {
  initialMode?: AuthView
  defaultVerificationPurpose?: 'verificacao' | 'dispositivo'
}

/**
 * A máquina de estados do acesso: entrar, criar conta, recuperar a senha e o
 * laço do código de 6 dígitos (que segura a pessoa até verificar, inclusive
 * depois de recarregar). A apresentação fica nos componentes; aqui só regra.
 */
export function useFluxoDeAcesso({
  initialMode = 'sign-in',
  defaultVerificationPurpose,
}: OpcoesDoFluxo) {
  const navigate = useNavigate()
  const location = useLocation()
  /* Dentro da landing o login vive num quadro: navegar aqui dentro trocaria só
     o conteúdo do quadro. Quem muda a página inteira é a página de fora. */
  const enquadrado = typeof window !== 'undefined' && window.parent !== window
  const signIn = useAuthStore((estado) => estado.signIn)
  const usuario = useAuthStore((estado) => estado.user)
  const applyFilterNow = useFilterStore((estado) => estado.applyNow)
  const queryClient = useQueryClient()
  const [saindo, setSaindo] = useState(false)

  const stateRota = (location.state ?? null) as {
    from?: string
    email?: string
    senha?: string
    codigoDemonstracao?: string
  } | null
  /* Não restaurar a Nira como entrada automática, inclusive em sessões expiradas. */
  const origem = stateRota?.from
  const destino = destinoInternoValido(origem) && !origem.startsWith('/iris')
    ? origem
    : '/entrada'

  // Se houver um loop de verificação pendente na sessão, mantém o usuário nele até verificar.
  const [loop, setLoop] = useState<EstadoLoopVerificacao | null>(() => {
    const salvo = lerLoopSalvo()
    if (salvo) return salvo
    if (defaultVerificationPurpose && stateRota?.email) {
      return {
        email: stateRota.email,
        senha: stateRota.senha,
        proposito: defaultVerificationPurpose,
        codigoDemonstracao: stateRota.codigoDemonstracao ?? null,
      }
    }
    return null
  })

  const [view, setView] = useState<AuthView>(() => (loop ? 'codigo' : initialMode))
  const [erro, setErro] = useState<string | null>(() => {
    if (loop) return null
    const codigo = new URLSearchParams(location.search).get('erro')
    return codigo ? (mensagensDeFalhaGoogle[codigo] ?? null) : null
  })
  const [aviso, setAviso] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [reenviando, setReenviando] = useState(false)
  const [tentativasFalhas, setTentativasFalhas] = useState(0)
  const [rateLimitSeconds, setRateLimitSeconds] = useState<number>(() => lerSegundosRateLimit())
  /* `null` = ainda não se sabe; o clique segue para o Google, que decide. */
  const [googleDisponivel, setGoogleDisponivel] = useState<boolean | null>(null)

  const esperaReenvio = useEsperaDeReenvio(loop?.proposito ?? 'verificacao')

  // Redireciona apenas quando já existe sessão verificada. Dentro da landing, o
  // login terminou: a página de fora é avisada e troca o documento inteiro, para
  // a URL deixar de ser a da landing e a sessão valer fora do quadro.
  useEffect(() => {
    if (!usuario || loop) return
    if (enquadrado) {
      window.parent.postMessage({ type: 'hpv-login-concluido', destino }, window.location.origin)
      return
    }
    void navigate(destino, { replace: true })
  }, [usuario, loop, destino, navigate, enquadrado])

  // Contagem regressiva do rate-limit
  useEffect(() => {
    if (rateLimitSeconds <= 0) return
    const id = window.setInterval(() => setRateLimitSeconds(lerSegundosRateLimit()), 1000)
    return () => window.clearInterval(id)
  }, [rateLimitSeconds])

  /*
   * O Google recusa ser embutido, então o clique precisa navegar a página de
   * fora. Antes, pergunta ao backend se as credenciais existem: sem elas, o
   * aviso aparece no próprio formulário em vez de a tela virar um JSON de erro.
   */
  useEffect(() => {
    let ativo = true
    void googleEstaDisponivel().then((disponivel) => {
      if (ativo && disponivel !== null) setGoogleDisponivel(disponivel)
    })
    return () => {
      ativo = false
    }
  }, [])

  const ativarRateLimit = (segundos: number) => {
    const tempo = Math.max(5, segundos)
    gravarSegundosRateLimit(tempo)
    setRateLimitSeconds(tempo)
  }

  const entrarEmLoopDeVerificacao = (novoLoop: EstadoLoopVerificacao, mensagemAviso?: string) => {
    salvarLoop(novoLoop)
    setLoop(novoLoop)
    setErro(null)
    setAviso(mensagemAviso ?? null)
    setView('codigo')
    esperaReenvio.registrarEnvio()
  }

  const cancelarLoopVerificacao = () => {
    salvarLoop(null)
    setLoop(null)
    setErro(null)
    setAviso(null)
    setTentativasFalhas(0)
    setView('sign-in')
  }

  const tratarErroRateLimit = (falha: unknown): boolean => {
    if (
      falha instanceof ApiError &&
      (falha.status === 429 ||
        falha.code === 'limite-excedido' ||
        falha.code === 'codigo-bloqueado')
    ) {
      ativarRateLimit(falha.retryAfter ?? 30)
      setErro(falha.message)
      return true
    }
    return false
  }

  /**
   * Sessão aceita: a coluna sai de cena e só então o painel abre.
   *
   * A navegação fica com o efeito acima, que também sabe avisar a landing
   * quando o login está dentro do quadro.
   */
  const concluirEntrada = (sessao: Parameters<typeof signIn>[0]) => {
    setSaindo(true)
    window.setTimeout(() => signIn(sessao), TEMPO_DE_SAIDA_MS)
  }

  const comecar = () => {
    setErro(null)
    setAviso(null)
  }

  /* ------------------------------ 1. LOGIN ------------------------------ */
  const handleSignIn = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    if (rateLimitSeconds > 0) return
    comecar()

    const form = new FormData(evento.currentTarget)
    const lembrar = true
    const validado = signInSchema.safeParse({
      email: String(form.get('email') ?? '').trim(),
      password: String(form.get('password') ?? ''),
      remember: lembrar,
    })

    if (!validado.success) {
      setErro(validado.error.issues[0]?.message ?? 'Confira os dados informados.')
      return
    }

    /* Antes do pedido: a sessão pode nascer aqui ou depois do código do navegador. */
    setEnviando(true)
    try {
      const sessao = await authService.signIn(validado.data.email, validado.data.password, lembrar)
      salvarLoop(null)
      setLoop(null)
      concluirEntrada(sessao)
    } catch (falha) {
      if (tratarErroRateLimit(falha)) return

      const codigo =
        falha instanceof ApiError
          ? (falha.code ?? 'credenciais-invalidas')
          : 'credenciais-invalidas'
      const codigoDemo = falha instanceof ApiError ? falha.codigoDemonstracao : null

      if (codigo === 'aguardando-aprovacao') {
        setAviso(falha instanceof ApiError ? falha.message : null)
        setView('aguardando')
        return
      }

      if (codigo === 'email-nao-verificado' || codigo === 'dispositivo-nao-verificado') {
        const dispositivo = codigo === 'dispositivo-nao-verificado'
        entrarEmLoopDeVerificacao(
          {
            email: validado.data.email,
            senha: validado.data.password,
            proposito: dispositivo ? 'dispositivo' : 'verificacao',
            codigoDemonstracao: codigoDemo,
          },
          dispositivo
            ? 'Segurança em 2 etapas: confirme o código de 6 dígitos para liberar a sessão.'
            : 'Verificação obrigatória: confirme o código de 6 dígitos enviado para seu e-mail.',
        )
        return
      }

      const novasFalhas = tentativasFalhas + 1
      setTentativasFalhas(novasFalhas)
      if (novasFalhas >= 5) ativarRateLimit(20)

      const mensagem = falha instanceof ApiError ? falha.message : ''
      setErro(
        mensagensDeFalhaDeLogin[codigo] ||
          mensagem ||
          mensagensDeFalhaDeLogin['credenciais-invalidas'] ||
          'E-mail ou senha incorretos.',
      )
    } finally {
      setEnviando(false)
    }
  }

  /* ---------------------------- 2. CRIAR CONTA ---------------------------- */
  const handleSignUp = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    if (rateLimitSeconds > 0) return
    comecar()

    const form = new FormData(evento.currentTarget)
    const nome = String(form.get('name') ?? '').trim()
    const email = String(form.get('email') ?? '').trim()
    const senha = String(form.get('password') ?? '')
    /* Vazio no cadastro normal (sem cargo livre): quem decide é o servidor. */
    const papel = String(form.get('papel') ?? '') || undefined

    if (!nome || !email) {
      setErro('Informe seu nome completo e um e-mail válido.')
      return
    }
    if (senha.length < 8) {
      setErro('A senha precisa de ao menos 8 caracteres.')
      return
    }

    setEnviando(true)
    try {
      const resposta = await authService.requestAccess({ nome, email, senha, papel })
      entrarEmLoopDeVerificacao(
        {
          email,
          senha,
          proposito: 'verificacao',
          codigoDemonstracao: resposta.codigoDemonstracao ?? null,
        },
        'Conta criada. Digite o código de 6 dígitos que enviamos para confirmar o e-mail.',
      )
    } catch (falha) {
      if (tratarErroRateLimit(falha)) return
      /* Outra pessoa confirmou o cargo antes: a lista recarrega sem ele. */
      if (falha instanceof ApiError && falha.code === 'papel-ocupado') {
        void queryClient.invalidateQueries({ queryKey: queryKeys.papeis() })
      }
      setErro(
        falha instanceof ApiError && falha.status > 0
          ? falha.message
          : 'Não foi possível concluir o cadastro. Tente novamente em instantes.',
      )
    } finally {
      setEnviando(false)
    }
  }

  /* ----------------------- 3. RECUPERAR SENHA ----------------------- */
  const handleRecover = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    if (rateLimitSeconds > 0) return
    comecar()

    const validado = recoverySchema.safeParse({
      email: String(new FormData(evento.currentTarget).get('email') ?? '').trim(),
    })
    if (!validado.success) {
      setErro(validado.error.issues[0]?.message ?? 'Informe um e-mail válido.')
      return
    }

    setEnviando(true)
    try {
      const resposta = await authService.requestPasswordReset(validado.data.email)
      entrarEmLoopDeVerificacao(
        {
          email: validado.data.email,
          proposito: 'recuperacao',
          codigoDemonstracao: resposta.codigoDemonstracao ?? null,
        },
        'Enviamos o código de recuperação. Informe-o abaixo junto da sua nova senha.',
      )
    } catch (falha) {
      if (tratarErroRateLimit(falha)) return
      setErro(
        falha instanceof ApiError && falha.status > 0
          ? falha.message
          : 'Não foi possível iniciar a recuperação. Verifique sua conexão.',
      )
    } finally {
      setEnviando(false)
    }
  }

  /** Erro de código: conta a tentativa e trava por 15 s na quarta. */
  const falhaDeCodigo = (falha: unknown, padrao: string) => {
    const novas = tentativasFalhas + 1
    setTentativasFalhas(novas)
    if (novas >= 4) ativarRateLimit(15)
    setErro(falha instanceof ApiError && falha.status > 0 ? falha.message : padrao)
  }

  /* ---------------- 4. LOOP DE VERIFICAÇÃO DE CÓDIGO ---------------- */
  const handleCodigo = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    if (rateLimitSeconds > 0) return
    comecar()

    const form = new FormData(evento.currentTarget)
    const codigo = String(form.get('codigo') ?? '').trim()
    const emailInformado = loop?.email || String(form.get('email') ?? '').trim()
    const proposito = loop?.proposito ?? defaultVerificationPurpose ?? 'verificacao'

    if (!emailInformado) {
      setErro('Informe o e-mail que recebeu o código.')
      return
    }
    if (codigo.length !== 6) {
      setErro('O código de verificação possui exatamente 6 dígitos.')
      return
    }

    // Caso 4A: Recuperação de senha (código + nova senha)
    if (proposito === 'recuperacao') {
      const novaSenha = String(form.get('senha') ?? '')
      if (novaSenha.length < 8) {
        setErro('A nova senha precisa de ao menos 8 caracteres.')
        return
      }
      setEnviando(true)
      try {
        await authService.redefinirSenha(emailInformado, codigo, novaSenha)
        salvarLoop(null)
        setLoop(null)
        toast.success('Senha redefinida com sucesso.', {
          description: 'Faça login e confirme o código de acesso para entrar.',
        })
        setView('sign-in')
      } catch (falha) {
        if (tratarErroRateLimit(falha)) return
        falhaDeCodigo(falha, 'Código inválido ou expirado. Permaneça nesta tela e tente novamente.')
      } finally {
        setEnviando(false)
      }
      return
    }

    // Caso 4B: Verificação obrigatória de login/dispositivo ou de nova conta
    setEnviando(true)
    try {
      const sessao =
        proposito === 'dispositivo' && loop?.senha
          ? await authService.verificarDispositivo(emailInformado, loop.senha, codigo)
          : await authService.verificarCodigo(emailInformado, codigo)

      if (loop?.ufPreferida) applyFilterNow({ uf: loop.ufPreferida })
      salvarLoop(null)
      setLoop(null)
      setTentativasFalhas(0)
      void queryClient.invalidateQueries({ queryKey: queryKeys.papeis() })
      concluirEntrada(sessao)
    } catch (falha) {
      if (tratarErroRateLimit(falha)) return
      /* E-mail confirmado, mas sem cargo livre: a administração aprova. */
      if (falha instanceof ApiError && falha.code === 'aguardando-aprovacao') {
        salvarLoop(null)
        setLoop(null)
        setTentativasFalhas(0)
        void queryClient.invalidateQueries({ queryKey: queryKeys.papeis() })
        setAviso(falha.message)
        setView('aguardando')
        return
      }
      falhaDeCodigo(falha, 'Código incorreto. A sessão continua retida até a verificação.')
    } finally {
      setEnviando(false)
    }
  }

  /* ----------------------- 5. REENVIAR CÓDIGO ----------------------- */
  const handleReenviar = () => {
    if (esperaReenvio.esperando || rateLimitSeconds > 0) return
    const emailAlvo = loop?.email
    const proposito = loop?.proposito ?? defaultVerificationPurpose ?? 'verificacao'
    if (proposito === 'google') {
      setErro('Entre com o Google de novo para receber um código novo.')
      return
    }
    if (!emailAlvo) {
      setErro('Informe o e-mail para receber um código novo.')
      return
    }
    setErro(null)
    setReenviando(true)
    authService
      .reenviarCodigo(emailAlvo, proposito)
      .then((res) => {
        if (res.codigoDemonstracao && loop) {
          const atualizado = { ...loop, codigoDemonstracao: res.codigoDemonstracao }
          salvarLoop(atualizado)
          setLoop(atualizado)
        }
        setAviso('Enviamos um novo código de 6 dígitos. O código anterior foi invalidado.')
      })
      .catch((falha: unknown) => {
        if (!tratarErroRateLimit(falha)) {
          setAviso('Solicitação de reenvio processada. Confira sua caixa de entrada.')
        }
      })
      .finally(() => {
        esperaReenvio.registrarEnvio()
        setReenviando(false)
      })
  }

  const trocarVisao = (novaView: AuthView) => {
    if (loop) return // Em loop de verificação, só sai se cancelar explicitamente
    comecar()
    setView(novaView)
  }

  /*
   * Vai ao backend, que redireciona para o Google e volta com a sessão aberta.
   *
   * Dentro da landing o Google não pode abrir num quadro (ele recusa ser
   * embutido): a navegação vai para a página de fora. Se o backend já avisou
   * que não há credenciais, nem sai daqui — o aviso aparece no formulário, que
   * é o que a pessoa precisa ler. Sem essa checagem, o clique levava a página
   * inteira para um JSON de erro, fora do login e sem caminho de volta.
   */
  const avisarGoogle = async () => {
    let disponivel = googleDisponivel
    /* Clique antes de a consulta do efeito voltar: pergunta na hora. */
    if (disponivel === null) {
      disponivel = await googleEstaDisponivel()
      if (disponivel !== null) setGoogleDisponivel(disponivel)
    }
    if (disponivel === false) {
      setErro(mensagensDeFalhaGoogle['google-indisponivel'] ?? null)
      return
    }
    ;(window.top ?? window).location.assign(`${API_URL}/auth/google`)
  }

  const visao: AuthView = loop ? 'codigo' : view

  return {
    visao,
    saindo,
    erro,
    aviso,
    enviando,
    reenviando,
    rateLimitSeconds,
    esperaDeReenvio: esperaReenvio.segundos,
    loop,
    emailDaRota: stateRota?.email,
    handleSignIn,
    handleSignUp,
    handleRecover,
    handleCodigo,
    handleReenviar,
    cancelarLoopVerificacao,
    trocarVisao,
    avisarGoogle,
  }
}
