/**
 * Proveniência: de onde vem cada número e o que ele não sabe dizer.
 *
 * O conteúdo é o de `fontes.ts`, transcrito dos relatórios de validação. Esta
 * rota só o publica — nenhuma limitação é resumida ou omitida no caminho.
 */
import { Router } from "express";

import { FONTES, METODOLOGIA } from "../fontes.ts";

export const rotasMetadados = Router();

rotasMetadados.get("/metadados/fontes", (_req, res) => {
  res.json({ fontes: FONTES, metodologia: METODOLOGIA });
});
