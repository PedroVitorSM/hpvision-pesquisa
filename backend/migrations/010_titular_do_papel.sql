-- Quem é o titular de cada cargo (administrador, pesquisador, analista,
-- visualizador): o cadastro público oferece cada cargo uma vez só, e ele some do
-- formulário quando ganha titular. Com os quatro ocupados, o cadastro vira normal
-- (visualizador, aguardando aprovação).
--
-- A vaga é decidida pelo banco, não por um SELECT seguido de UPDATE: o índice
-- único abaixo faz a segunda confirmação simultânea do mesmo cargo falhar, e
-- quem perde vira visualizador aguardando aprovação — nunca um segundo admin.
--
-- Idempotente: as migrations rodam a cada boot (ver `initDatabase`). A imagem
-- antiga do backend ignora a coluna, então o rollback continua funcionando.
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS titular_desde timestamptz;

-- Vagas por cargo: 1 administrador e 2 de cada um dos outros (ver LIMITE_POR_PAPEL
-- em db.ts). O índice por cargo de antes impedia a segunda vaga e sai; o banco
-- continua garantindo SÓ o administrador único, e os demais são contados sob trava
-- ao confirmar o e-mail.
DROP INDEX IF EXISTS usuarios_um_titular_por_papel;

CREATE UNIQUE INDEX IF NOT EXISTS usuarios_um_administrador_titular
  ON usuarios (papel)
  WHERE titular_desde IS NOT NULL AND papel = 'administrador';

-- Bancos de antes desta coluna: a conta ativa mais antiga de cada cargo vira a
-- titular — só onde o cargo ainda não tem nenhuma.
UPDATE usuarios u
   SET titular_desde = u.criado_em
 WHERE u.situacao = 'ativo'
   AND u.id = (
     SELECT id FROM usuarios
      WHERE papel = u.papel AND situacao = 'ativo'
      ORDER BY criado_em, id
      LIMIT 1
   )
   AND NOT EXISTS (
     SELECT 1 FROM usuarios t WHERE t.papel = u.papel AND t.titular_desde IS NOT NULL
   );
