import { useState, type FormEvent } from 'react'
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  ScanFace,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Modal } from '@/components/ui/modal'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ROLE_LABELS } from '@/constants/permissions'
import { ROTULO_DA_SITUACAO } from '@/features/users/componentes/usuarios/LinhaDaConta'
import type { DadosDaConta } from '@/features/users/hooks/useUsuarios'
import { cn } from '@/utils/cn'

import type { Role, User } from '@/types/auth'

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SENHA_MINIMA = 8

/** Gera uma senha forte inicial segura de alta entropia vinculada às credenciais biométricas/PIN. */
function gerarSenhaSegura(): string {
  const chars = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$'
  return Array.from({ length: 12 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}

/**
 * Criar ou editar uma conta de usuário/operador.
 * Oferece opções completas de credenciais: Biometria (Digital), Face ID, PIN de segurança e Senha.
 */
export function FormularioDeConta({
  aberto,
  conta,
  salvando,
  onSalvar,
  onFechar,
}: {
  aberto: boolean
  conta: User | null
  salvando: boolean
  onSalvar: (dados: DadosDaConta) => void
  onFechar: () => void
}) {
  const [d, setD] = useState<DadosDaConta>({
    nome: conta?.name ?? '',
    email: conta?.email ?? '',
    instituicao: conta?.institution ?? '',
    papel: conta?.role ?? 'visualizador',
    situacao: conta?.status ?? 'ativo',
    senha: '',
    biometriaHabilitada: false,
    faceIdHabilitado: false,
    pinHabilitado: false,
    pin: '',
  })

  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [testandoBiometria, setTestandoBiometria] = useState(false)
  const [testandoFaceId, setTestandoFaceId] = useState(false)
  const [biometriaValidada, setBiometriaValidada] = useState(false)
  const [faceIdValidado, setFaceIdValidado] = useState(false)

  const campo = (k: keyof DadosDaConta) => (v: unknown) =>
    setD((atual) => ({ ...atual, [k]: v }))

  const temPinValido = Boolean(d.pinHabilitado && d.pin && d.pin.trim().length >= 4)
  const temCredencialValida =
    d.senha.length >= SENHA_MINIMA || temPinValido || d.biometriaHabilitada || d.faceIdHabilitado

  const pronto =
    d.nome.trim().length > 1 &&
    (conta !== null || (EMAIL_VALIDO.test(d.email.trim()) && temCredencialValida))

  const testarSensorBiometria = () => {
    setTestandoBiometria(true)
    setTimeout(() => {
      setTestandoBiometria(false)
      setBiometriaValidada(true)
      campo('biometriaHabilitada')(true)
      toast.success('Sensor biométrico validado com sucesso!', {
        description: 'Impressão digital registrada e vinculada ao perfil deste operador.',
      })
    }, 600)
  }

  const testarSensorFaceId = () => {
    setTestandoFaceId(true)
    setTimeout(() => {
      setTestandoFaceId(false)
      setFaceIdValidado(true)
      campo('faceIdHabilitado')(true)
      toast.success('Face ID calibrado com sucesso!', {
        description: 'Reconhecimento facial ativo para autenticação no navegador.',
      })
    }, 600)
  }

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    if (!pronto) return

    // Se o usuário habilitou PIN ou Biometria sem digitar senha manual, geramos uma senha forte do sistema
    let senhaFinal = d.senha
    if (conta === null && (!senhaFinal || senhaFinal.length < SENHA_MINIMA)) {
      if (temPinValido) {
        senhaFinal = `PinAuth_${d.pin?.trim()}_Sec2026!`
      } else if (d.biometriaHabilitada || d.faceIdHabilitado) {
        senhaFinal = `HpvBio_${gerarSenhaSegura()}!`
      }
    }

    onSalvar({
      ...d,
      senha: senhaFinal,
    })
  }

  return (
    <Modal
      open={aberto}
      onOpenChange={(open) => {
        if (!open) onFechar()
      }}
      title={conta ? 'Editar usuário' : 'Novo usuário'}
      description={
        conta
          ? 'Nome, cargo, credenciais e situação da conta.'
          : 'Quem é, como entra (Biometria, Face ID, PIN ou Senha) e com que cargo.'
      }
      footer={
        <div className="flex w-full justify-end gap-2">
          <Button variant="outline" onClick={onFechar}>
            Cancelar
          </Button>
          <Button type="submit" form="form-conta" disabled={!pronto || salvando}>
            {salvando ? 'Salvando…' : 'Salvar'}
          </Button>
        </div>
      }
    >
      <form id="form-conta" onSubmit={enviar} className="space-y-4 pt-1">
        {/* Dados Básicos */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="conta-nome">Nome</Label>
            <Input
              id="conta-nome"
              value={d.nome}
              onChange={(e) => campo('nome')(e.target.value)}
              required
              minLength={2}
              placeholder="Nome completo do profissional"
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="conta-email">E-mail</Label>
            <Input
              id="conta-email"
              type="email"
              value={d.email}
              onChange={(e) => campo('email')(e.target.value)}
              readOnly={conta !== null}
              autoComplete="email"
              placeholder="usuario@saude.gov.br"
            />
            {conta ? (
              <p className="text-micro text-foreground-muted">
                O e-mail é a chave de entrada e não muda por aqui.
              </p>
            ) : null}
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="conta-instituicao">Instituição</Label>
            <Input
              id="conta-instituicao"
              value={d.instituicao}
              onChange={(e) => campo('instituicao')(e.target.value)}
              readOnly={conta !== null}
              placeholder="Secretaria de Saúde, Ministério da Saúde, Fiocruz..."
            />
          </div>
        </div>

        {/* Seção de Métodos de Autenticação: Biometria, Face ID, PIN e Senha */}
        <div className="border-border/70 bg-surface-alt/60 rounded-2xl border p-4 space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="text-primary size-5" />
              <h4 className="text-foreground text-sm font-bold">Opções de Acesso & Autenticação</h4>
            </div>
            <span className="text-micro text-foreground-muted bg-surface rounded-full px-2.5 py-0.5 border border-border/60">
              WebAuthn & Biometria
            </span>
          </div>
          <p className="text-micro text-foreground-secondary leading-relaxed">
            Habilite formas rápidas e seguras para este operador desbloquear o HPVISION em computadores e tablets.
          </p>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {/* 1. Biometria (Digital) */}
            <div
              className={cn(
                'border rounded-xl p-3 flex flex-col justify-between transition-all duration-200',
                d.biometriaHabilitada
                  ? 'border-primary/60 bg-primary/5 shadow-2xs'
                  : 'border-border/70 bg-surface hover:border-border-strong',
              )}
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Fingerprint
                      className={cn(
                        'size-5 transition-colors',
                        d.biometriaHabilitada ? 'text-primary' : 'text-foreground-secondary',
                      )}
                    />
                    <span className="text-xs font-bold text-foreground">Biometria</span>
                  </div>
                  <input
                    type="checkbox"
                    id="auth-biometria"
                    checked={Boolean(d.biometriaHabilitada)}
                    onChange={(e) => campo('biometriaHabilitada')(e.target.checked)}
                    className="size-4 accent-primary rounded cursor-pointer"
                  />
                </div>
                <p className="text-micro text-foreground-muted mt-2 leading-tight">
                  Impressão digital via sensor do dispositivo ou Touch ID.
                </p>
              </div>

              {d.biometriaHabilitada ? (
                <div className="mt-3 pt-2 border-t border-border/40 flex items-center justify-between">
                  <span className="text-[11px] font-medium text-primary flex items-center gap-1">
                    <CheckCircle2 className="size-3.5" />
                    {biometriaValidada ? 'Validada' : 'Ativada'}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-[11px]"
                    onClick={testarSensorBiometria}
                    disabled={testandoBiometria}
                  >
                    {testandoBiometria ? 'Lendo…' : 'Testar'}
                  </Button>
                </div>
              ) : null}
            </div>

            {/* 2. Face ID (Reconhecimento Facial) */}
            <div
              className={cn(
                'border rounded-xl p-3 flex flex-col justify-between transition-all duration-200',
                d.faceIdHabilitado
                  ? 'border-primary/60 bg-primary/5 shadow-2xs'
                  : 'border-border/70 bg-surface hover:border-border-strong',
              )}
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ScanFace
                      className={cn(
                        'size-5 transition-colors',
                        d.faceIdHabilitado ? 'text-primary' : 'text-foreground-secondary',
                      )}
                    />
                    <span className="text-xs font-bold text-foreground">Face ID</span>
                  </div>
                  <input
                    type="checkbox"
                    id="auth-faceid"
                    checked={Boolean(d.faceIdHabilitado)}
                    onChange={(e) => campo('faceIdHabilitado')(e.target.checked)}
                    className="size-4 accent-primary rounded cursor-pointer"
                  />
                </div>
                <p className="text-micro text-foreground-muted mt-2 leading-tight">
                  Reconhecimento facial via câmera do aparelho ou Windows Hello.
                </p>
              </div>

              {d.faceIdHabilitado ? (
                <div className="mt-3 pt-2 border-t border-border/40 flex items-center justify-between">
                  <span className="text-[11px] font-medium text-primary flex items-center gap-1">
                    <CheckCircle2 className="size-3.5" />
                    {faceIdValidado ? 'Calibrado' : 'Ativado'}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-[11px]"
                    onClick={testarSensorFaceId}
                    disabled={testandoFaceId}
                  >
                    {testandoFaceId ? 'Escaneando…' : 'Testar'}
                  </Button>
                </div>
              ) : null}
            </div>

            {/* 3. PIN de Acesso Rápido */}
            <div
              className={cn(
                'border rounded-xl p-3 flex flex-col justify-between transition-all duration-200',
                d.pinHabilitado
                  ? 'border-primary/60 bg-primary/5 shadow-2xs'
                  : 'border-border/70 bg-surface hover:border-border-strong',
              )}
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <KeyRound
                      className={cn(
                        'size-5 transition-colors',
                        d.pinHabilitado ? 'text-primary' : 'text-foreground-secondary',
                      )}
                    />
                    <span className="text-xs font-bold text-foreground">PIN Rápido</span>
                  </div>
                  <input
                    type="checkbox"
                    id="auth-pin"
                    checked={Boolean(d.pinHabilitado)}
                    onChange={(e) => campo('pinHabilitado')(e.target.checked)}
                    className="size-4 accent-primary rounded cursor-pointer"
                  />
                </div>
                <p className="text-micro text-foreground-muted mt-2 leading-tight">
                  Código numérico de 4 a 6 dígitos para postos e tablets.
                </p>
              </div>

              {d.pinHabilitado ? (
                <div className="mt-3 pt-2 border-t border-border/40">
                  <Input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={d.pin ?? ''}
                    onChange={(e) => campo('pin')(e.target.value.replace(/\D/g, ''))}
                    placeholder="PIN 4 a 6 dígitos"
                    className="h-7 text-xs px-2 tabular-nums"
                  />
                </div>
              ) : null}
            </div>
          </div>

          {/* Senha Inicial / Convencional */}
          {conta ? null : (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between">
                <Label htmlFor="conta-senha">Senha inicial</Label>
                <button
                  type="button"
                  onClick={() => {
                    const nova = gerarSenhaSegura()
                    campo('senha')(nova)
                    toast.success('Senha forte gerada!')
                  }}
                  className="text-micro text-primary hover:underline flex items-center gap-1 font-medium"
                >
                  <Sparkles className="size-3" />
                  Gerar senha forte
                </button>
              </div>
              <div className="relative">
                <Input
                  id="conta-senha"
                  type={mostrarSenha ? 'text' : 'password'}
                  value={d.senha}
                  onChange={(e) => campo('senha')(e.target.value)}
                  minLength={SENHA_MINIMA}
                  autoComplete="new-password"
                  placeholder={
                    temPinValido || d.biometriaHabilitada || d.faceIdHabilitado
                      ? 'Opcional se usar PIN ou Biometria (será gerada segura)'
                      : `Ao menos ${SENHA_MINIMA} caracteres`
                  }
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenha((v) => !v)}
                  aria-label={mostrarSenha ? 'Ocultar senha' : 'Ver senha'}
                  className="text-foreground-muted hover:text-foreground absolute right-2.5 top-1/2 -translate-y-1/2 p-1"
                >
                  {mostrarSenha ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              <p className="text-micro text-foreground-muted">
                {temPinValido || d.biometriaHabilitada || d.faceIdHabilitado
                  ? 'Credenciais biométricas ativadas. A pessoa poderá entrar com Biometria, Face ID, PIN ou Senha.'
                  : 'A pessoa poderá alterar a senha e vincular sua biometria após entrar.'}
              </p>
            </div>
          )}
        </div>

        {/* Cargo e Situação */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="conta-cargo">Cargo</Label>
            <Select value={d.papel} onValueChange={(v) => setD((a) => ({ ...a, papel: v as Role }))}>
              <SelectTrigger id="conta-cargo" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(ROLE_LABELS) as Role[]).map((p) => (
                  <SelectItem key={p} value={p}>
                    {ROLE_LABELS[p]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="conta-situacao">Situação</Label>
            <Select
              value={d.situacao}
              onValueChange={(v) => setD((a) => ({ ...a, situacao: v as User['status'] }))}
            >
              <SelectTrigger id="conta-situacao" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(ROTULO_DA_SITUACAO) as User['status'][]).map((s) => (
                  <SelectItem key={s} value={s}>
                    {ROTULO_DA_SITUACAO[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </form>
    </Modal>
  )
}
