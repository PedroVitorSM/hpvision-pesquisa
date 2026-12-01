# API de Cobertura Vacinal HPV — São Paulo

Implementação do contrato `api/openapi.yaml`. Serve as **perguntas 1, 2 e 3** do
projeto direto do snapshot `data/processed/hpvision.sqlite` produzido pela Fase 2.

A pergunta 4 (predição) já tem rota e autenticação, e responde `503
MODELO_INDISPONIVEL` até a Fase 4 existir — nunca um número inventado.

---

## Subir

```bash
# 1. O banco precisa existir (não é versionado — é saída derivada)
python3 etl/build_cobertura.py

# 2. API
cd api
npm install
npm start          # http://127.0.0.1:3000/v1
```

Sem build: o Node roda TypeScript direto (type stripping nativo, Node ≥ 24).
`npm run typecheck` roda o `tsc` de verdade; `npm test` roda a suíte.

```bash
npm run dev        # com --watch
npm test           # 30 testes contra o banco real
npm run typecheck
```

Configuração: copie `.env.example` para `.env`. Todos os valores têm padrão
seguro, e o que falta **desliga** a funcionalidade em vez de afrouxá-la.

---

## Dois contratos, um banco

A API serve **dois vocabulários** sobre o mesmo SQLite. Nenhum é tradução do
outro em runtime — cada um consulta a base do jeito que a sua tela precisa.

### `/api` — o que o frontend HPVISION consome

Vocabulário do `frontend/src/types/` (inglês camelCase), filtros da barra
global (`periodo`, `uf`, `municipio`, `faixaEtaria`, `sexo`, `dose`).

| Rota | Devolve |
|---|---|
| `GET /api/dashboard` | `DashboardSummary` |
| `GET /api/cobertura` | `CoverageOverview` — por idade, por sexo, por região |
| `GET /api/municipios` | lista paginada dos 645 |
| `GET /api/municipios/busca` | autocompletar (ignora acento) |
| `GET /api/municipios/{id}` | `MunicipalityDetail` + demografia |
| `GET /api/mapa` | `MapFeatureValue[]` + limiares |
| `GET /api/risco` | distribuição (`null`) + ranking |
| `GET /api/coortes` | `CohortOverview` — o produto da Fase 2 |
| `GET /api/doses` | `DoseOverview` — 1ª dose real, resto `null` |
| `GET /api/dados/fontes` · `/api/dados/qualidade` | proveniência e qualidade medida |
| `GET /api/dados/margem-erro` | `null` até o Gate 2 |
| `GET /api/predicoes` · `/api/modelos/ativo` | série observada, previsão `null` |
| `GET /api/campanhas` · `/unidades` · `/relatorios` · `/cenarios` · `/anomalias` | vazio declarado — sem fonte |

```bash
curl 'localhost:3000/api/cobertura?periodo=2018-2025&uf=SP&sexo=todos&dose=todas'
# → period: "2018 – 2022", e o source explica por que não vai até 2025
```

### `/v1` — o contrato documentado do dado (`openapi.yaml`)

| Método | Rota | Responde |
|---|---|---|
| GET | `/v1/municipios/{codIbge}/cobertura?ano=&sexo=` | pergunta 1 |
| GET | `/v1/cobertura?uf=SP&ano=&sexo=` | pergunta 2 |
| GET | `/v1/municipios/{codIbge}/serie-historica?sexo=` | pergunta 3 (três séries) |
| GET | `/v1/mapa/risco?uf=SP&ano=&sexo=` | GeoJSON dos 645 municípios |
| POST | `/v1/predicoes` | `503` até a Fase 4 |
| GET | `/v1/metadados/fontes` | proveniência |
| GET | `/health` · `/metrics` | operação (também sob `/v1`) |

```bash
curl 'localhost:3000/v1/municipios/3516200/cobertura?ano=2022&sexo=F'
# → cobertura_percentual: 69.57   (o valor validado no Gate 2)
```

## Os filtros são aplicados de verdade

O mock do frontend desloca `dose`/`sexo`/`faixaEtaria` por deltas fixos
(`primeira: +7`, `segunda: -8`) — é placeholder assumido, e o arquivo dele diz
isso. Aqui não tem delta:

