/**
 * Montagem do app Express: middlewares de segurança primeiro, rotas do
 * contrato depois, tratamento de erro por último.
 *
 * O contrato (`api/openapi.yaml`, servers) versiona no path: tudo vive sob
 * `/v1`. `/health` e `/metrics` também respondem na raiz, porque orquestrador
 * e scraper de métricas não devem precisar saber a versão da API.
 */
import express from "express";
import helmet from "helmet";
import cors from "cors";
import compression from "compression";
import rateLimit from "express-rate-limit";

import { config } from "./config.ts";
import { ErroApi, rotaNaoEncontrada, tratadorDeErros } from "./erros.ts";
import { middlewareMetricas } from "./metricas.ts";
import { rotasCobertura } from "./rotas/cobertura.ts";
import { rotasLacuna } from "./rotas/lacuna.ts";
import { rotasMapa } from "./rotas/mapa.ts";
import { rotasRelatorios } from "./rotas/relatorios.ts";
import { rotasMetadados } from "./rotas/metadados.ts";
import { rotasPredicoes } from "./rotas/predicoes.ts";
import { rotasSistema } from "./rotas/sistema.ts";
import { rotasHpvision } from "./hpvision/rotas.ts";

export function criarApp(): express.Express {
  const app = express();

  app.disable("x-powered-by");
  // Confia num único proxy à frente (nginx/Caddy). Sem isto o rate limit
  // enxerga o IP do proxy e limita o mundo inteiro junto; com `true` (confiar
  // em qualquer proxy) o cliente forja X-Forwarded-For e escapa do limite.
  app.set("trust proxy", 1);

  app.use(
    helmet({
      // O frontend React roda em outra origem (porta 5173). Com o padrão
      // `same-origin` do helmet, o navegador recusaria a resposta.
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );
  app.use(compression());

  app.use(
    cors({
      // Allowlist explícita. "*" aqui seria erro de segurança, não conveniência.
      origin(origem, callback) {
        if (origem === undefined) return callback(null, true); // curl, SSR, health check
        if (config.origensPermitidas.includes(origem)) return callback(null, true);
        return callback(null, false);
      },
      methods: ["GET", "POST", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
      maxAge: 600,
    }),
  );

  app.use(express.json({ limit: "16kb" }));

  const limitador = rateLimit({
    windowMs: config.rateLimit.janelaMs,
    limit: config.rateLimit.max,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    // Health check de orquestrador não pode ser barrado por rate limit.
    skip: (req) => req.path.endsWith("/health"),
    handler: (_req, res) => {
      res.status(429).json({
        message: "Muitas requisições — tente novamente em instantes",
        code: "LIMITE_DE_REQUISICOES",
      });
    },
  });
  app.use(limitador);

  app.use(middlewareMetricas);

  const v1 = express.Router();
  v1.use(rotasCobertura);
  v1.use(rotasLacuna);
  v1.use(rotasMapa);
  v1.use(rotasRelatorios);
  v1.use(rotasMetadados);
  v1.use(rotasPredicoes);
  v1.use(rotasSistema);

  /*
   * `/api` é o que o frontend do HPVISION chama (VITE_API_URL). Nele vão as
   * rotas no vocabulário DELE — é o contrato que o produto consome.
   *
   * `/v1` continua servindo o nosso `openapi.yaml`, que é o contrato
   * documentado do dado (recortes por coorte, três séries, proveniência).
   * Os dois leem o mesmo SQLite; nenhum deles é tradução do outro em runtime.
   */
  app.use("/api", rotasHpvision);
  app.use("/api", v1);
  app.use("/v1", v1);
  app.use(rotasSistema); // /health e /metrics também na raiz

  app.use(rotaNaoEncontrada);
  app.use(tratadorDeErros);

  return app;
}

export { ErroApi };
