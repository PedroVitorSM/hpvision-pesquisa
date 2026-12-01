/**
 * Validação de entrada de TODAS as rotas (exigência de segurança da seção 14
 * do CONTEXTO-PROJETO.md).
 *
 * Regra: nada chega às consultas sem passar por um schema. Query string é
 * sempre texto, então tudo é convertido explicitamente — não existe coerção
 * implícita, que é onde parâmetro ignorado vira número plausível e errado.
 */
import { z } from "zod";
import { META } from "./config.ts";
import { SIGLAS_UF } from "./hpvision/adaptadores.ts";
import { parametroInvalido } from "./erros.ts";

/** Roda o schema e traduz a primeira falha para o formato { erro, codigo }. */
export function validar<T>(schema: z.ZodType<T>, valor: unknown): T {
  const r = schema.safeParse(valor);
  if (r.success) return r.data;
  const problema = r.error.issues[0];
  // Campo a mais no corpo não é ignorado em silêncio: quem mandou precisa
  // saber que a API não vai usar aquilo.
  if (problema?.code === "unrecognized_keys") {
    throw parametroInvalido(
      `Campo não reconhecido: ${problema.keys.map((k) => `'${k}'`).join(", ")}`,
    );
  }

  // Mensagem no formato do contrato: "Parâmetro 'ano' deve estar entre 2014 e 2022".
  const onde = problema?.path.length ? `Parâmetro '${problema.path.join(".")}' ` : "";
  throw parametroInvalido(`${onde}${problema?.message ?? "é inválido"}`);
}

const inteiroDeTexto = () =>
  z
    .string({ error: "é obrigatório" })
    .regex(/^-?\d+$/, "deve ser um número inteiro")
    .transform(Number);

export const sexoSchema = z.enum(["F", "M"], {
  error: "deve ser 'F' ou 'M' — não existe 'ambos' como valor único",
});

const FORA_DO_INTERVALO = `deve estar entre ${META.anoMinimo} e ${META.anoMaximo}`;

export const anoSchema = inteiroDeTexto().pipe(
  z.number().min(META.anoMinimo, FORA_DO_INTERVALO).max(META.anoMaximo, FORA_DO_INTERVALO),
);

/**
 * Código IBGE de 7 dígitos. Aceitar 6 dígitos aqui seria abrir a porta para o
 * join 6-vs-7 que já quebrou este projeto antes — por isso é recusado.
 */
/**
 * O ano da LACUNA vai além do da cobertura.
 *
 * `anoSchema` para em `META.anoMaximo` (2022), que é o fim do TabNet e vale
 * para cobertura, coortes e doses. A lacuna tem outra fonte — o microdado da
 * RNDS — e chega a 2026. Reaproveitar o schema antigo faria a API recusar
 * exatamente os anos que ela acabou de ganhar.
 */
export const anoLacunaSchema = inteiroDeTexto().pipe(
  z.number().min(META.anoMinimo, FORA_DO_INTERVALO).max(META.anoMaximoLacuna, FORA_DO_INTERVALO),
);

export const codIbgeSchema = inteiroDeTexto().pipe(
  z.number().int().refine((n) => n >= 1_000_000 && n <= 9_999_999, "deve ter 7 dígitos"),
);

export const booleanoSchema = z
  .enum(["true", "false", "1", "0"], { error: "deve ser 'true' ou 'false'" })
  .transform((v) => v === "true" || v === "1");

/**
 * As 27 unidades da federação.
 *
 * Era `z.literal("SP")`, com a mensagem "o escopo do projeto é São Paulo". O
 * escopo deixou de ser: a base tem os 5.571 municípios, com população-alvo do
 * Censo 2022 e malha territorial para todos.
 *
 * O que ainda é só de São Paulo é a DOSE, e recusar o parâmetro nunca foi a
 * forma de dizer isso — quem pedia a Bahia recebia erro de validação, que
 * significa "esse valor não existe", quando o certo é "esse território existe,
 * e falta o numerador dele". A ressalva vai no corpo da resposta, junto do
 * número que ela qualifica.
 */
