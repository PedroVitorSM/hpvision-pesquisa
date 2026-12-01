-- Solta as conversas que apontavam para uma rota do gateway removido.
--
-- O Assistente usava um gateway atrás do opencode, e o modelo gravado por
-- conversa era uma ROTA dele (`omniroute/auto/best-chat`). Removido o provedor,
-- esses ids deixaram de existir no catálogo do motor — e reabrir uma dessas
-- conversas tentava trocar a sessão para um modelo inexistente, devolvendo 502
-- "O modelo escolhido não está disponível no servidor do Assistente".
--
-- `NULL`, e não o novo modelo padrão escrito aqui: com a coluna vazia o backend
-- cai em `MODELO_PADRAO` (backend/src/config.ts) sozinho. Fixar o id no SQL
-- criaria uma segunda fonte de verdade para o padrão, que passaria a divergir
-- silenciosamente na primeira vez que alguém trocasse só a de lá.
--
-- Idempotente: depois da primeira execução não sobra linha que case com o LIKE.
UPDATE conversas
SET modelo_id = NULL
WHERE modelo_id LIKE 'omniroute/%';
