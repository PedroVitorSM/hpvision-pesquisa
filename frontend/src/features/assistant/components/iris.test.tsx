import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { BalaoDeMensagem, ConteudoMensagem } from '@/features/assistant/components/IrisMensagem'
import { IrisMenu } from '@/features/assistant/components/IrisMenu'
import { lerRespostaDaIris } from '@/services'
import { renderRoutes } from '@/test/render'

import type { ChatMessage, ConversationSummary, EventoDaIris } from '@/features/assistant/types'

const agora = new Date().toISOString()
const CONVERSAS: ConversationSummary[] = [
  { id: 'a', title: 'Cobertura em Campinas', updatedAt: agora },
  { id: 'b', title: 'Risco no Norte', updatedAt: '2020-01-01T00:00:00Z' },
]

function renderizarMenu() {
  const onNovaConversa = vi.fn()
  const onFechar = vi.fn()
  renderRoutes(
    [
      {
        path: '/iris',
        element: (
          <IrisMenu
            conversas={CONVERSAS}
            carregando={false}
            conversationId={undefined}
            podeComecarNova
            onNovaConversa={onNovaConversa}
            onFechar={onFechar}
          />
        ),
      },
    ],
    '/iris',
  )
  return { onNovaConversa, onFechar }
}

describe('IrisMenu', () => {
  it('tem uma só "Nova conversa", o botão de fechar e Conversas, Histórico e Pesquisas', () => {
    const { onNovaConversa, onFechar } = renderizarMenu()

    expect(screen.getAllByRole('button', { name: /nova conversa/i })).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Conversas' })).toHaveAttribute('href', '/iris')
    expect(screen.getByRole('link', { name: 'Histórico' })).toHaveAttribute(
      'href',
      '/iris/historico',
    )
    expect(screen.getByRole('link', { name: 'Pesquisas' })).toHaveAttribute(
      'href',
      '/iris/pesquisas',
    )

    fireEvent.click(screen.getByRole('button', { name: /nova conversa/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Fechar o menu' }))
    expect(onNovaConversa).toHaveBeenCalledOnce()
    expect(onFechar).toHaveBeenCalledOnce()
  })

  it('agrupa as conversas por dia e filtra pela busca', () => {
    renderizarMenu()

    expect(screen.getByText('Hoje')).toBeInTheDocument()
    expect(screen.getByText('Anteriores')).toBeInTheDocument()

    fireEvent.change(screen.getByRole('searchbox', { name: /buscar conversa/i }), {
      target: { value: 'campinas' },
    })
    expect(screen.getByText('Cobertura em Campinas')).toBeInTheDocument()
    expect(screen.queryByText('Risco no Norte')).not.toBeInTheDocument()
  })
})

describe('ConteudoMensagem', () => {
  it('desenha título e tabela do Markdown do motor sem os sinais', () => {
    const resposta = [
      '### Municípios citados',
      '| Município | Cobertura |',
      '|---|---|',
      '| **Campinas** (SP) | 84,5% |',
      '',
      '- **Cobertura observada:** 76,2%',
    ].join('\n')

    render(<ConteudoMensagem content={resposta} />)

    expect(screen.getByRole('heading', { name: 'Municípios citados' })).toBeInTheDocument()
    const tabela = screen.getByRole('table')
    expect(within(tabela).getByRole('columnheader', { name: 'Município' })).toBeInTheDocument()
    expect(within(tabela).getByText('Campinas').tagName).toBe('STRONG')
    expect(within(tabela).getAllByRole('row')).toHaveLength(2)
    expect(screen.getByRole('listitem')).toHaveTextContent('Cobertura observada: 76,2%')
    expect(screen.queryByText(/###|\|---/)).not.toBeInTheDocument()
  })

  it('não interpreta HTML vindo da resposta', () => {
    const { container } = render(
      <ConteudoMensagem content={'<img src=x onerror="alert(1)"> texto'} />,
    )
    expect(container.querySelector('img')).toBeNull()
  })
})

/** Uma resposta HTTP em fluxo, cortada nos pontos dados. */
function respostaEmPedacos(pedacos: string[], tipo: string) {
  const bytes = new TextEncoder()
  const corpo = new ReadableStream<Uint8Array>({
    start(controle) {
      pedacos.forEach((p) => controle.enqueue(bytes.encode(p)))
      controle.close()
    },
  })
  return new Response(corpo, { headers: { 'Content-Type': tipo } })
}

async function todos(eventos: AsyncGenerator<EventoDaIris>) {
  const lista: EventoDaIris[] = []
  for await (const e of eventos) lista.push(e)
  return lista
}

describe('lerRespostaDaIris', () => {
  it('lê NDJSON com linhas partidas entre pedaços', async () => {
    const linhas = [
      { tipo: 'motor', motor: 'ia', modelo: 'nvidia/mistralai/mistral-large-4-1t-a52b' },
      { tipo: 'etapa', rotulo: 'Lendo o panorama · Brasil, 2025' },
      { tipo: 'texto', texto: 'Cobertura de **76,2%**.' },
    ]
      .map((l) => JSON.stringify(l))
      .join('\n')
    const eventos = await todos(
      lerRespostaDaIris(
        respostaEmPedacos(
          [linhas.slice(0, 30), linhas.slice(30, 90), linhas.slice(90)],
          'application/x-ndjson',
        ),
      ),
    )
    expect(eventos.map((e) => e.tipo)).toEqual(['motor', 'etapa', 'texto'])
    expect(eventos[2]).toEqual({ tipo: 'texto', texto: 'Cobertura de **76,2%**.' })
  })

  it('servidor antigo (texto puro) vira eventos de texto', async () => {
    const eventos = await todos(
      lerRespostaDaIris(respostaEmPedacos(['Olá, ', 'mundo'], 'text/plain; charset=utf-8')),
    )
    expect(eventos).toEqual([
      { tipo: 'texto', texto: 'Olá, ' },
      { tipo: 'texto', texto: 'mundo' },
    ])
  })
})

describe('BalaoDeMensagem', () => {
  const resposta = (extra: Partial<ChatMessage>): ChatMessage => ({
    id: 'iris-1',
    role: 'assistant',
    content: '',
    createdAt: agora,
    ...extra,
  })

  it('mostra o que a Nira está consultando enquanto pensa', () => {
    render(
      <BalaoDeMensagem
        mensagem={resposta({
          streaming: true,
          etapas: ['Lendo o panorama · Brasil, 2025', 'Procurando “Campinas”'],
        })}
        onAvaliar={vi.fn()}
        onRegenerate={vi.fn()}
      />,
    )
    expect(screen.getByText('Lendo o panorama · Brasil, 2025')).toBeInTheDocument()
    expect(screen.getByText('Procurando “Campinas”')).toBeInTheDocument()
  })

  it('depois de responder, resume as consultas, não mostra o modelo e mostra o aviso', () => {
    render(
      <BalaoDeMensagem
        mensagem={resposta({
          content: 'Campinas: **84,5%**.',
          etapas: ['Procurando “Campinas”', 'Abrindo a ficha do município'],
          motor: { tipo: 'ia', modelo: 'nvidia/mistralai/mistral-large-4-1t-a52b' },
          aviso: 'NVIDIA está sobrecarregado agora.',
        })}
        onAvaliar={vi.fn()}
        onRegenerate={vi.fn()}
      />,
    )
    expect(screen.getByText('2 consultas à base')).toBeInTheDocument()
    expect(screen.queryByText(/gemini-3\.8-flash/)).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('sobrecarregado')
  })
})
