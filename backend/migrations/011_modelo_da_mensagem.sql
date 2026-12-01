-- Quem respondeu cada fala da Íris (id do modelo do Claude ou `iris/epidemiologico-v1`
-- para o resumo automático). Sem esta coluna, o nome do modelo só existia durante o
-- fluxo da resposta e sumia ao recarregar a conversa.
--
-- Idempotente (as migrations rodam a cada boot). A imagem de rollback ignora a coluna.
ALTER TABLE mensagens ADD COLUMN IF NOT EXISTS modelo text;
