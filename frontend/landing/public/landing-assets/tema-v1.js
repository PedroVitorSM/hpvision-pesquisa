// Aplica a preferência de tema salva pelo site (chave hpvision.theme, JSON do zustand) nas páginas estáticas.
try {
  var o = JSON.parse(localStorage.getItem('hpvision.theme') || '{}')
  var t = o && o.state && o.state.preference
  if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t)
} catch (e) {}
