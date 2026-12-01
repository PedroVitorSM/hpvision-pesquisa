/**
 * Ponto de entrada. Abre o snapshot SQLite, sobe o HTTP e desliga limpo.
 */
import { criarApp } from "./app.ts";
import { config } from "./config.ts";
import { abrirBanco, bancoDisponivel, fecharBanco } from "./db.ts";
import { aquecerPrevisao } from "./hpvision/rotas.ts";

abrirBanco();

if (!bancoDisponivel()) {
  console.warn(
    `[boot] A API vai subir, mas SEM dados: ${config.caminhoBanco} não abriu.\n` +
      `       Gere o snapshot com: python3 etl/build_cobertura.py`,
  );
}
if (config.jwtSecret === null) {
  console.warn("[boot] JWT_SECRET não configurado — POST /predicoes vai recusar todo token (401).");
}
if (config.urlModelo === null) {
  console.warn("[boot] MODELO_URL não configurado — POST /predicoes responde 503 (Fase 4 pendente).");
}

const app = criarApp();
const servidor = app.listen(config.porta, config.host, () => {
  console.log(`[boot] API de Cobertura Vacinal HPV em http://${config.host}:${config.porta}/v1`);
  console.log(`[boot] banco: ${config.caminhoBanco}`);
  console.log(`[boot] CORS liberado para: ${config.origensPermitidas.join(", ")}`);
  /* Depois do `listen`: o aquecimento nao pode atrasar o momento em que a API
     comeca a aceitar conexao. Ver `aquecerPrevisao`. */
  if (bancoDisponivel()) aquecerPrevisao();
});

for (const sinal of ["SIGINT", "SIGTERM"] as const) {
  process.on(sinal, () => {
    console.log(`\n[shutdown] ${sinal} recebido, encerrando…`);
    servidor.close(() => {
      fecharBanco();
      process.exit(0);
    });
  });
}
