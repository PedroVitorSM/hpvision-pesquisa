import type { ChangeEvent } from 'react'

import { assistantService } from '@/services'
import { useAssistantStore } from '@/stores/assistantStore'

import type { Anexo, TipoAnexo } from '@/features/assistant/types'

export function classificarTipoAnexo(nome: string, mime: string): TipoAnexo {
  const ext = nome.split('.').pop()?.toLowerCase() ?? ''
  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext))
    return 'imagem'
  if (mime.startsWith('audio/') || ['mp3', 'wav', 'ogg', 'm4a', 'webm'].includes(ext))
    return 'audio'
  if (['csv', 'tsv', 'xlsx', 'xls', 'ods'].includes(ext)) return 'planilha'
  return 'documento'
}

export function formatarTamanho(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** Escolher arquivos: cada um entra na lista "lendo…" e o servidor devolve o texto. */
export function useAnexosDaIris() {
  const adicionarAnexos = useAssistantStore((s) => s.adicionarAnexos)
  const atualizarAnexo = useAssistantStore((s) => s.atualizarAnexo)

  return (e: ChangeEvent<HTMLInputElement>) => {
    const lista = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (lista.length === 0) return

    const novos: Anexo[] = lista.map((arq) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      nome: arq.name,
      tamanho: arq.size,
      tipo: classificarTipoAnexo(arq.name, arq.type),
      lendo: true,
    }))
    adicionarAnexos(novos)

    lista.forEach((arq, i) => {
      const item = novos[i]!
      void assistantService
        .extrairAnexo(arq)
        .then((res) =>
          atualizarAnexo(item.id, {
            lendo: false,
            texto: res.texto,
            caracteres: res.caracteres,
            cortado: res.cortado,
          }),
        )
        .catch((err: unknown) =>
          atualizarAnexo(item.id, {
            lendo: false,
            erro: err instanceof Error ? err.message : 'Falha ao ler anexo.',
          }),
        )
    })
  }
}
