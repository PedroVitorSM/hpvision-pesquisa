-- Como a pessoa confirmou o registro da ação: 'biometria' (digital, rosto ou PIN do aparelho),
-- 'senha' (senha da conta, quando o aparelho não tem biometria) ou nulo (sem confirmação).
-- Idempotente (as migrations rodam a cada boot).
ALTER TABLE acoes_de_campo ADD COLUMN IF NOT EXISTS confirmacao text CHECK (confirmacao IN ('biometria', 'senha'));
UPDATE acoes_de_campo SET confirmacao = 'biometria' WHERE confirmada_por_biometria AND confirmacao IS NULL;
