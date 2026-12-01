-- Meta de cobertura por município e ano, definida por quem administra.
-- Sem linha, vale a referência de 90% (a mesma da API); a meta só existe quando alguém a grava.
--
-- Idempotente (as migrations rodam a cada boot). A imagem de rollback ignora a tabela.
CREATE TABLE IF NOT EXISTS metas_municipais (
  cod_ibge text NOT NULL,
  ano integer NOT NULL,
  meta_percentual numeric(5,2) NOT NULL CHECK (meta_percentual > 0 AND meta_percentual <= 100),
  definida_por uuid REFERENCES usuarios(id) ON DELETE SET NULL,
  atualizada_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (cod_ibge, ano)
);
