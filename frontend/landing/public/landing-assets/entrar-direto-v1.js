/*
 * Quem já está logado e abre a página inicial (em outra aba, por um link, por favorito)
 * vai direto ao aplicativo. O servidor já faz isso quando o cookie de sessão chega no
 * pedido da página; este script cobre o caso em que ele não chega — abrir por um link
 * de outro site, em que o navegador não envia cookie `SameSite=Strict` na navegação,
 * mas envia na consulta que a própria página faz em seguida.
 * `?ver=1` no endereço mostra a página inicial mesmo assim.
 */
;(function () {
  if (/[?&]ver=1/.test(window.location.search)) return
  fetch('/api/me', { credentials: 'include', cache: 'no-store', headers: { Accept: 'application/json' } })
    .then(function (resposta) {
      return resposta.ok ? resposta.json() : null
    })
    .then(function (dados) {
      if (dados && dados.user && dados.user.status === 'ativo') window.location.replace('/entrada')
    })
    .catch(function () {
      /* Sem rede ou sem sessão: a página inicial segue como está. */
    })
})()
