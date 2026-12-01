import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface UIState {
  /**
   * Lateral do desktop recolhida (item 3). Preferência persistida.
   *
   * Só o desktop tem lateral; tablet e celular usam outras superfícies (ver
   * `AppLayout`). Guardar a preferência por dispositivo é o que faz sentido sem
   * backend, e resolve o caso real de quem sempre trabalha com ela recolhida.
   */
  sidebarCollapsed: boolean
  notificationsOpen: boolean
  /** Folha de filtros globais, aberta pelo cabeçalho ou pelo botão da página. */
  filtrosAbertos: boolean
  commandPaletteOpen: boolean
  /** Densidade da interface (item 64). */
  density: 'confortavel' | 'compacta'
  /**
   * Para onde ir depois de entrar.
   *
   * Persistido no navegador, e não no servidor: sem backend, guardar por
   * usuário não é possível, mas guardar por dispositivo é — e resolve o caso
   * real de quem sempre abre a mesma tela.
   */
  startPage: string
  /**
   * Quais alertas a pessoa quer receber, por título.
   *
   * Os switches de Configurações e do Perfil eram `defaultChecked` — não
   * controlados, não persistidos, sem destino: mexer neles não mudava nada em
   * lugar nenhum. Agora são estado, e estado que sobe para o servidor.
   */
  alertas: Record<string, boolean>
  /** Avisos de alerta que saltam na tela. Desligado, os alertas só aparecem na central (inbox) e no sino. */
  avisosDeAlertaNaTela: boolean
  /** Versão do passeio da Nira que a pessoa já viu ou recusou (decisão 021); `null` = nunca. */
  passeioVisto: string | null
  /**
   * As preferências do servidor já chegaram (ou falharam). Não persiste: o convite do passeio
   * espera por isto para não aparecer a quem já viu, antes de o servidor responder.
   */
  preferenciasProntas: boolean
  /**
   * "Já viu" marcado antes de o servidor responder (`?passeio=1` com ele acordando). Não
   * persiste e some ao sair da conta: só serve para a marca não se perder quando a resposta
   * chega sem ela.
   */
  passeioVistoAntesDoServidor: string | null

  toggleSidebar: () => void
  setNotificationsOpen: (value: boolean) => void
  setFiltrosAbertos: (value: boolean) => void
  setCommandPaletteOpen: (value: boolean) => void
  setStartPage: (value: string) => void
  setDensity: (value: 'confortavel' | 'compacta') => void
  setAlerta: (titulo: string, ligado: boolean) => void
  setAvisosDeAlertaNaTela: (value: boolean) => void
  marcarPasseioVisto: (versao: string) => void
  setPreferenciasProntas: (value: boolean) => void
  /** Aplica o que veio do servidor sem disparar uma nova gravação. */
  aplicarDoServidor: (
    dados: Partial<
      Pick<UIState, 'density' | 'startPage' | 'sidebarCollapsed' | 'alertas' | 'passeioVisto'>
    >,
  ) => void
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      notificationsOpen: false,
      filtrosAbertos: false,
      commandPaletteOpen: false,
      density: 'confortavel',
      startPage: '/dashboard',
      alertas: {},
      avisosDeAlertaNaTela: true,
      passeioVisto: null,
      preferenciasProntas: false,
      passeioVistoAntesDoServidor: null,

      toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setNotificationsOpen: (value) => set({ notificationsOpen: value }),
      setFiltrosAbertos: (value) => set({ filtrosAbertos: value }),
      setCommandPaletteOpen: (value) => set({ commandPaletteOpen: value }),
      setDensity: (value) => set({ density: value }),
      setStartPage: (value) => set({ startPage: value }),
      setAlerta: (titulo, ligado) =>
        set((state) => ({ alertas: { ...state.alertas, [titulo]: ligado } })),
      setAvisosDeAlertaNaTela: (value) => set({ avisosDeAlertaNaTela: value }),
      marcarPasseioVisto: (versao) =>
        set((state) => ({
          passeioVisto: versao,
          ...(state.preferenciasProntas ? {} : { passeioVistoAntesDoServidor: versao }),
        })),
      setPreferenciasProntas: (value) =>
        set({ preferenciasProntas: value, passeioVistoAntesDoServidor: null }),
      aplicarDoServidor: (dados) => set(dados),
    }),
    {
      name: 'hpvision.ui',
      version: 1,
      migrate: (persisted) => persisted as UIState,
      // Só a preferência persiste; estados de abertura são efêmeros.
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        density: state.density,
        startPage: state.startPage,
        alertas: state.alertas,
        avisosDeAlertaNaTela: state.avisosDeAlertaNaTela,
        passeioVisto: state.passeioVisto,
      }),
    },
  ),
)
