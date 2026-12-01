-- Pessoas da busca ativa vacinal (cadastro nominal), com as proteções da LGPD:
--  * os dados da pessoa (nome, documento, nascimento, telefone, foto, vacinas, observação) ficam num único blob CRIPTOGRAFADO
--    (AES-256-GCM, chave em PESSOAS_CHAVE fora do banco); o banco nunca guarda esses campos em texto;
--  * `doc_hash` é um HMAC do CPF/CNS, só para impedir duplicado no município (não dá para reverter);
--  * `base_legal` e `informado_em` registram por que e quando a pessoa foi informada;
--  * toda leitura, criação, alteração e exclusão grava uma linha em `pessoas_auditoria` (quem, quando, o quê), sem o dado.
-- Idempotente (as migrations rodam a cada boot).
CREATE TABLE IF NOT EXISTS pessoas_busca_ativa (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cod_ibge text NOT NULL,
  doc_hash text,
  dados bytea NOT NULL,
  base_legal text NOT NULL CHECK (base_legal IN ('politica_publica_saude', 'tutela_saude', 'consentimento')),
  finalidade text NOT NULL DEFAULT 'busca ativa vacinal',
  informado_em date NOT NULL,
  registrado_por uuid REFERENCES usuarios(id) ON DELETE SET NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pessoas_municipio_idx ON pessoas_busca_ativa (cod_ibge);
CREATE UNIQUE INDEX IF NOT EXISTS pessoas_doc_unico_idx ON pessoas_busca_ativa (cod_ibge, doc_hash) WHERE doc_hash IS NOT NULL;

CREATE TABLE IF NOT EXISTS pessoas_auditoria (
  id bigserial PRIMARY KEY,
  pessoa_id uuid,
  cod_ibge text,
  usuario_id uuid REFERENCES usuarios(id) ON DELETE SET NULL,
  acao text NOT NULL CHECK (acao IN ('listar', 'ver', 'criar', 'atualizar', 'excluir')),
  detalhe jsonb,
  em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pessoas_auditoria_pessoa_idx ON pessoas_auditoria (pessoa_id, em DESC);
