-- Acessos reivindicáveis e preferências por usuário.
--
-- ⚠️ As migrations rodam A CADA BOOT (ver `initDatabase`), então tudo aqui é
-- idempotente e NENHUMA linha de dado é apagada por este arquivo.

-- Quando este acesso foi tomado pela primeira vez. NULL = ainda disponível.
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS reivindicado_em timestamptz;

-- A senha em claro, exibida na tela de acessos ENQUANTO ninguém a reivindicou.
--
-- Não é descuido: é o mecanismo da entrega. O acesso existe para ser tomado por
-- alguém que ainda não o tem, e some no instante em que é tomado — o primeiro
-- login apaga esta coluna e ela nunca mais volta a ter valor.
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS senha_inicial text;

-- Preferências da pessoa, no servidor e não no navegador.
--
-- Um blob por usuário em vez de uma coluna por opção: as configurações crescem
-- e nenhuma delas é consultada por filtro — coluna nova a cada switch seria
-- migration a cada switch.
CREATE TABLE IF NOT EXISTS preferencias (
  usuario_id uuid PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  dados jsonb NOT NULL DEFAULT '{}'::jsonb,
  atualizada_em timestamptz NOT NULL DEFAULT now()
);
