/**
 * Métricas operacionais no formato de texto do Prometheus, sem dependência.
 *
 * Detalhe que é segurança, não estilo: o rótulo `rota` usa o TEMPLATE da rota
 * (`/municipios/:codIbge/cobertura`), nunca o caminho recebido. Rotular pela
 * URL crua deixaria qualquer visitante criar séries novas à vontade e encher
 * a memória do processo.
 */
import type { NextFunction, Request, Response } from "express";

const BALDES_S = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10];

type Acumulado = { contagem: number; somaS: number; baldes: number[] };

const porChave = new Map<string, Acumulado>();
let totalErros5xx = 0;
const inicioEmS = Date.now() / 1000;

export function middlewareMetricas(req: Request, res: Response, next: NextFunction): void {
  const t0 = process.hrtime.bigint();

  res.once("finish", () => {
    const duracaoS = Number(process.hrtime.bigint() - t0) / 1e9;
    const template = req.route?.path;
    const rota = template ? `${req.baseUrl}${template === "/" ? "" : template}` : "desconhecida";
    const chave = `${req.method}|${rota}|${res.statusCode}`;

    let acc = porChave.get(chave);
    if (acc === undefined) {
      acc = { contagem: 0, somaS: 0, baldes: new Array(BALDES_S.length).fill(0) };
      porChave.set(chave, acc);
    }
    acc.contagem += 1;
    acc.somaS += duracaoS;
    for (let i = 0; i < BALDES_S.length; i++) {
      if (duracaoS <= BALDES_S[i]!) acc.baldes[i] = (acc.baldes[i] ?? 0) + 1;
    }

    if (res.statusCode >= 500) totalErros5xx += 1;
  });

  next();
}

function escapar(v: string): string {
  return v.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n");
}

export function renderizarMetricas(bancoOk: boolean): string {
  const linhas: string[] = [];

  linhas.push("# HELP hpvision_requisicoes_total Requisições HTTP atendidas.");
  linhas.push("# TYPE hpvision_requisicoes_total counter");
  for (const [chave, acc] of porChave) {
    const [metodo, rota, status] = chave.split("|") as [string, string, string];
    linhas.push(
      `hpvision_requisicoes_total{metodo="${escapar(metodo)}",rota="${escapar(rota)}",status="${status}"} ${acc.contagem}`,
    );
  }

  linhas.push("# HELP hpvision_duracao_segundos Duração das requisições em segundos.");
  linhas.push("# TYPE hpvision_duracao_segundos histogram");
  for (const [chave, acc] of porChave) {
    const [metodo, rota, status] = chave.split("|") as [string, string, string];
    const rotulos = `metodo="${escapar(metodo)}",rota="${escapar(rota)}",status="${status}"`;
    for (let i = 0; i < BALDES_S.length; i++) {
      linhas.push(`hpvision_duracao_segundos_bucket{${rotulos},le="${BALDES_S[i]}"} ${acc.baldes[i]}`);
    }
    linhas.push(`hpvision_duracao_segundos_bucket{${rotulos},le="+Inf"} ${acc.contagem}`);
    linhas.push(`hpvision_duracao_segundos_sum{${rotulos}} ${acc.somaS.toFixed(6)}`);
    linhas.push(`hpvision_duracao_segundos_count{${rotulos}} ${acc.contagem}`);
  }

  linhas.push("# HELP hpvision_erros_5xx_total Respostas 5xx desde a inicialização.");
  linhas.push("# TYPE hpvision_erros_5xx_total counter");
  linhas.push(`hpvision_erros_5xx_total ${totalErros5xx}`);

  linhas.push("# HELP hpvision_banco_disponivel 1 se o snapshot SQLite responde.");
  linhas.push("# TYPE hpvision_banco_disponivel gauge");
  linhas.push(`hpvision_banco_disponivel ${bancoOk ? 1 : 0}`);

  linhas.push("# HELP hpvision_uptime_segundos Tempo desde a inicialização.");
  linhas.push("# TYPE hpvision_uptime_segundos gauge");
  linhas.push(`hpvision_uptime_segundos ${(Date.now() / 1000 - inicioEmS).toFixed(3)}`);

  return linhas.join("\n") + "\n";
}

export function zerarMetricas(): void {
  porChave.clear();
  totalErros5xx = 0;
}
