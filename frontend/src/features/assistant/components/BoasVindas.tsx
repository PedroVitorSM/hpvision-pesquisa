import { IrisLogo } from '@/components/ai/SparkIcon'
import { useAuthStore } from '@/stores/authStore'

function saudacao(): string {
  const h = new Date().getHours()
  return h < 5 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

/** A conversa vazia, como no Claude: só a marca e uma saudação em texto. Nada de atalhos ou cartões. */
export function BoasVindas() {
  const nome = useAuthStore((s) => s.user?.name)
    ?.trim()
    .split(/\s+/)[0]
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-4 text-center">
      <IrisLogo size="xl" className="size-20 sm:size-24" />
      <h2 className="text-iris-texto text-[1.75rem] leading-tight font-semibold tracking-tight sm:text-4xl">
        {saudacao()}
        {nome ? `, ${nome}` : ''}
      </h2>
      <p className="text-iris-texto-2 text-base sm:text-lg">Como posso ajudar?</p>
    </div>
  )
}
