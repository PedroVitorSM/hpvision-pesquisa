import { toast } from 'sonner'

import { useAuthStore } from '@/stores/authStore'
import { useRelatorios, type RelatorioGerado } from '@/stores/relatoriosStore'

/** Guarda o relatório e avisa, com o atalho para abri-lo na página Relatórios. */
export function gerarRelatorio(
  navegar: (para: string) => void,
  r: Omit<RelatorioGerado, 'id' | 'criadoEm' | 'ownerId'>,
) {
  const ownerId = useAuthStore.getState().user?.id ?? null
  const id = useRelatorios.getState().adicionar({ ...r, ownerId })
  toast.success('Relatório gerado', {
    description: `${r.titulo} está em Relatórios, pronto para baixar ou imprimir.`,
    action: { label: 'Abrir', onClick: () => navegar(`/relatorios?relatorio=${id}`) },
    duration: 8000,
  })
  return id
}
