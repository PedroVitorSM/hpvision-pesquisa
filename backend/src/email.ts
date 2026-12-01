import { APP_URL, EMAIL_REMETENTE, RESEND_API_KEY } from './config.js'
import { IMAGENS_DO_EMAIL } from './emailImagens.js'

/**
 * Envio de e-mail pela Resend.
 *
 * Sem SDK: a Resend é um POST com um Bearer, e uma dependência a mais para
 * montar esse objeto seria dependência a mais para manter.
 */

export class EmailError extends Error {}

interface Mensagem {
  para: string
  assunto: string
  html: string
  texto: string
  /**
   * Mesma chave = mesmo e-mail: se a rede cair depois do envio e o pedido for
   * repetido, a Resend não manda de novo (ela guarda a chave por 24 h).
   */
  idempotencia?: string
}

export function emailConfigurado(): boolean {
  return RESEND_API_KEY.length > 0
}

/**
 * O remetente é o de teste da Resend (`onboarding@resend.dev`)?
 *
 * Ele só entrega para o e-mail do dono da conta Resend: para qualquer outra
 * pessoa a API recusa. Serve para testar, não para abrir o sistema.
 */
export function remetenteDeTeste(): boolean {
  return /@resend\.dev>?\s*$/i.test(EMAIL_REMETENTE)
}

/** O que a recusa da Resend quer dizer — vai para o log de quem opera. */
function explicarRecusa(status: number, detalhe: string): string {
  if (status === 401 || status === 403) {
    if (/domain/i.test(detalhe))
      return `o domínio de ${EMAIL_REMETENTE} não está verificado na Resend (DNS: SPF e DKIM)`
    if (/testing emails|own email/i.test(detalhe))
      return 'o remetente de teste da Resend só entrega para o dono da conta; verifique um domínio'
    return 'a RESEND_API_KEY foi recusada (chave errada, revogada ou sem permissão de envio)'
  }
  if (status === 422) return `pedido recusado — confira o EMAIL_REMETENTE (${EMAIL_REMETENTE}) e o destinatário`
  if (status === 429) return 'limite de envio da Resend atingido'
  return `a Resend respondeu ${status}`
}

/**
 * As imagens que o HTML pede por `cid:` vão junto como anexos embutidos: o
 * cliente de e-mail as mostra sem buscar nada fora (ver `emailImagens.ts`).
 */
export function imagensEmbutidas(html: string) {
  return Object.entries(IMAGENS_DO_EMAIL)
    .filter(([id]) => html.includes(`cid:${id}"`))
    .map(([id, content]) => ({ content, filename: `${id}.png`, content_id: id, content_type: 'image/png' }))
}

export async function enviarEmail({ para, assunto, html, texto, idempotencia }: Mensagem): Promise<void> {
  if (!emailConfigurado()) {
    throw new EmailError('RESEND_API_KEY não configurada.')
  }

  const anexos = imagensEmbutidas(html)
  let resposta: Response
  try {
    resposta = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        ...(idempotencia ? { 'Idempotency-Key': idempotencia } : {}),
      },
      body: JSON.stringify({
        from: EMAIL_REMETENTE,
        to: [para],
        subject: assunto,
        html,
        text: texto,
        ...(anexos.length > 0 ? { attachments: anexos } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    })
  } catch (causa) {
    throw new EmailError(`a Resend não respondeu (${causa instanceof Error ? causa.message : 'rede'})`)
  }

  if (!resposta.ok) {
    const detalhe = await resposta.text().catch(() => '')
    throw new EmailError(`${explicarRecusa(resposta.status, detalhe)} · ${detalhe.slice(0, 200)}`)
  }
}

const FONTE = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
const MONO = "'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace"

/**
 * A moldura de todo e-mail do HPVISION: a logo e o nome no topo, o cartão e o
 * rodapé.
 *
 * Tabelas e estilo em linha porque cliente de e-mail é um navegador de 2004:
 * Outlook ignora flexbox e Gmail ignora `@media`. O tema escuro vem do bloco
 * `prefers-color-scheme` — vale no Apple Mail, no Outlook e nos que seguem o
 * sistema; o Gmail inverte as cores por conta própria. As cores são as do
 * `tokens.css` e da Nira, copiadas porque não há como importar CSS aqui.
 *
 * A logo tem duas versões (pontos escuros para fundo claro, claros para fundo
 * escuro) e o nome vai em texto: cliente que bloqueia imagem ainda mostra
 * HPVISION.
 */
