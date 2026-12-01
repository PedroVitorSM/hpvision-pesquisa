import { Hammer } from 'lucide-react'

import { useRouteMeta } from '@/app/routeMeta'
import { EmptyState } from '@/components/layout/EmptyState'
import { PageHeader } from '@/components/layout/PageHeader'

/**
 * Tela provisória das rotas ainda não reconstruídas — decisão 012, Fase 1.
 *
 * Ela existe para que a plataforma inteira abra com login, menu e navegação
 * funcionando enquanto as telas são reconstruídas uma a uma, e não para
 * fingir que a tela existe. Por isso diz o que está acontecendo em vez de
 * mostrar moldura vazia: quem chega aqui sabe que encontrou uma etapa do
 * trabalho, e não um erro.
 *
 * O título e a-description saem do `handle` da rota — a mesma declaração que o
 * cabeçalho e a trilha leem. Uma tela real vai substituir este arquivo pelo
 * nome, e nada mais precisa mudar: a rota, a permissão e o título já estão no
 * lugar certo.
 *
 * Só para as telas DENTRO do shell. A landing é pública e não tem cabeçalho
 * nem menu para esta tela usar — ver `LandingPage`.
 */
export function EmReconstrucao() {
  const { meta } = useRouteMeta()

  return (
    <div className="space-y-6">
      <PageHeader title={meta?.title ?? 'HPVISION'} description={meta?.description} />

      <EmptyState
        icon={Hammer}
        title="Tela em reconstrução"
        description="Esta tela está sendo reconstruída a partir do site atual, texto por texto. O gabarito é o próprio site publicado; nada aqui é um erro de carregamento."
      />
    </div>
  )
}
