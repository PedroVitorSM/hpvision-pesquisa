-- Revogação de sessões: trocar ou redefinir a senha invalida os cookies emitidos ANTES do momento gravado aqui.
-- Idempotente (as migrations rodam a cada boot); só cria a coluna e nunca altera linhas.
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS sessao_valida_desde timestamptz;
