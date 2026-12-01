/** Data AAAA-MM-DD que existe de verdade (rejeita 2026-02-31, que `Date.parse` aceita em alguns motores e o Postgres recusa). */
export function dataIsoValida(valor: unknown): valor is string {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false
  const d = new Date(`${valor}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === valor
}
