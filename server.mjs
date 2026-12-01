import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDirectory = path.join(__dirname, "frontend", "dist");
const port = Number(process.env.PORT ?? 3000);

const app = express();

app.disable("x-powered-by");
app.get("/health", (_request, response) => {
  response.json({
    ok: true,
    service: "hpvision",
    environment: process.env.NODE_ENV ?? "production",
  });
});

app.use(
  express.static(distDirectory, {
    extensions: ["html"],
    maxAge: process.env.NODE_ENV === "production" ? "1d" : 0,
  }),
);

// O React Router precisa receber index.html nas rotas acessadas diretamente.
// Caminhos de API seguem para o próximo middleware, caso um backend seja acoplado.
app.use((request, response, next) => {
  if (request.method !== "GET" || request.path.startsWith("/api")) {
    next();
    return;
  }

  response.sendFile(path.join(distDirectory, "index.html"), (error) => {
    if (error) next(error);
  });
});

app.use((error, _request, response, _next) => {
  console.error("[HPVISION] Erro ao servir a aplicação.", error);
  response.status(500).send("Não foi possível carregar a aplicação.");
});

app.listen(port, () => {
  console.log(`[HPVISION] Aplicação disponível na porta ${port}.`);
});