| Filtro | Base 2014-2022 | Fora disso |
|---|---|---|
| `faixaEtaria` | 9 a 14 anos | `15-19`, `20-45` → `null` |
| `dose` | 1ª dose | `segunda`, `esquema-completo` → `null` |
| `sexo` | F desde 2014, M desde 2017 | masculino antes de 2017 → `null` |
| `periodo` | 2014 a 2022 | recorta, e `source` diz por quê |
| `uf` | SP | outra UF → `null` |

Toda resposta traz `source` com a ressalva do recorte, e `period` com o
intervalo **real** devolvido — não o pedido.

---

## O que esta API se recusa a fazer

Este projeto já foi mordido quatro vezes por bug que **não dá erro** — devolve
um número plausível e errado. A API é construída contra isso:

**Não devolve zero onde falta dado.** Cobertura masculina antes de 2017 não
existe: o código 94 do TabNet registra outro público nesses anos. A resposta é
`404 DADO_INDISPONIVEL` com o motivo escrito, não `0%`.

**Não trunca cobertura em 100%.** Igarapava aparece com 229,7% porque a dose é
contada onde foi aplicada, não onde a pessoa mora. Truncar esconderia o
problema de denominador que o número denuncia. Junto vai
`qualidade_registro`, para o consumidor decidir o que fazer.

**Não publica margem de erro municipal.** `margem_erro_estimada_pp` é `null`,
e continua `null` até o **Gate 2** ser coletado. A validação que existe é
estadual — nível em que o método é quase exato por construção. Herdar aquele
número para município seria publicar precisão que ninguém mediu.

**Não devolve uma série de "evolução".** Devolve três, nomeadas, porque as três
leituras dão gráficos diferentes e conclusões opostas. E marca as duas censuras:

- à direita (`completa: false`) — a coorte ainda não chegou à idade de referência;
- à esquerda (`anos_de_oportunidade_observados`) — a coorte já tinha passado
  parte da janela 9-14 antes de a vacina existir para ela.

O campo `comparaveis` diz quantos pontos são de fato comparáveis entre si. Na
janela 2014-2022 medindo aos 14 anos, são **quatro** (coortes de 2005 a 2008).
Plotar os 14 pontos como equivalentes produz uma tendência que não existe.

**Não devolve 200 com erro no corpo.** Todo erro é `{ message, code }` com o
status code certo, e nenhuma mensagem carrega detalhe do banco.

---

## Segurança

| Medida | Onde |
|---|---|
| Banco aberto **somente leitura** | `src/db.ts` — a API não escreve nem por injeção |
| Schema conferido na inicialização | `src/db.ts` — banco truncado é recusado, não servido |
| Validação de entrada em todas as rotas | `src/validacao.ts` (Zod) |
| CORS por allowlist, nunca `*` | `src/app.ts` |
| Rate limiting (120/min, `/health` isento) | `src/app.ts` |
| Cabeçalhos de segurança | `helmet` |
| Erro sem detalhe do banco | `src/erros.ts` |
| `/predicoes` falha fechada sem `JWT_SECRET` | `src/rotas/predicoes.ts` — recusa todo token |
| JWT só HS256 (recusa `alg: none`) | `src/rotas/predicoes.ts` |
| Corpo limitado a 16 kB, campo extra rejeitado | `src/app.ts`, `src/validacao.ts` |
| Métrica rotulada pelo template da rota | `src/metricas.ts` — URL crua deixaria encher a memória |

Antes do deploy: TLS terminado no proxy, `HOST=0.0.0.0` só atrás dele,
`JWT_SECRET` forte (`openssl rand -base64 48`) e `/metrics` restrito à rede
interna.

---

## Estrutura

```
src/
  server.ts        sobe o HTTP, desliga limpo
  app.ts           middlewares + montagem das rotas em /v1
  config.ts        ambiente (nenhum segredo com padrão embutido)
  db.ts            SQLite somente leitura + conferência de schema
  dados.ts         todas as consultas (parametrizadas)
  apresentacao.ts  formato de resposta do contrato
  validacao.ts     schemas de entrada
  erros.ts         { erro, codigo } + status codes
  metricas.ts      Prometheus, sem dependência
  fontes.ts        proveniência e metodologia
  rotas/           cobertura · mapa · predicoes · metadados · sistema
hpvision/         camada do contrato do frontend (filtros, consultas, adaptadores)
test/             63 testes contra o banco real
```
