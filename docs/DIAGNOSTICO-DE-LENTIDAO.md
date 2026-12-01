# Diagnóstico de lentidão e plano de ampliação

Data: 2026-10-29. Medido na VPS e pelo site público. Nada disto foi verificado no
navegador logado, porque não há login de produção disponível aqui.

## 1. O que foi medido

**Trecho público (Netlify → Caddy → VPS):**
- `/api/health`: 70 ms na chamada seguinte. A primeira chamada levou 930 ms (conexão fria).
  O caminho em si não é o gargalo quando está quente.

**Dentro da VPS (chamadas entre contêineres, já aquecidas, média de 4):**

| Rota (API de dados) | Tamanho | Tempo | Leitura |
|---|---|---|---|
| `/api/health` | 28 B | 3–9 ms | ok |
| `/api/municipios` | 56 KB | 5 ms | ok |
| `/api/lacuna` | 118 KB | 30–90 ms | aceitável |
| `/api/mapa` | 104 KB | **950–1000 ms** | **gargalo** |

A VPS está ociosa (carga média 0,4; CPU dos contêineres do HPVISION abaixo de 1%).
O problema não é máquina subdimensionada.

## 2. Causa

- `api/src/hpvision/telas/mapa.ts` monta o mapa do país a cada requisição: recalcula
  `resumosDoTerritorio` para os 5.570 municípios e refaz o JSON. Esse cálculo não tinha
  cache na tela; só a consulta de lacuna (`consultas.ts`) tinha.
- A API lê SQLite de forma síncrona (comentário em `rotas.ts`), então uma consulta lenta
  trava as outras enquanto roda.
- O aquecimento de `rotas.ts` pré-carrega `/api/mapa`, mas cada troca de indicador ou
  de recorte ainda paga o custo completo.

## 3. Correção feita (só local, ainda não publicada)

`api/src/hpvision/telas/mapa.ts`: cache da resposta montada, por URL completa (com a
query), com teto de 400 entradas, a mesma régua de `guardado` em `consultas.ts`.

- Tipo: `tsc --noEmit` sem erros.
- Testes: `npm test` na API, 84 de 84 passando (depois de `npm ci`).

**Não publicado na VPS.** A cópia do arquivo para `/opt/hpvision/api/...` e o reinício do
contêiner `api` foram bloqueados pelo classificador de ações de produção. Para publicar
é preciso autorizar esse passo. O plano de publicação está na seção 5.

## 4. O que ainda não foi explicado

O "loop carregando" que você vê pode não ser o `/api/mapa`. Pode ser:
- uma tela que dispara várias chamadas em sequência;
- uma chamada que espera o modelo ou a Íris;
- o carregamento do próprio bundle do frontend na primeira abertura.

Para fechar isso é preciso saber **qual tela** e ver a aba Rede do navegador (nome da
requisição e tempo). Sem isso, o diagnóstico fica incompleto.

## 5. Plano de publicação da correção

1. Copiar `api/src/hpvision/telas/mapa.ts` para a VPS, com cópia do anterior
   (`mapa.ts.anterior-2026-10-29`).
2. Reiniciar só o contêiner `api` (`docker compose -f docker-compose.hostinger.yml restart api`).
3. Medir de novo `/api/mapa` dentro da VPS. Esperado: a primeira chamada ~1 s, as
   seguintes abaixo de 10 ms.
4. Reverter, se preciso, copiando o arquivo `.anterior-2026-10-29` de volta.

## 6. Plano de ampliação (para todos os públicos)

Ordem por impacto, da menor para a maior entrega. Cada fatia pode ser feita e medida sozinha.

**Fatia A — dados e desempenho (antes de expandir)**
1. Publicar a correção do mapa (seção 5).
2. Atualizar o dado de 2026 para o Brasil, não só São Paulo.
3. Retreinar predições e coortes com 2023 a 2025. Hoje param em 2022.
4. Cache no servidor para as rotas de tela que ainda não têm (ver `telas/*.ts`).

**Fatia B — quem chama (equipe municipal e busca ativa)**
5. Lista exportável de quem chamar, por unidade e bairro. Hoje só existe lista de municípios.
6. Campanhas e alertas com dados reais (a base local não tem alerta ativo).

**Fatia C — gestão (estadual e nacional)**
7. Metas por município e por ano, com acompanhamento do progresso.
8. Critérios de risco e métricas do modelo, publicados na metodologia.

**Fatia D — confiança e uso oficial**
9. Termos de uso e privacidade com os campos `[a preencher]` preenchidos.
10. Limite de uso da Íris antes de abrir para mais gente.

**Fatia E — pesquisa e academia**
11. Exportação da série 2014–2025 com metodologia e fontes (`docs/FONTES-DE-DADOS.md`).

**Cada tela deve responder uma pergunta de decisão.** Esse critério vale para toda fatia.

## 7. Dívida técnica que afeta desempenho

- `routes/assistant.ts` (750 linhas) e `routes/auth.ts` misturam regra e HTTP (regra 4 de
  `REGRAS-DE-SOFTWARE.md`).
- `npm test` da API exige `npm ci` antes em máquina nova.
- `docs/PLANO-BACKEND.md` diz que o login pelo Google não tem código de dispositivo, mas o
  código já tem esse fluxo (ver a conversa de hoje). Esse documento precisa ser atualizado.
