/*
 * Entrar sem recarregar a landing: o login abre por cima, num quadro, e o X fecha.
 *
 * Por que este arquivo existe separado do app: a landing é servida estática e
 * não pode esperar o bundle do app para abrir o login. O script é pequeno e só
 * cuida da sobreposição; quem manda no formulário é a página de dentro.
 *
 * ## O que mudou (v3)
 *
 * A versão anterior criava o quadro já visível. O navegador pintava o iframe
 * antes de o app existir dentro dele — um retângulo branco por um instante — e
 * fechar era remover o elemento de uma vez. Daqui em diante:
 *
 * 1. abre com um véu que escurece a landing e um indicador de carregamento;
 * 2. só revela o quadro quando a página de dentro avisa `hpv-login-pronto`
 *    (o `MolduraDeAcesso` espera o React pintar e as fontes carregarem);
 * 3. fecha com uma saída curta antes de remover;
 * 4. login concluído dentro do quadro navega a página de fora para o destino.
 *
 * O véu também disfarça a troca de scrollbar e o primeiro desenho do app.
 * Sem `overflow: hidden`, o fechar não devolve a página com um pulo.
 *
 * Mudou o conteúdo? Troque o nome do arquivo: `/landing-assets` é servido com
 * cache de um ano (`immutable`).
 */
