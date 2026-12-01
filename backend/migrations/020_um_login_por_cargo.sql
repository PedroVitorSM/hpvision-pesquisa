-- Um login por cargo (administrador, pesquisador, analista) e um titular de visualizador.
-- Regra de 05/11/2026: so a administracao troca o tipo de login de quem ja esta na plataforma
-- (PATCH /admin/usuarios/:id, com confirmacao de substituicao).
--
-- Idempotente (as migrations rodam a cada boot) e NAO destrutiva: nao muda cargo, nao
-- desativa e nao apaga ninguem. Contas antigas que dividem um cargo continuam como estao ate a
-- administracao resolver pela tela de usuarios; daqui para a frente o servidor nao cria outra.

-- 1) Mais de um titular no mesmo cargo (regra antiga de 2 vagas): fica o mais antigo titular.
WITH ordenados AS (
  SELECT id, row_number() OVER (PARTITION BY papel ORDER BY titular_desde, criado_em, id) AS pos
    FROM usuarios
   WHERE titular_desde IS NOT NULL
)
UPDATE usuarios u
   SET titular_desde = NULL
  FROM ordenados o
 WHERE o.id = u.id AND o.pos > 1;

-- 2) O banco passa a garantir um titular por cargo.
CREATE UNIQUE INDEX IF NOT EXISTS usuarios_titular_unico_por_papel
  ON usuarios (papel)
  WHERE titular_desde IS NOT NULL;
