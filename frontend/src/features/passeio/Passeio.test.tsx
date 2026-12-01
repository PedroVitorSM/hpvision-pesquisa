import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Outlet, useLocation, useNavigate } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { Passeio } from './Passeio'
import { iniciarPasseio, usePasseio } from './passeioStore'
import { useAuthStore } from '@/stores/authStore'
import { useUIStore } from '@/stores/uiStore'
import { renderRoutes } from '@/test/render'

let voltarNoHistorico: () => void = () => undefined
function BotaoVoltarDoNavegador() {
  const navigate = useNavigate()
  voltarNoHistorico = () => void navigate(-1)
  return null
}

function OndeEstou() {
  return <p data-testid="rota">{useLocation().pathname}</p>
}

function Casca() {
  return (
    <>
      <aside data-passeio="menu" data-tamanho="72x600" />
      <button data-passeio="busca" data-tamanho="300x40">
        busca
      </button>
      <OndeEstou />
      <BotaoVoltarDoNavegador />
      <Outlet />
      <Passeio />
    </>
  )
}

function montar() {
  return renderRoutes(
    [
      {
        element: <Casca />,
        children: [
          {
            path: '/dashboard',
            element: <div data-passeio="dashboard-indicadores" data-tamanho="800x200" />,
          },
          { path: '/mapa', element: <div data-passeio="mapa" data-tamanho="800x500" /> },
          { path: '/municipios', element: <div /> },
          { path: '/predicoes', element: <div /> },
          { path: '/relatorios', element: <div /> },
        ],
      },
    ],
    '/dashboard',
  )
}

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const [w = 0, h = 0] = (this.dataset.tamanho ?? '0x0').split('x').map(Number)
    return {
      x: 100,
      y: 100,
      left: 100,
      top: 100,
      width: w,
      height: h,
      right: 100 + w,
      bottom: 100 + h,
      toJSON: () => ({}),
    } as DOMRect
  })
  Element.prototype.scrollIntoView = vi.fn()
  useUIStore.setState({ passeioVisto: null })
  usePasseio.setState({ ativo: false, indice: 0, paradas: [] })
  useAuthStore.getState().signIn({
    user: {
      id: 'adm',
      name: 'Pedro',
      email: 'p@example.test',
      role: 'administrador',
      status: 'ativo',
      institution: null,
      lastAccessAt: null,
    },
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  act(() => useAuthStore.getState().signOut())
})

it('abre nas boas-vindas da Nira com o foco no Próximo', async () => {
  montar()
  act(() => iniciarPasseio())
  const dialogo = await screen.findByRole('dialog', { name: 'Oi, eu sou a Nira' })
  expect(dialogo).toHaveAttribute('aria-modal', 'true')
  await waitFor(() => expect(screen.getByRole('button', { name: 'Próximo' })).toHaveFocus())
})

it('setas avançam e voltam; Esc sai e grava que já viu', async () => {
  const pessoa = userEvent.setup()
  montar()
  act(() => iniciarPasseio())
  await screen.findByRole('dialog', { name: 'Oi, eu sou a Nira' })
  await pessoa.keyboard('{ArrowRight}')
  expect(await screen.findByRole('dialog', { name: 'O menu' })).toBeInTheDocument()
  await pessoa.keyboard('{ArrowLeft}')
  expect(await screen.findByRole('dialog', { name: 'Oi, eu sou a Nira' })).toBeInTheDocument()
  await pessoa.keyboard('{Escape}')
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(useUIStore.getState().passeioVisto).toBe('v1')
})

it('segurar a seta não dispara várias paradas (tecla repetida é ignorada)', async () => {
  montar()
  act(() => iniciarPasseio())
  await screen.findByRole('dialog', { name: 'Oi, eu sou a Nira' })
  fireEvent.keyDown(window, { key: 'ArrowRight' })
  await screen.findByRole('dialog', { name: 'O menu' })
  fireEvent.keyDown(window, { key: 'ArrowRight', repeat: true })
  fireEvent.keyDown(window, { key: 'ArrowRight', repeat: true })
  expect(usePasseio.getState().indice).toBe(1)
})

it('segurar Enter no Próximo não repete o clique (o navegador clicaria a cada repetição)', async () => {
  montar()
  act(() => iniciarPasseio())
  await screen.findByRole('dialog', { name: 'Oi, eu sou a Nira' })
  const proximo = screen.getByRole('button', { name: 'Próximo' })
  // fireEvent devolve false quando alguém chamou preventDefault
  expect(fireEvent.keyDown(proximo, { key: 'Enter', repeat: true })).toBe(false)
})

it('segurar Tab ou atalhos (Ctrl+) segue normal: só o Enter repetido é cancelado', async () => {
  montar()
  act(() => iniciarPasseio())
  await screen.findByRole('dialog', { name: 'Oi, eu sou a Nira' })
  const proximo = screen.getByRole('button', { name: 'Próximo' })
  expect(fireEvent.keyDown(proximo, { key: 'Tab', repeat: true })).toBe(true)
  expect(fireEvent.keyDown(proximo, { key: '+', ctrlKey: true, repeat: true })).toBe(true)
})

