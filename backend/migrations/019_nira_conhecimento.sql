-- Dados da Nira dentro do HPVISION: Skill Pack e base de conhecimento (RAG curado) em Postgres.
-- Espelha o schema `rag` do repositório Nira_Saude (documents/chunks), sem pgvector: a busca é por
-- texto (tsvector em português). Idempotente: as migrations rodam a cada boot.
CREATE TABLE IF NOT EXISTS nira_skills (
  id            text PRIMARY KEY,
  nome          text NOT NULL,
  versao        text NOT NULL,
  especialidade text NOT NULL DEFAULT 'hpv',
  idioma        text NOT NULL DEFAULT 'pt-BR',
  situacao      text NOT NULL DEFAULT 'editorial-seed',
  revisado_em   date,
  texto         text NOT NULL,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS nira_documentos (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chave         text NOT NULL UNIQUE,
  especialidade text NOT NULL DEFAULT 'hpv',
  titulo        text NOT NULL,
  fonte         text NOT NULL,
  url           text,
  tipo          text NOT NULL DEFAULT 'guideline',
  idioma        text NOT NULL DEFAULT 'pt-BR',
  vigencia      date,
  versao        text NOT NULL DEFAULT '1.0',
  checksum      text NOT NULL,
  situacao      text NOT NULL DEFAULT 'pending',
  revisado_por  text,
  papel         text,
  revisado_em   date,
  notas         text,
  licenca       text,
  ativo         boolean NOT NULL DEFAULT false,
  criado_em     timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS nira_trechos (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  documento_id uuid NOT NULL REFERENCES nira_documentos(id) ON DELETE CASCADE,
  ordem        integer NOT NULL CHECK (ordem >= 0),
  secao        text,
  conteudo     text NOT NULL,
  busca        tsvector GENERATED ALWAYS AS (to_tsvector('portuguese', coalesce(secao, '') || ' ' || conteudo)) STORED,
  UNIQUE (documento_id, ordem)
);
CREATE INDEX IF NOT EXISTS nira_trechos_busca_idx ON nira_trechos USING gin (busca);
