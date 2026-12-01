/*
 * Roda no <head>, antes da primeira pintura (arquivo, e não inline, por causa
 * da CSP). Duas marcas no <html>:
 *  - `ja-aberta`: a abertura já passou nesta sessão; a página inicial não a repete.
 *  - `dark`: nas páginas com `data-com-tema`, o tema do SISTEMA. Telas públicas
 *    não têm botão de tema; ele existe só dentro do app, depois do login.
 * Mudou o conteúdo? Troque o nome (v3): a pasta é servida com cache de 1 ano.
 */
;(function () {
  var raiz = document.documentElement
  try {
    if (sessionStorage.getItem('hpv-aberta')) raiz.classList.add('ja-aberta')
  } catch (e) {
    /* armazenamento bloqueado: mostra a abertura */
  }
  if (!raiz.hasAttribute('data-com-tema') || !window.matchMedia) return
  var consulta = matchMedia('(prefers-color-scheme: dark)')
  var aplicar = function () {
    raiz.classList.toggle('dark', consulta.matches)
    raiz.style.colorScheme = consulta.matches ? 'dark' : 'light'
  }
  aplicar()
  // Acompanha a troca do sistema com a página aberta (ex.: modo noturno automático).
  if (consulta.addEventListener) consulta.addEventListener('change', aplicar)
})()
