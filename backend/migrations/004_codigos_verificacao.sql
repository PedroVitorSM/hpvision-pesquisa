-- Códigos de uso único enviados por e-mail.
--
-- Idempotente: as migrations rodam a cada boot (ver `initDatabase`).

CREATE TABLE IF NOT EXISTS codigos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  -- 'verificacao' (liberar o perfil) | 'recuperacao' (redefinir a senha)
  proposito text NOT NULL,
  -- O código NUNCA é guardado em claro: só quem recebeu o e-mail o conhece.
  codigo_hash text NOT NULL,
  expira_em timestamptz NOT NULL,
  usado_em timestamptz,
  -- Teto de tentativas: seis dígitos são adivinháveis por força bruta sem ele.
  tentativas integer NOT NULL DEFAULT 0,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS codigos_busca_idx
  ON codigos (usuario_id, proposito, criado_em DESC);

-- Quando o dono provou que o e-mail é dele. NULL = ainda não provou.
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS email_verificado_em timestamptz;
