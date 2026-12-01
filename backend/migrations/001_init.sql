-- Esquema inicial do backend do Assistente.
--
-- A mesma base usada pela API de conversas do frontend: usuários para o JWT,
-- conversas que espelham as sessões do opencode e mensagens para o histórico.

CREATE TABLE IF NOT EXISTS usuarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  nome text NOT NULL,
  instituicao text,
  -- Mesmos papéis das quatro visões da plataforma (item 82).
  papel text NOT NULL DEFAULT 'pesquisador',
  situacao text NOT NULL DEFAULT 'ativo',
  senha_hash text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS conversas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  titulo text NOT NULL,
  -- Modelo em uso nesta conversa — o OpenCode tem um por sessão.
  modelo_id text,
  -- A sessão correspondente no servidor opencode (ponte para o container).
  opencode_session_id text,
  criada_em timestamptz NOT NULL DEFAULT now(),
  atualizada_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS conversas_usuario_idx
  ON conversas (usuario_id, atualizada_em DESC);

CREATE TABLE IF NOT EXISTS mensagens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversa_id uuid NOT NULL REFERENCES conversas(id) ON DELETE CASCADE,
  papel text NOT NULL CHECK (papel IN ('user', 'assistant')),
  conteudo text NOT NULL,
  -- O recorte da tela que acompanhou a pergunta, quando houver.
  contexto jsonb,
  pesquisa_profunda boolean NOT NULL DEFAULT false,
  criada_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS mensagens_conversa_idx
  ON mensagens (conversa_id, criada_em);