import { useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Camera, ImagePlus, LoaderCircle, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { resolveAssistantMediaUrl } from '@/features/assistant/api/assistantBackend'
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  iniciais,
} from '@/features/settings/componentes/primitivos'
import { meService } from '@/services'
import { useAuthStore } from '@/stores/authStore'

const LADO_DA_FOTO = 256
const TIPOS_DA_FOTO = 'image/png,image/jpeg,image/webp'
const TIPOS_DA_CAPA = 'image/png,image/jpeg,image/webp,image/svg+xml'

/** Recorta o centro da imagem em quadrado de 256 px, no navegador, e devolve JPEG. */
async function fotoQuadrada(arquivo: File): Promise<string> {
  const img = await createImageBitmap(arquivo)
  const lado = Math.min(img.width, img.height)
  const tela = Object.assign(document.createElement('canvas'), {
    width: LADO_DA_FOTO,
    height: LADO_DA_FOTO,
  })
  const ctx = tela.getContext('2d')
  if (!ctx) throw new Error('canvas indisponível')
  ctx.drawImage(
    img,
    (img.width - lado) / 2,
    (img.height - lado) / 2,
    lado,
    lado,
    0,
    0,
    LADO_DA_FOTO,
    LADO_DA_FOTO,
  )
  img.close()
  return tela.toDataURL('image/jpeg', 0.82)
}

const lerComoDataUrl = (arquivo: File) =>
  new Promise<string>((ok, falha) => {
    const r = new FileReader()
    r.onload = () => ok(String(r.result))
    r.onerror = () => falha(r.error)
    r.readAsDataURL(arquivo)
  })

/**
 * A prévia do cartão com a capa e a foto, e botões visíveis (não só ao passar
 * o mouse) para trocar ou remover cada uma: no toque não existe hover.
 */
export function MidiaDoPerfil({ nome }: { nome: string }) {
  const user = useAuthStore((s) => s.user)
  const refreshUser = useAuthStore((s) => s.refreshUser)
  const campoFoto = useRef<HTMLInputElement>(null)
  const campoCapa = useRef<HTMLInputElement>(null)
  const [lendo, setLendo] = useState(false)

  const foto = useMutation({
    mutationFn: (avatar: string | null) => meService.salvarAvatar(avatar),
    onSuccess: (u, enviado) => {
      refreshUser(u)
      toast.success(enviado ? 'Foto atualizada.' : 'Foto removida.')
    },
    onError: () => toast.error('Não foi possível salvar a foto. Tente outra imagem.'),
  })
  const capa = useMutation({
    mutationFn: (logo: string | null) => meService.salvarLogo(logo),
    onSuccess: (u, enviado) => {
      refreshUser(u)
      toast.success(enviado ? 'Capa atualizada.' : 'Capa removida.')
    },
    onError: () => toast.error('Não foi possível salvar a capa.'),
  })

  if (!user) return null
  const urlCapa = resolveAssistantMediaUrl(user.logo)
  const ocupadoFoto = lendo || foto.isPending

  return (
    <div className="border-border overflow-hidden rounded-2xl border">
      <div className="bg-accent-solid-to relative h-24">
        {urlCapa ? (
          <img src={urlCapa} alt="" className="size-full object-cover" />
        ) : (
          <span className="text-accent-solid-fg/85 absolute inset-0 flex items-center justify-center gap-2 text-sm font-medium">
            <ImagePlus className="size-4" aria-hidden="true" />
            Sem capa
          </span>
        )}
      </div>
      <div className="flex items-end gap-3 px-4">
        <Avatar className="border-surface bg-accent -mt-8 size-16 border-4">
          {user.avatar ? <AvatarImage src={user.avatar} alt="" /> : null}
          <AvatarFallback className="text-primary bg-transparent font-semibold">
            {iniciais(nome.trim() || user.name)}
          </AvatarFallback>
        </Avatar>
        <p className="text-foreground min-w-0 truncate pb-1 font-semibold">
          {nome.trim() || user.name}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 p-4">
        <Button
          variant="outline"
          size="toque"
          disabled={ocupadoFoto}
          onClick={() => campoFoto.current?.click()}
        >
          {ocupadoFoto ? (
            <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Camera className="size-3.5" aria-hidden="true" />
          )}
          {user.avatar ? 'Trocar foto' : 'Escolher foto'}
        </Button>
        <Button
          variant="outline"
          size="toque"
          disabled={capa.isPending}
          onClick={() => campoCapa.current?.click()}
        >
          <ImagePlus className="size-3.5" aria-hidden="true" />
          {user.logo ? 'Trocar capa' : 'Adicionar capa'}
        </Button>
        {user.avatar ? (
          <Button
            variant="ghost"
            size="toque"
            disabled={ocupadoFoto}
            onClick={() => foto.mutate(null)}
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
            Remover foto
          </Button>
        ) : null}
        {user.logo ? (
          <Button
            variant="ghost"
            size="toque"
            disabled={capa.isPending}
            onClick={() => capa.mutate(null)}
            className="col-start-2"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
            Remover capa
          </Button>
        ) : null}
      </div>

      <p className="border-border bg-surface-alt text-foreground-muted border-t px-4 py-2.5 text-xs leading-relaxed">
        Foto em PNG, JPEG ou WebP, recortada em quadrado no seu navegador. Capa aceita também SVG,
        até 2 MB.
      </p>

      <input
        ref={campoFoto}
        type="file"
        accept={TIPOS_DA_FOTO}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={async (e) => {
          const arquivo = e.target.files?.[0]
          e.target.value = ''
          if (!arquivo) return
          setLendo(true)
          try {
            foto.mutate(await fotoQuadrada(arquivo))
          } catch {
            toast.error('Não foi possível ler esta imagem.')
          } finally {
            setLendo(false)
          }
        }}
      />
      <input
        ref={campoCapa}
        type="file"
        accept={TIPOS_DA_CAPA}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={async (e) => {
          const arquivo = e.target.files?.[0]
          e.target.value = ''
          if (!arquivo) return
          try {
            capa.mutate(await lerComoDataUrl(arquivo))
          } catch {
            toast.error('Não foi possível ler este arquivo.')
          }
        }}
      />
    </div>
  )
}
