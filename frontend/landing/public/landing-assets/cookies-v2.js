/*
 * Aviso de cookies e privacidade (LGPD) da landing publicada.
 *
 * A escolha é validada pelo SERVIDOR: ela vive num cookie assinado (`hpv_consentimento`) e o aviso só
 * aparece quando o servidor diz que este navegador não tem uma escolha válida. Se a pessoa apaga os
 * cookies do navegador, o cookie some e o aviso volta; enquanto ele existir, o aviso não reaparece.
 * Depois de registrar, mostra uma confirmação curta e some. Mesmo endpoint do app (`/api/privacidade/consentimento`).
 * Está em JavaScript puro porque a landing publicada é um build preservado.
 */
;(function () {
  var URL_API = '/api/privacidade/consentimento'
  var CHAVE_ESPELHO = 'hpvision.cookie_consent'

  function pedir(metodo, corpo) {
    return fetch(URL_API, {
      method: metodo,
      credentials: 'include',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: corpo ? JSON.stringify(corpo) : undefined,
    }).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status)
      return r.json()
    })
  }

  function espelhar(registro) {
    try {
      if (registro) {
        window.localStorage.setItem(
          CHAVE_ESPELHO,
          JSON.stringify({
            versao: registro.versao,
            dataConsentimento: registro.confirmadoEm,
            preferencias: { essenciais: true, preferencias: registro.preferencias, metricas: registro.metricas },
          }),
        )
      } else {
        window.localStorage.removeItem(CHAVE_ESPELHO)
      }
    } catch (e) {
      /* o espelho é opcional */
    }
  }

  function botao(texto, primario, aoClicar) {
    var b = document.createElement('button')
    b.type = 'button'
    b.textContent = texto
    b.style.cssText =
      'min-height:44px;padding:0 18px;border-radius:999px;font:600 14px/1 system-ui,-apple-system,Segoe UI,sans-serif;cursor:pointer;' +
      (primario
        ? 'background:#eef1f5;color:#131d2b;border:1px solid #eef1f5;'
        : 'background:transparent;color:#eef1f5;border:1px solid rgba(238,241,245,.35);')
    b.addEventListener('click', aoClicar)
    return b
  }

  var ESTILO_CAIXA =
    'position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));margin:0 auto;max-width:36rem;z-index:90;' +
    'background:#131d2b;color:#eef1f5;border:1px solid rgba(238,241,245,.18);border-radius:20px;padding:18px;' +
    'box-shadow:0 18px 50px rgba(0,0,0,.35);font:400 14px/1.55 system-ui,-apple-system,Segoe UI,sans-serif;'

  /* Confirmação curta que some sozinha. */
  function confirmar(texto, erro) {
    var antiga = document.getElementById('hpv-cookies-confirmacao')
    if (antiga && antiga.parentNode) antiga.parentNode.removeChild(antiga)
    var aviso = document.createElement('div')
    aviso.id = 'hpv-cookies-confirmacao'
    aviso.setAttribute('role', 'status')
    aviso.setAttribute('aria-live', 'polite')
    aviso.style.cssText = ESTILO_CAIXA + 'max-width:24rem;padding:14px 18px;' + (erro ? 'border-color:#d03b3b;' : '')
    aviso.textContent = texto
    document.body.appendChild(aviso)
    window.setTimeout(function () {
      if (aviso.parentNode) aviso.parentNode.removeChild(aviso)
    }, erro ? 6000 : 4000)
  }

  function esconder() {
    var caixa = document.getElementById('hpv-cookies')
    if (caixa && caixa.parentNode) caixa.parentNode.removeChild(caixa)
  }

  function quando(iso) {
    try {
      return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
    } catch (e) {
      return ''
    }
  }

  function registrar(preferencias, metricas, titulo) {
    pedir('POST', { preferencias: preferencias, metricas: metricas })
      .then(function (r) {
        espelhar(r.consentimento)
        esconder()
        confirmar(titulo + ' Confirmado em ' + quando(r.consentimento.confirmadoEm) + '.', false)
      })
      .catch(function () {
        confirmar('Não foi possível confirmar sua escolha de cookies. Tente de novo.', true)
      })
  }

  function montar() {
    if (document.getElementById('hpv-cookies')) return

    var caixa = document.createElement('aside')
    caixa.id = 'hpv-cookies'
    caixa.setAttribute('role', 'region')
    caixa.setAttribute('aria-label', 'Consentimento de cookies e privacidade')
    caixa.style.cssText = ESTILO_CAIXA

    var p = document.createElement('p')
    p.style.cssText = 'margin:0 0 14px'
    p.appendChild(
      document.createTextNode(
        'Usamos cookies essenciais para o login seguro e preferências locais de navegação. Não usamos cookies de publicidade. Veja a ',
      ),
    )
    var a = document.createElement('a')
    a.href = '/privacidade'
    a.textContent = 'política de privacidade'
    a.style.cssText = 'color:inherit;text-decoration:underline;text-underline-offset:3px'
    p.appendChild(a)
    p.appendChild(document.createTextNode('.'))
    caixa.appendChild(p)

    var linha = document.createElement('div')
    linha.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end'
    linha.appendChild(
      botao('Só essenciais', false, function () {
        registrar(false, false, 'Apenas cookies essenciais.')
      }),
    )
    linha.appendChild(
      botao('Aceitar todos', true, function () {
        registrar(true, true, 'Cookies confirmados.')
      }),
    )
    caixa.appendChild(linha)
    document.body.appendChild(caixa)
  }

  /* Pergunta ao servidor; só mostra o aviso se este navegador não tem escolha válida. */
  function verificar() {
    pedir('GET')
      .then(function (r) {
        if (r.valido && r.consentimento) {
          espelhar(r.consentimento)
          esconder()
        } else {
          espelhar(null)
          montar()
        }
      })
      .catch(function () {
        /* Sem resposta do servidor não dá para afirmar nada: não mostra o aviso por engano. */
      })
  }

  function iniciar() {
    verificar()
    /* Voltou para a aba (ou apagou os cookies em outra): confere de novo. */
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') verificar()
    })
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar)
  else iniciar()
})()
