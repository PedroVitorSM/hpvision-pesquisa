-- Quem chamar em cada município: nome, cargo, telefone e e-mail PROFISSIONAIS do ponto de contato
-- (secretaria/coordenação de imunização). Nunca dado de paciente. Remoção é lógica (removido_em)
-- para o app sincronizar a exclusão. Idempotente (as migrations rodam a cada boot).
CREATE TABLE IF NOT EXISTS pontos_de_contato (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cod_ibge text NOT NULL,
  nome text NOT NULL,
  cargo text,
  telefone text,
  email text,
  registrado_por uuid REFERENCES usuarios(id) ON DELETE SET NULL,
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  removido_em timestamptz
);
CREATE INDEX IF NOT EXISTS pontos_de_contato_municipio_idx ON pontos_de_contato (cod_ibge) WHERE removido_em IS NULL;
CREATE INDEX IF NOT EXISTS pontos_de_contato_atualizado_idx ON pontos_de_contato (atualizado_em);
CREATE INDEX IF NOT EXISTS contatos_municipais_atualizado_idx ON contatos_municipais (atualizado_em);