export const ufSchema = z.enum(SIGLAS_UF as [string, ...string[]], {
  error: "sigla de unidade da federação inválida",
});

export const paramsCodIbge = z.object({ codIbge: codIbgeSchema });

export const queryCoberturaMunicipio = z.object({
  ano: anoSchema,
  sexo: sexoSchema,
  detalhar_por_idade: booleanoSchema.optional().default(false),
});

export const queryCoberturaLista = z.object({
  uf: ufSchema,
  ano: anoSchema,
  sexo: sexoSchema.optional(),
  faixa_etaria: z.literal("9-14", { error: "só aceita '9-14'" }).optional().default("9-14"),
  abaixo_da_meta: booleanoSchema.optional(),
});

const IDADE_FORA_DO_INTERVALO = `deve estar entre ${META.idadeMinima} e ${META.idadeMaxima}`;

export const querySerieHistorica = z
  .object({
    inicio: anoSchema.optional().default(META.anoMinimo),
    fim: anoSchema.optional().default(META.anoMaximo),
    sexo: sexoSchema,
    idade_de_referencia: inteiroDeTexto()
      .pipe(
        z
          .number()
          .min(META.idadeMinima, IDADE_FORA_DO_INTERVALO)
          .max(META.idadeMaxima, IDADE_FORA_DO_INTERVALO),
      )
      .optional()
      .default(META.idadeMaxima),
  })
  .refine((q) => q.inicio <= q.fim, {
    error: "não pode ser maior que 'fim'",
    path: ["inicio"],
  });

export const queryMapa = z.object({
  uf: ufSchema,
  ano: anoSchema,
  sexo: sexoSchema.optional(),
});

export const corpoPredicao = z
  .object({
    codIbge: z.number().int().refine((n) => n >= 1_000_000 && n <= 9_999_999, "deve ter 7 dígitos"),
    /* Teto no ano-alvo: sem ele, o espaço da chave do cache (município × ano ×
       sexo) cresce pelo que o cliente mandar — e o modelo risco de projetar
       além de qualquer horizonadodacentenário. 2100 basta com folga. */
    ano_alvo: z
      .number()
      .int()
      .min(2023, "deve ser posterior à série observada (>= 2023)")
      .max(2100, "o horizonte vai até 2100"),
    sexo: sexoSchema,
  })
  .strict();

/*
 * `sexo` opcional aqui significa AMBOS somados, e isso só é legítimo porque a
 * lacuna é um headcount. Somar percentual de F com o de M produziria um número
 * sem significado; somar pessoas que faltam vacinar produz exatamente o que a
 * pergunta pede.
 *
 * A ressalva vai nos metadados da resposta: entre 2014 e 2016 não existe série
 * masculina, então "ambos" naqueles anos é só o feminino.
 */
export const queryLacuna = z.object({
  /*
   * `uf` virou OPCIONAL, e ausente significa o país inteiro.
   *
   * Ela era obrigatória — quem não mandasse levava 422 — e a rota a IGNORAVA:
   * pedir SP e receber tudo dava no mesmo, porque tudo era SP. Com o extrato
   * nacional de 2025 as duas metades do defeito acordaram juntas: sem filtro,
   * quem pedia um estado recebia o país rotulado com a sigla dele; e não havia
   * como pedir o país, que é justamente o que o mapa do Brasil precisa.
   *
   * Agora ela filtra de verdade, e a ausência dela é uma pergunta legítima.
   */
  uf: ufSchema.optional(),
  ano: anoLacunaSchema,
  sexo: sexoSchema.optional(),
  /*
   * `15_19` só existe de 2023 em diante: é a faixa da campanha de resgate, e a
   * série do TabNet (2014–2022) nunca cobriu essas idades. Pedir 15_19 para um
   * ano antigo devolve lista vazia com o motivo, não erro.
   */
  faixa: z.enum(["9_14", "15_19"]).optional().default("9_14"),
});

export const queryLacunaMunicipio = z.object({
  ano: anoLacunaSchema,
  sexo: sexoSchema,
});
