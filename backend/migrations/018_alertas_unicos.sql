-- Um alerta automático por município, indicador e ano de referência.
-- Sem isto, cada disparo repetia os mesmos alertas (o ON CONFLICT DO NOTHING
-- do disparo não tinha com o que conflitar). Idempotente (as migrations rodam a cada boot).
DELETE FROM alertas a
 USING alertas b
 WHERE a.fonte = 'disparo-automatico' AND b.fonte = 'disparo-automatico'
   AND a.municipio_id = b.municipio_id AND a.indicador = b.indicador
   AND a.referencia_em = b.referencia_em AND a.criado_em > b.criado_em;
CREATE UNIQUE INDEX IF NOT EXISTS alertas_automatico_unico
  ON alertas (municipio_id, indicador, referencia_em)
  WHERE fonte = 'disparo-automatico';