it('Alt+← é do navegador (voltar página): não volta a parada', async () => {
  montar()
  act(() => iniciarPasseio())
  await screen.findByRole('dialog', { name: 'Oi, eu sou a Nira' })
  fireEvent.keyDown(window, { key: 'ArrowRight' })
  await screen.findByRole('dialog', { name: 'O menu' })
  fireEvent.keyDown(window, { key: 'ArrowLeft', altKey: true })
  expect(usePasseio.getState().indice).toBe(1)
})

it('a parada do mapa leva a pessoa para /mapa e ilumina o mapa', async () => {
  montar()
  act(() => iniciarPasseio())
  const indiceDoMapa = usePasseio.getState().paradas.findIndex((p) => p.id === 'mapa')
  act(() => usePasseio.setState({ indice: indiceDoMapa }))
  expect(await screen.findByRole('dialog', { name: 'O mapa' })).toBeInTheDocument()
  expect(screen.getByTestId('rota')).toHaveTextContent('/mapa')
  expect(document.querySelector('[data-recorte]')).toHaveAttribute('data-recorte', 'alvo')
})

it('sem o alvo na tela, o balão aparece mesmo assim, centralizado e sem recorte', async () => {
  montar()
  act(() => iniciarPasseio())
  const indiceDosFiltros = usePasseio.getState().paradas.findIndex((p) => p.id === 'filtros')
  act(() => usePasseio.setState({ indice: indiceDosFiltros }))
  expect(
    await screen.findByRole('dialog', { name: 'Os filtros' }, { timeout: 3000 }),
  ).toBeInTheDocument()
  expect(document.querySelector('[data-recorte]')).toHaveAttribute('data-recorte', 'nenhum')
})

it('Pular passeio fecha e grava que já viu', async () => {
  const pessoa = userEvent.setup()
  montar()
  act(() => iniciarPasseio())
  await screen.findByRole('dialog', { name: 'Oi, eu sou a Nira' })
  await pessoa.click(screen.getByRole('button', { name: 'Pular passeio' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(useUIStore.getState().passeioVisto).toBe('v1')
})

it('voltar do navegador numa parada com tela própria não prende a pessoa: o balão aparece', async () => {
  montar()
  act(() => iniciarPasseio())
  const indiceDoMapa = usePasseio.getState().paradas.findIndex((p) => p.id === 'mapa')
  act(() => usePasseio.setState({ indice: indiceDoMapa }))
  await screen.findByRole('dialog', { name: 'O mapa' })
  act(() => voltarNoHistorico())
  await act(async () => {
    await new Promise((r) => setTimeout(r, 50))
  })
  // a pessoa saiu da tela do mapa por fora; em até ~1,5 s o balão volta (centralizado)
  expect(
    await screen.findByRole('dialog', { name: 'O mapa' }, { timeout: 3000 }),
  ).toBeInTheDocument()
})

it('a fala de cada parada vai para UMA região viva estável, dentro do diálogo (o VoiceOver ignora o que fica fora de um aria-modal)', async () => {
  const pessoa = userEvent.setup()
  montar()
  act(() => iniciarPasseio())
  const dialogo = await screen.findByRole('dialog', { name: 'Oi, eu sou a Nira' })
  const vivas = document.querySelectorAll('[aria-live="polite"]')
  expect(vivas).toHaveLength(1)
  const viva = vivas.item(0)
  expect(dialogo.contains(viva)).toBe(true)
  await pessoa.keyboard('{ArrowRight}')
  await screen.findByRole('dialog', { name: 'O menu' })
  expect(document.querySelector('[aria-live="polite"]')).toBe(viva)
  expect(viva).toHaveTextContent(/2 de \d+.*O menu/)
})

it('trocar de parada não esconde o balão nem tira o foco do Próximo, mesmo procurando o alvo', async () => {
  montar()
  act(() => iniciarPasseio())
  await screen.findByRole('dialog', { name: 'Oi, eu sou a Nira' })
  fireEvent.keyDown(window, { key: 'ArrowRight' })
  await screen.findByRole('dialog', { name: 'O menu' })
  const proximo = screen.getByRole('button', { name: 'Próximo' })
  await waitFor(() => expect(proximo).toHaveFocus())
  // os filtros não existem nesta casca: o passeio procura por até 1,5 s
  fireEvent.keyDown(window, { key: 'ArrowRight' })
  expect(screen.getByRole('dialog', { name: 'Os filtros' })).toBeInTheDocument()
  expect(proximo).toHaveFocus()
})

it('durante o passeio o resto da página fica inert; ao sair, volta ao normal', async () => {
  const pessoa = userEvent.setup()
  montar()
  act(() => iniciarPasseio())
  await screen.findByRole('dialog', { name: 'Oi, eu sou a Nira' })
  const camada = document.querySelector('[data-passeio-camada]')
  const resto = [...document.body.children].filter((el) => el !== camada)
  expect(resto.length).toBeGreaterThan(0)
  for (const el of resto) expect(el).toHaveAttribute('inert')
  await pessoa.keyboard('{Escape}')
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  for (const el of resto) expect(el).not.toHaveAttribute('inert')
})
