-- Alertas e notificações — reais, em tabela.
--
-- Não são "dados fake da API epidemiológica": um alerta é um evento operacional
-- da plataforma (alguém marcou como lido, alguém resolveu), e isso é estado do
-- sistema, não medida de cobertura vacinal. Por isso mora aqui.

CREATE TABLE IF NOT EXISTS alertas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- 'critico' | 'atencao' | 'informativo'
  severidade text NOT NULL DEFAULT 'informativo',
  titulo text NOT NULL,
  descricao text,
  -- Território a que o alerta se refere (código IBGE), quando houver.
  municipio_id text,
  municipio_nome text,
  -- 'aberto' | 'reconhecido' | 'resolvido'
  situacao text NOT NULL DEFAULT 'aberto',
  reconhecido_por uuid REFERENCES usuarios(id) ON DELETE SET NULL,
  reconhecido_em timestamptz,
  resolvido_por uuid REFERENCES usuarios(id) ON DELETE SET NULL,
  resolvido_em timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS alertas_situacao_idx ON alertas (situacao, criado_em DESC);

-- Leitura por usuário: um alerta é lido por PESSOA, não pela plataforma.
-- Sem esta tabela, marcar como lido apagaria o "não lido" de todo mundo.
CREATE TABLE IF NOT EXISTS alertas_lidos (
  alerta_id uuid NOT NULL REFERENCES alertas(id) ON DELETE CASCADE,
  usuario_id uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  lido_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (alerta_id, usuario_id)
);
