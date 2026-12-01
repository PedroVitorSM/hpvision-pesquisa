-- Denúncias de respostas da Nira (IA generativa). Exigência da política de conteúdo gerado por IA da Google Play:
-- quem usa precisa conseguir sinalizar uma resposta ofensiva, errada ou perigosa dentro do app.
-- Guarda o trecho denunciado (limitado), o motivo e quem denunciou; a administração revisa em /api/admin/denuncias.
-- Idempotente (as migrations rodam a cada boot).
CREATE TABLE IF NOT EXISTS denuncias_ia (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id uuid REFERENCES usuarios(id) ON DELETE SET NULL,
  conversa_id uuid,
  motivo text NOT NULL CHECK (motivo IN ('ofensivo', 'incorreto', 'perigoso', 'privacidade', 'outro')),
  comentario text,
  trecho text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  tratada_em timestamptz
);
CREATE INDEX IF NOT EXISTS denuncias_ia_criado_idx ON denuncias_ia (criado_em DESC);
