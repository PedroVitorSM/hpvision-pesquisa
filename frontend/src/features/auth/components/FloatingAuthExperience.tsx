import type { AuthView } from '@/features/auth/estadoDeAcesso'
import { AguardandoAprovacao } from '@/features/auth/components/AguardandoAprovacao'
import { CodeForm } from '@/features/auth/components/CodeForm'
import { MolduraDeAcesso } from '@/features/auth/components/MolduraDeAcesso'
import { RecoveryForm } from '@/features/auth/components/RecoveryForm'
import { SignInForm } from '@/features/auth/components/SignInForm'
import { SignUpForm } from '@/features/auth/components/SignUpForm'
import { useFluxoDeAcesso, type OpcoesDoFluxo } from '@/features/auth/hooks/useFluxoDeAcesso'

const FOTO_EQUIPE = '/marketing/real/landing-data-team.jpg'
const FOTO_VACINA = '/marketing/real/auth-vaccination.jpg'
const FOTO_RECUPERACAO = '/marketing/real/auth-recuperacao.jpg'
const FOTOS = [FOTO_EQUIPE, FOTO_VACINA, FOTO_RECUPERACAO] as const

/** A foto e a frase do painel mudam com a etapa. */
const PAINEL: Record<AuthView, { imagem: string; frase: string }> = {
  'sign-in': { imagem: FOTO_EQUIPE, frase: 'Bem-vindo de volta.' },
  'sign-up': { imagem: FOTO_VACINA, frase: 'Cada dose conta.' },
  recovery: { imagem: FOTO_RECUPERACAO, frase: 'Uma senha nova em dois passos.' },
  codigo: { imagem: FOTO_VACINA, frase: 'Falta só o código.' },
  aguardando: { imagem: FOTO_VACINA, frase: 'Seu acesso está a caminho.' },
}

/**
 * Login, cadastro, recuperação e código — uma página só, que troca de etapa.
 * A regra mora em `useFluxoDeAcesso`; aqui só se escolhe o formulário.
 */
export function FloatingAuthExperience(opcoes: OpcoesDoFluxo) {
  const f = useFluxoDeAcesso(opcoes)
  const { visao } = f

  return (
    <MolduraDeAcesso
      imagens={FOTOS}
      imagem={PAINEL[visao].imagem}
      frase={PAINEL[visao].frase}
      saindo={f.saindo}
    >
      {/* A `key` refaz a entrada a cada troca de etapa. */}
      <div key={visao} className="hpv-entrada-formulario">
        {visao === 'sign-in' ? (
          <SignInForm
            onSubmit={f.handleSignIn}
            onGoogle={f.avisarGoogle}
            onRecuperar={() => f.trocarVisao('recovery')}
            onCriarConta={() => f.trocarVisao('sign-up')}
            erro={f.erro}
            enviando={f.enviando}
            rateLimitSeconds={f.rateLimitSeconds}
          />
        ) : visao === 'sign-up' ? (
          <SignUpForm
            onSubmit={f.handleSignUp}
            onGoogle={f.avisarGoogle}
            onEntrar={() => f.trocarVisao('sign-in')}
            erro={f.erro}
            enviando={f.enviando}
            rateLimitSeconds={f.rateLimitSeconds}
          />
        ) : visao === 'recovery' ? (
          <RecoveryForm
            onSubmit={f.handleRecover}
            onVoltar={() => f.trocarVisao('sign-in')}
            erro={f.erro}
            enviando={f.enviando}
            rateLimitSeconds={f.rateLimitSeconds}
          />
        ) : visao === 'codigo' ? (
          <CodeForm
            onSubmit={f.handleCodigo}
            onCancelar={f.cancelarLoopVerificacao}
            codigoError={f.erro}
            codigoNotice={f.aviso}
            codigoEmail={f.loop?.email ?? f.emailDaRota}
            codigoComSenha={f.loop?.proposito === 'recuperacao'}
            codigoDemonstracao={f.loop?.codigoDemonstracao ?? null}
            onReenviar={f.handleReenviar}
            reenviando={f.reenviando}
            esperaDeReenvio={f.esperaDeReenvio}
            isSubmitting={f.enviando}
            rateLimitSeconds={f.rateLimitSeconds}
          />
        ) : (
          <AguardandoAprovacao aviso={f.aviso} onVoltar={() => f.trocarVisao('sign-in')} />
        )}
      </div>
    </MolduraDeAcesso>
  )
}
