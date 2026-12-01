-- Logs de auditoria e configurações da plataforma.
--
-- Sem conteúdo do assunto real (HPV): estrutura e valores de demonstração
-- apenas, para o backend já nascer com o que uma VPS de teste precisa.

CREATE TABLE IF NOT EXISTS logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id uuid REFERENCES usuarios(id) ON DELETE SET NULL,
  -- login.sucesso | login.falha | login.bloqueado | logout |
  -- assistente.pergunta | assistente.erro | admin.*
  evento text NOT NULL,
  detalhe jsonb,
  ip text,
  user_agent text,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS logs_criado_idx ON logs (criado_em DESC);
CREATE INDEX IF NOT EXISTS logs_evento_idx ON logs (evento, criado_em DESC);

CREATE TABLE IF NOT EXISTS configuracoes (
  chave text PRIMARY KEY,
  valor jsonb NOT NULL,
  descricao text,
  atualizada_em timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS last_access_em timestamptz;