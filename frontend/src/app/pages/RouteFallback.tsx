/**
 * Reserva de tela enquanto o código de uma rota carrega: só o fundo, sem marca
 * nem animação, para a tela não "trocar" antes de abrir.
 */
export function RouteFallback() {
  return <div aria-hidden="true" className="bg-background fixed inset-0" />
}
