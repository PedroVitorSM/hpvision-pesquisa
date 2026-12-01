-- Ações de busca ativa feitas em campo (visita, escola, mutirão, ligação). Só CONTAGENS por município:
-- nunca nome, documento nem dado de saúde de pessoa. O id nasce no app, então reenviar não duplica.
-- `motivos` guarda por que as pessoas abordadas não vacinaram (contagem por motivo).
-- Idempotente (as migrations rodam a cada boot).
CREATE TABLE IF NOT EXISTS acoes_de_campo (
  id uuid PRIMARY KEY,
  cod_ibge text NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('visita_domiciliar', 'escola', 'mutirao', 'ligacao')),
  feita_em date NOT NULL,
  abordados integer NOT NULL CHECK (abordados BETWEEN 0 AND 10000),
  encaminhados integer NOT NULL CHECK (encaminhados BETWEEN 0 AND 10000),
  motivos jsonb NOT NULL DEFAULT '{}'::jsonb,
  observacao text,
  confirmada_por_biometria boolean NOT NULL DEFAULT false,
  registrado_por uuid REFERENCES usuarios(id) ON DELETE SET NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  removido_em timestamptz,
  CHECK (encaminhados <= abordados)
);
CREATE INDEX IF NOT EXISTS acoes_de_campo_municipio_idx ON acoes_de_campo (cod_ibge, feita_em DESC) WHERE removido_em IS NULL;
CREATE INDEX IF NOT EXISTS acoes_de_campo_atualizado_idx ON acoes_de_campo (atualizado_em);
