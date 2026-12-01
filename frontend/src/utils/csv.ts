/**
 * Exportação em CSV, gerada no navegador.
 *
 * Os dados já estão em memória — vieram da consulta que desenhou a tela. Pedir
 * de novo ao servidor só para baixar seria trabalho repetido, e produziria um
 * arquivo que pode não bater com o que está na tela se os filtros mudaram no
 * meio do caminho. Exportar do que já está em cache garante que o arquivo é
 * exatamente aquilo que o usuário está vendo.
 */

/** Lê um CSV (`;` ou `,`, com aspas e BOM) e devolve cabeçalho e linhas. */
export function csvParaDados(conteudo: string): { cabecalho: string[]; linhas: string[][] } {
  const CR = '\r'
  const LF = '\n'
  const limpo = conteudo.startsWith('﻿') ? conteudo.slice(1) : conteudo
  const primeira = limpo.split(LF, 1)[0] ?? ''
  const sep = (primeira.split(';').length ?? 0) >= primeira.split(',').length ? ';' : ','
  const registros: string[][] = []
  let campo = ''
  let linha: string[] = []
  let aspas = false
  for (let i = 0; i < limpo.length; i++) {
    const c = limpo.charAt(i)
    if (aspas) {
      if (c === '"' && limpo.charAt(i + 1) === '"') {
        campo += '"'
        i++
      } else if (c === '"') aspas = false
      else campo += c
    } else if (c === '"') aspas = true
    else if (c === sep) {
      linha.push(campo)
      campo = ''
    } else if (c === LF || c === CR) {
      if (c === CR && limpo.charAt(i + 1) === LF) i++
      linha.push(campo)
      registros.push(linha)
      linha = []
      campo = ''
    } else campo += c
  }
  if (campo !== '' || linha.length) {
    linha.push(campo)
    registros.push(linha)
  }
  const [cabecalho = [], ...linhas] = registros.filter((r) => r.some((x) => x !== ''))
  return { cabecalho, linhas }
}
