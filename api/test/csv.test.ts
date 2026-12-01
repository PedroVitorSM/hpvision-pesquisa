import assert from "node:assert/strict";
import { test } from "node:test";

import { celula } from "../src/rotas/relatorios.ts";

test("célula de texto que começa com fórmula é neutralizada; número negativo não", () => {
  assert.equal(celula("=HYPERLINK(\"http://x\")"), `"'=HYPERLINK(""http://x"")"`);
  assert.equal(celula("+55 11 9999"), "'+55 11 9999");
  assert.equal(celula("@cmd"), "'@cmd");
  assert.equal(celula(-3.5), "-3.5");
  assert.equal(celula("UBS Centro"), "UBS Centro");
  assert.equal(celula(null), "");
});