;(function () {
  var ORIGEM = location.origin;
  var ID = 'hpv-login-overlay';
  var SEGUIR = 'a[href="/login"], a[href^="/login?"], a[href="/criar-conta"], a[href="/esqueci-a-senha"]';
  var ESPERA_MAXIMA = 4000;
  var SAIDA = 200;

  var atual = null;
  var consultaDeMovimento =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');

  function semMovimento() {
    return !!(consultaDeMovimento && consultaDeMovimento.matches);
  }

  function espera(ms) {
    return semMovimento() ? 1 : ms;
  }

  /*
   * O estilo entra uma vez, no <head>. A CSP da landing libera estilo inline
   * (o <style> da abertura já está no HTML); script inline é que não.
   */
  function prepararEstilo() {
    if (document.getElementById('hpv-login-estilo')) return;
    var estilo = document.createElement('style');
    estilo.id = 'hpv-login-estilo';
    estilo.textContent = [
      '#' + ID + '{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;',
      'background:rgba(7,17,31,.42);opacity:0;transition:opacity .22s ease-out;will-change:opacity}',
      '#' + ID + '.hpv-login-visivel{opacity:1}',
      '#' + ID + ' .hpv-login-quadro{border:0;display:block;width:100%;height:100%;background:transparent;',
      'opacity:0;transform:scale(.985);transition:opacity .34s cubic-bezier(.16,1,.3,1),transform .34s cubic-bezier(.16,1,.3,1)}',
      '#' + ID + '.hpv-login-pronto .hpv-login-quadro{opacity:1;transform:none}',
      '#' + ID + ' .hpv-login-girando{position:absolute;width:2.25rem;height:2.25rem;border-radius:9999px;',
      'border:2px solid rgba(238,241,245,.35);border-top-color:#eef1f5;animation:hpv-login-girar .8s linear infinite;',
      'transition:opacity .2s ease-out;pointer-events:none}',
      '#' + ID + '.hpv-login-pronto .hpv-login-girando{opacity:0}',
      '#' + ID + '.hpv-login-saindo{opacity:0}',
      '#' + ID + '.hpv-login-saindo .hpv-login-quadro{opacity:0;transform:scale(.99)}',
      '@keyframes hpv-login-girar{to{transform:rotate(360deg)}}',
      '@media (prefers-reduced-motion:reduce){',
      '#' + ID + ',' + '#' + ID + ' .hpv-login-quadro,#' + ID + ' .hpv-login-girando{transition-duration:.01ms}',
      '#' + ID + ' .hpv-login-quadro{transform:none}',
      '}',
    ].join('');
    (document.head || document.documentElement).appendChild(estilo);
  }

  function revelar() {
    if (!atual || atual.pronto || atual.saindo) return;
    atual.pronto = true;
    window.clearTimeout(atual.relogio);
    atual.sobreposicao.classList.add('hpv-login-pronto');
    atual.sobreposicao.setAttribute('aria-busy', 'false');
    /* O foco vai para dentro do quadro: teclado e leitor de tela passam a
       operar no login, e o Esc de lá também sabe fechar. */
    try {
      atual.quadro.focus();
    } catch (erro) {
      /* Sem foco programável: o clique continua funcionando. */
    }
  }

  function remover(alvo) {
    if (alvo.sobreposicao.parentNode) alvo.sobreposicao.parentNode.removeChild(alvo.sobreposicao);
    if (alvo.anterior && document.contains(alvo.anterior)) {
      try {
        alvo.anterior.focus();
      } catch (erro) {
        /* O link de origem pode ter saído da página. */
      }
    }
    if (atual === alvo) atual = null;
  }

  function fechar() {
    if (!atual || atual.saindo) return;
    atual.saindo = true;
    window.clearTimeout(atual.relogio);
    var alvo = atual;
    alvo.sobreposicao.classList.add('hpv-login-saindo');
    window.setTimeout(function () {
      remover(alvo);
    }, espera(SAIDA));
  }

  /* Só destino interno: `//host`, barra invertida e controle não passam. */
  function destinoValido(destino) {
    return (
      typeof destino === 'string' &&
      destino.charAt(0) === '/' &&
      destino.charAt(1) !== '/' &&
      destino.indexOf('\\') === -1 &&
      !/[\u0000-\u001f]/.test(destino)
    );
  }

  function irPara(destino) {
    if (!destinoValido(destino)) return;
    if (!atual) {
      window.location.assign(destino);
      return;
    }
    atual.saindo = true;
    window.clearTimeout(atual.relogio);
    atual.sobreposicao.classList.add('hpv-login-saindo');
    window.setTimeout(function () {
      window.location.assign(destino);
    }, espera(SAIDA));
  }

  function abrir(destino) {
    if (document.getElementById(ID)) return;
    prepararEstilo();

    var sobreposicao = document.createElement('div');
    sobreposicao.id = ID;
    sobreposicao.setAttribute('role', 'dialog');
    sobreposicao.setAttribute('aria-modal', 'true');
    sobreposicao.setAttribute('aria-label', 'Entrar na plataforma');
    sobreposicao.setAttribute('aria-busy', 'true');

    var quadro = document.createElement('iframe');
    quadro.className = 'hpv-login-quadro';
    quadro.title = 'Entrar na plataforma';
    quadro.setAttribute('allowtransparency', 'true');
    quadro.src = destino;

    var girando = document.createElement('span');
    girando.className = 'hpv-login-girando';
    girando.setAttribute('aria-hidden', 'true');

    sobreposicao.appendChild(quadro);
    sobreposicao.appendChild(girando);
    document.body.appendChild(sobreposicao);

    atual = {
      sobreposicao: sobreposicao,
      quadro: quadro,
      anterior: document.activeElement instanceof HTMLElement ? document.activeElement : null,
      pronto: false,
      saindo: false,
      relogio: 0,
    };

    var alvo = atual;

    /* Dois quadros: o elemento precisa existir com opacidade 0 antes de a
       transição começar, senão o navegador junta os dois estados e não anima. */
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        if (atual !== alvo || alvo.saindo) return;
        sobreposicao.classList.add('hpv-login-visivel');
      });
    });

    /* Rede de segurança: se o aviso de pronto não chegar (erro no app, bundle
       velho em cache), o quadro aparece assim mesmo em vez de girar para sempre. */
    alvo.relogio = window.setTimeout(revelar, ESPERA_MAXIMA);
  }

  /*
   * Recados da página de dentro. A origem é conferida sempre; o `source`
   * garante que só o quadro aberto por este script manda alguma coisa.
   */
  window.addEventListener('message', function (evento) {
    if (evento.origin !== ORIGEM || !evento.data) return;
    if (atual && evento.source && evento.source !== atual.quadro.contentWindow) return;
    var tipo = evento.data.type;
    if (tipo === 'hpv-login-pronto') revelar();
    else if (tipo === 'hpv-fechar-login') fechar();
    else if (tipo === 'hpv-login-concluido') irPara(evento.data.destino);
  });

  document.addEventListener(
    'click',
    function (evento) {
      var link = evento.target && evento.target.closest ? evento.target.closest(SEGUIR) : null;
      if (!link || evento.defaultPrevented || evento.button !== 0) return;
      /* Com modificador, o navegador abre noutra aba: não sequestrar o gesto. */
      if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
      evento.preventDefault();
      abrir(link.getAttribute('href'));
    },
    true,
  );

  document.addEventListener(
    'keydown',
    function (evento) {
      if (evento.key !== 'Escape' || !atual || atual.saindo) return;
      evento.preventDefault();
      fechar();
    },
    true,
  );
})();
