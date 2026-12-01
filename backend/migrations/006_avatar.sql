-- Foto do perfil, guardada como data URI na própria linha do usuário.
--
-- Por que não um arquivo: um avatar de 256px em JPEG cabe em ~30 KB de base64,
-- e servir isso da linha que já é lida no login custa menos do que montar
-- storage de objetos, rota de upload, limpeza de órfãos e backup separado para
-- uma imagem por conta. Se um dia houver upload de documento, é ele que traz o
-- storage — não este avatar.
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS avatar text;
