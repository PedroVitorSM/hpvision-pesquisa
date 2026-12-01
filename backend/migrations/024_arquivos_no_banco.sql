-- Logo institucional no Postgres, não mais no disco (decisão 016).
--
-- Na Vercel o disco da função é apagado a cada nova instância: a logo gravada
-- lá sumiria. A imagem tem no máximo 2 MB (`arquivos.ts`), então cabe numa
-- coluna `bytea` sem problema. A chave é o nome sorteado que `usuarios.logo_arquivo` guarda.
CREATE TABLE IF NOT EXISTS arquivos (
  nome      TEXT PRIMARY KEY,
  tipo      TEXT NOT NULL,
  bytes     BYTEA NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
