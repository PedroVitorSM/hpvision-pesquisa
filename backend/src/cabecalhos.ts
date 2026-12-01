import type { IncomingMessage, ServerResponse } from 'node:http'

import helmetImportado, { type HelmetOptions } from 'helmet'

/*
 * O `default` do helmet muda conforme quem compila (decisão 016). No PC e no
 * Docker, o TypeScript lê os tipos ESM (`index.d.mts`) e o default é a função.
 * No build da Vercel, ele lê os tipos CJS (`index.d.cts`), e o default vira o
 * módulo inteiro, com a função em `.default`. Isso quebrou o deploy com
 * "This expression is not callable". Aqui aceitamos as duas formas, também em
 * tempo de execução.
 */
type Helmet = (
  opcoes?: Readonly<HelmetOptions>,
) => (req: IncomingMessage, res: ServerResponse, next: (erro?: unknown) => void) => void
const moduloHelmet = helmetImportado as unknown as Helmet | { default: Helmet }
const helmet: Helmet = typeof moduloHelmet === 'function' ? moduloHelmet : moduloHelmet.default

/**
 * Cabeçalhos de segurança do HTTP — CSP, proteção contra enquadramento e o
 * resto do que o helmet responde por.
 *
 * ## Por que num arquivo próprio
 *
 * Estes são os cabeçalhos que o SITE precisa ter quando é servido daqui
 * (`frontend/dist`). Mantê-los separados permite que um teste de carga do site
 * monte exatamente esta política sem subir o banco — foi assim que ela foi
 * conferida antes de entrar em produção.
 *
 * ## O que muda do padrão do helmet (e por quê)
 *
 * 1. **`script-src` ganha o hash do script inline do `index.html`.** O script
 *    que aplica o tema antes do primeiro pixel é inline de propósito (sem ele,
 *    o tema escuro pisca branco a cada carga — ver o comentário em
 *    `frontend/dist/index.html`). O padrão `'self'` o bloquearia: página abriria
 *    com erro de CSP no console e sem tema. O hash autoriza EXATAMENTE aquele
 *    texto — qualquer outra tag inline continua barrada, que é o ponto da CSP.
 *    Se o script do HTML mudar, recalcule com:
 *      node -e "const fs=require('fs'),c=require('crypto');const s=/<script>([\s\S]*?)<\/script>/.exec(fs.readFileSync('frontend/dist/index.html','utf8'))[1];console.log('sha256-'+c.createHash('sha256').update(s,'utf8').digest('base64'))"
 *
 * 2. **`img-src` ganha `blob:`.** `'self'` não cobre `blob:` — e o site gera
 *    pré-visualizações e downloads (CSV, imagem de gráfico) como blob. Avatar
 *    e logo já vêm de `data:` e da própria origem, previstos nos padrões.
 *
 * 3. **`upgrade-insecure-requests` sai.** Ele manda o navegador trocar TODO
 *    pedido `http:` por `https:`, e o deploy documentado (DEPLOY.md) serve a
 *    aplicação em HTTP puro na porta 80, com TLS terminado só quando há proxy
 *    reverso na frente. Forçaria o site a carregar recursos de um https que não
 *    existe — página em branco, sem nenhum erro de código. Localmente seria
 *    `http://localhost:3001` virando `https://localhost:3001`. Quem está atrás
 *    de Caddy/nginx com TLS já entrega HSTS (padrão do helmet) e não precisa
 *    disto.
 *
 * 4. **`crossOriginResourcePolicy: 'cross-origin'`.** O padrão é
 *    `same-origin`, que proíbe OUTRA origem de carregar nossas imagens — é o
 *    caso do Vite na :5190 (origem diferente, mesmo backend)
 *    durante o desenvolvimento. Era a mesma escolha da `api/` (`api/src/app.ts`).
 *
 * ## O que isto NÃO mexe
 *
 * `localStorage` (`hpvision.dispositivo`, tema), cookies e armazenamento
 * normal: CSP não governa isso — só o `sandbox` de uma resposta de documento,
 * e este middleware não o aplica. Os tokens seguem indo no cabeçalho
 * `Authorization`, invisível para qualquer uma destas regras.
 *
 * O `frameguard` do helmet (`X-Frame-Options: SAMEORIGIN`) e o
 * `frame-ancestors 'self'` da CSP continuam nos padrões: é a proteção contra
 * enquadramento do item de segurança — ninguém embebe o HPVISION noutra página.
 */
export const cabecalhosDeSeguranca = helmet({
  contentSecurityPolicy: {
    directives: {
      'script-src': ["'self'", "'sha256-C1YBmNNkH/ACK00tarfuadjFnMUCk20vbUWZgxDQ9eQ='"],
      'img-src': ["'self'", 'data:', 'blob:'],
      'media-src': ["'self'", 'data:', 'blob:'],
      'upgrade-insecure-requests': null,
    },
  },
  crossOriginResourcePolicy: { policy: 'cross-origin' },
})
