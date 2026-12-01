/**
 * Regra do contrato: erro é SEMPRE { message, code } com status code de verdade.
 * Nunca 200 com mensagem de erro no corpo.
 *
 * Os nomes dos campos são os do frontend do HPVISION, não os nossos. O
 * `apiClient.ts` dele lê `payload?.message ?? 'Não foi possível concluir a
 * solicitação.'` — com `{ erro, codigo }` toda mensagem que escrevemos com
 * cuidado seria descartada e o usuário veria o texto genérico. Um 404
 * explicando "ausência de dado não é cobertura zero" só chega na tela se vier
 * em `message`.
 *
 * E: mensagem de erro não pode vazar detalhe do banco. Tudo que não for um
 * ErroApi explícito vira 500 genérico — o detalhe só vai para o log.
 */
import type { NextFunction, Request, Response } from "express";

export class ErroApi extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, mensagem: string) {
    super(mensagem);
    this.status = status;
    this.code = code;
    this.name = "ErroApi";
  }
}

export const municipioNaoEncontrado = (cod: number | string) =>
  new ErroApi(404, "MUNICIPIO_NAO_ENCONTRADO", `Município ${cod} não encontrado`);

export const parametroInvalido = (mensagem: string) =>
  new ErroApi(422, "PARAMETRO_INVALIDO", mensagem);

/**
 * O recorte pedido existe como pergunta, mas não existe como dado — e devolver
 * zero seria a falha silenciosa que este projeto combate (série masculina só
 * começa em 2017). 404 com o motivo explícito é a resposta honesta.
 */
export const dadoIndisponivel = (mensagem: string) =>
  new ErroApi(404, "DADO_INDISPONIVEL", mensagem);

export const naoAutenticado = (mensagem = "Token ausente ou inválido") =>
  new ErroApi(401, "NAO_AUTENTICADO", mensagem);

export const modeloIndisponivel = () =>
  new ErroApi(
    503,
    "MODELO_INDISPONIVEL",
    "Serviço de predição temporariamente indisponível",
  );

export function rotaNaoEncontrada(_req: Request, _res: Response, next: NextFunction): void {
  next(new ErroApi(404, "ROTA_NAO_ENCONTRADA", "Rota não encontrada"));
}

export function tratadorDeErros(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof ErroApi) {
    res.status(err.status).json({ message: err.message, code: err.code });
    return;
  }

  /* Corpo de JSON quebrado (escrevendo `express.json` lança `SyntaxError` com o
     status embutido) é comando de CLIENTE — 400, não 500. Sem isto, um atacante
     mandando JSON inválido em massa inflava `hpvision_erros_5xx_total` na
     métrica e podia disparar alarme de orquestrador por nada. */
  if (err !== null && typeof err === "object" && (err as { type?: string }).type === "entity.parse.failed") {
    res.status(400).json({ message: "Corpo de JSON inválido", code: "CORPO_INVALIDO" });
    return;
  }

  // Qualquer outra coisa (inclusive erro do SQLite) é logada e some da resposta.
  console.error("[erro-nao-tratado]", err);
  res.status(500).json({ message: "Erro interno", code: "ERRO_INTERNO" });
}
