-- O e-mail que a pessoa pediu para usar, enquanto o código não é confirmado.
--
-- A troca de e-mail mandava o código para o endereço novo mas NÃO guardava qual
-- era: a confirmação lia o endereço do corpo de novo, e aceitava qualquer um
-- (achado 9 da auditoria de 2026-09-02). Guardado aqui, a confirmação só grava
-- o endereço cuja posse o código provou. Ver decisões/007.
--
-- Idempotente: as migrations rodam a cada boot (ver `initDatabase`).
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS email_pendente text;