function moldura({ titulo, previa, conteudo }: { titulo: string; previa: string; conteudo: string }): string {
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${titulo}</title>
<style>
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  @media (prefers-color-scheme: dark) {
    .fundo { background:#0b1220 !important; }
    .cartao { background:#131d2b !important; border-color:#26354a !important; }
    .caixa { background:#1a2638 !important; border-color:#26354a !important; }
    .botao { border-color:#3a5070 !important; }
    .titulo, .codigo, .marca { color:#eef3fa !important; }
    .texto { color:#c0ccdc !important; }
    .fraco { color:#8e9db3 !important; }
    .linha { border-color:#26354a !important; }
    .so-claro { display:none !important; }
    .so-escuro { display:block !important; }
  }
</style>
</head>
<body class="fundo" style="margin:0;padding:0;background:#eaeff6;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${previa}</div>
  <table role="presentation" class="fundo" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#eaeff6;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
        <tr><td style="padding:0 4px 18px;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
            <td style="vertical-align:middle;padding-right:10px;">
              <img class="so-claro" src="cid:logo-claro" width="32" height="32" alt="" style="display:block;border:0;outline:none;">
              <!--[if !mso]><!--><img class="so-escuro" src="cid:logo-escuro" width="32" height="32" alt="" style="display:none;border:0;outline:none;"><!--<![endif]-->
            </td>
            <td class="marca" style="vertical-align:middle;font:700 18px/1 ${FONTE};letter-spacing:.04em;color:#131d2b;">HPVISION</td>
          </tr></table>
        </td></tr>

        <tr><td class="cartao" style="background:#ffffff;border:1px solid #e0e7f0;border-radius:20px;padding:36px 32px;">
${conteudo}
        </td></tr>

        <tr><td style="padding:20px 4px 0;">
          <p class="fraco" style="margin:0;font:400 12px/1.6 ${FONTE};color:#7a879a;">
            HPVISION — inteligência epidemiológica aplicada à cobertura vacinal contra o HPV.<br>
            Esta é uma mensagem automática; não é preciso respondê-la.
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

const P = (classe: string, cor: string, extra = '') =>
  `class="${classe}" style="margin:0;font:400 15px/1.65 ${FONTE};color:${cor};${extra}"`

/** E-mail de teste do painel Sistema: confirma chave, remetente e entrega. */
export function corpoDoTeste(destinatario: { nome: string; email: string }) {
  const nome = escapar(primeiroNome(destinatario.nome))
  const ola = nome ? `Olá, ${nome}.` : 'Olá.'
  const texto = [
    ola,
    '',
    'Este é um e-mail de teste do HPVISION, pedido no painel Sistema.',
    `Se ele chegou, os códigos de acesso também chegam. Remetente: ${EMAIL_REMETENTE}.`,
  ].join('\n')
  const html = moldura({
    titulo: 'Teste de envio',
    previa: 'O envio de e-mail do HPVISION está funcionando.',
    conteudo: `
          <p ${P('texto', '#526176')}>${ola}</p>
          <h1 class="titulo" style="margin:10px 0 0;font:600 24px/1.3 ${FONTE};color:#131d2b;">O envio de e-mail está funcionando</h1>
          <p ${P('texto', '#526176', 'margin-top:14px;')}>Este é um teste pedido no painel Sistema do HPVISION. Se ele chegou, os códigos de acesso também chegam.</p>
          <p class="fraco linha" style="margin:20px 0 0;padding-top:16px;border-top:1px solid #e6ebf2;font:400 13px/1.6 ${FONTE};color:#646f80;">Remetente: ${escapar(EMAIL_REMETENTE)}</p>`,
  })
  return { assunto: 'Teste de envio — HPVISION', texto, html }
}

/** Os textos de cada propósito. Um lugar só, para não divergirem. */
const VOZES = {
  verificacao: {
    titulo: 'Confirme seu e-mail',
    saudacao: 'Seja bem-vindo ao HPVISION.',
    explicacao:
      'Para liberar seu acesso, confirme que este endereço é seu com o código abaixo.',
  },
  recuperacao: {
    titulo: 'Redefinição de senha',
    saudacao: 'Recebemos um pedido para redefinir sua senha.',
    explicacao: 'Use o código abaixo para escolher uma senha nova.',
  },
  dispositivo: {
    titulo: 'Novo acesso ao HPVISION',
    saudacao: 'Alguém está entrando na sua conta a partir de um navegador novo.',
    explicacao:
      'Se foi você, use o código abaixo para liberar este navegador. Se não foi, troque sua senha — o código sozinho não abre nada.',
  },
  'troca-email': {
    titulo: 'Confirme seu novo e-mail',
    saudacao: 'Você pediu para trocar o e-mail da sua conta.',
    explicacao:
      'Confirme este endereço com o código abaixo. Até lá, seu e-mail atual segue valendo.',
  },
} as const

export type PropositoDeEmail = keyof typeof VOZES

/** Escapa o que vai para dentro do HTML — nome é texto de usuário. */
function escapar(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** "Maria Silva Souza" → "Maria" — quem cumprimenta usa o primeiro nome. */
function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? ''
}

/**
 * O e-mail do código — confirmação, recuperação de senha, navegador novo e
 * troca de e-mail.
 *
 * ## Por que ele diz o nome e o endereço
 *
 * Um código de seis dígitos sem contexto é indistinguível de phishing: chega
 * uma mensagem com um número e uma urgência, e a pessoa não tem como saber se
 * pediu aquilo. Dizer "Olá, Maria" e imprimir o endereço para o qual a
 * mensagem foi enviada dá duas âncoras que um golpe genérico não tem.
 */
export function corpoDoCodigo(
  codigo: string,
  proposito: PropositoDeEmail,
  destinatario: { nome: string; email: string },
) {
  const voz = VOZES[proposito]
  const nome = escapar(primeiroNome(destinatario.nome))
  const email = escapar(destinatario.email)
  const ola = nome ? `Olá, ${nome}.` : 'Olá.'

  const texto = [
    `${ola} ${voz.saudacao}`,
    '',
    voz.explicacao,
    '',
    `Código: ${codigo}`,
    '',
    'Ele vale por 15 minutos e só pode ser usado uma vez.',
    `Esta mensagem foi enviada para ${destinatario.email}.`,
    'Se você não fez este pedido, ignore este e-mail — nada muda sem o código.',
  ].join('\n')

  const html = moldura({
    titulo: voz.titulo,
    previa: `${voz.titulo} — seu código é ${codigo}, válido por 15 minutos.`,
    conteudo: `
          <p ${P('texto', '#526176')}>${ola}</p>
          <h1 class="titulo" style="margin:10px 0 0;font:600 26px/1.25 ${FONTE};color:#131d2b;">${voz.titulo}</h1>
          <p ${P('texto', '#526176', 'margin-top:14px;')}>${voz.saudacao} ${voz.explicacao}</p>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0;">
            <tr><td align="center" class="caixa" style="background:#f4f7fb;border:1px solid #e0e7f0;border-radius:16px;padding:24px 16px;">
              <div class="fraco" style="font:600 12px/1 ${FONTE};color:#646f80;letter-spacing:.1em;text-transform:uppercase;">Seu código</div>
              <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:14px auto 0;"><tr>
                <td class="codigo" style="font:700 36px/1 ${MONO};letter-spacing:.22em;color:#131d2b;-webkit-user-select:all;user-select:all;">${codigo}</td>
              </tr></table>
              <div class="fraco" style="margin-top:14px;font:400 13px/1.5 ${FONTE};color:#646f80;">Válido por 15 minutos · uso único</div>
            </td></tr>
          </table>

          <p class="fraco linha" style="margin:0;padding-top:18px;border-top:1px solid #e6ebf2;font:400 13px/1.6 ${FONTE};color:#646f80;">
            Enviado para <strong class="texto" style="color:#30425b;font-weight:600;">${email}</strong>.
          </p>
          <p class="fraco" style="margin:8px 0 0;font:400 13px/1.6 ${FONTE};color:#646f80;">
            Se você não fez este pedido, pode ignorar esta mensagem com tranquilidade — nada muda sem o código.
          </p>`,
  })

  return { assunto: `${voz.titulo} — HPVISION`, texto, html }
}
