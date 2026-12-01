-- Situação do contato com cada município, por ano. Quem registra é a conta que gravou.
-- Idempotente (as migrations rodam a cada boot).
CREATE TABLE IF NOT EXISTS contatos_municipais (
  cod_ibge text NOT NULL,
  ano integer NOT NULL,
  situacao text NOT NULL CHECK (situacao IN ('a_contatar', 'contatado', 'em_acao', 'concluido')),
  observacao text,
  registrado_por uuid REFERENCES usuarios(id) ON DELETE SET NULL,
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (cod_ibge, ano)
);
