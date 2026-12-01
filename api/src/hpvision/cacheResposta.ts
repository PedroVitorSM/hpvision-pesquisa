import type { RequestHandler } from 'express';

/** Snapshot somente leitura: cache curto, limitado por bytes e entradas. */
export function cacheResposta(): RequestHandler {
  const entradas = new Map<string, { corpo: string; ate: number }>();
  let bytes = 0;
  const excluir = (chave: string) => {
    const valor = entradas.get(chave);
    if (valor) bytes -= Buffer.byteLength(valor.corpo);
    entradas.delete(chave);
  };
  return (req, res, next) => {
    const chave = req.originalUrl;
    const anterior = entradas.get(chave);
    if (anterior && anterior.ate > Date.now()) {
      res.type('application/json').send(anterior.corpo);
      return;
    }
    excluir(chave);
    const json = res.json.bind(res);
    res.json = (corpo) => {
      if (res.statusCode === 200) {
        const texto = JSON.stringify(corpo);
        const tamanho = Buffer.byteLength(texto);
        if (tamanho < 1024 * 1024) {
          entradas.set(chave, { corpo: texto, ate: Date.now() + 120_000 });
          bytes += tamanho;
          while (entradas.size > 32 || bytes > 4 * 1024 * 1024) excluir(entradas.keys().next().value!);
        }
      }
      return json(corpo);
    };
    next();
  };
}
