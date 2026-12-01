-- Detalhe do alerta: de onde veio o dado (fonte), qual indicador, o valor e a
-- data de referência do dado. Todas opcionais: alerta antigo continua válido.
-- Idempotente (as migrations rodam a cada boot).
ALTER TABLE alertas ADD COLUMN IF NOT EXISTS fonte text;
ALTER TABLE alertas ADD COLUMN IF NOT EXISTS indicador text;
ALTER TABLE alertas ADD COLUMN IF NOT EXISTS valor text;
ALTER TABLE alertas ADD COLUMN IF NOT EXISTS referencia_em date;
