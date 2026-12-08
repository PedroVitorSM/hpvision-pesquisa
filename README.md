# HPVISION

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24983024.svg)](https://doi.org/10.5281/zenodo.24983024)

**Monitoramento da cobertura vacinal contra o HPV nos municípios brasileiros.**

HPVISION é uma plataforma web aberta que mostra, para cada município do Brasil e
de 2014 a 2026 (2026 até setembro), onde a cobertura da vacina contra o HPV está, onde está caindo,
quantas pessoas de 9 a 14 anos ainda faltam vacinar, qual o risco de cada
município e qual a previsão para os próximos anos. Tudo é calculado a partir de
**dados públicos** do SUS e do IBGE.

- **Demonstração:** https://hpvision.vercel.app
- **DOI:** (aparece aqui depois da v1.0.0, ver `PUBLICAR.md`)
- **Licenças:** código em MIT (`LICENSE`); dados e textos em CC BY 4.0 (`LICENSE-DADOS.md`)

> **English summary.** HPVISION is an open web platform to monitor HPV
> vaccination coverage in Brazilian municipalities (2014–2026, with 2026 up to September). Built on public
> data (SI-PNI/RNDS via OpenDataSUS, TabNet/DATASUS, IBGE and CNES), it shows
> current coverage, where it is falling, how many 9–14-year-olds are still
> unvaccinated, a risk classification and coverage forecasts for each
> municipality. This repository holds the platform code (React + Express), the
> ETL that builds the analytical SQLite database, the forecasting model
> (Python) and the project's decision records (in Portuguese, `decisões/`).
> The database itself is published separately on Zenodo. Code: MIT. Data and
> texts: CC BY 4.0.

## Para quem é

- **Gestores e equipes de saúde**, que precisam saber onde agir primeiro.
- **Pesquisadores e estudantes**, que podem conferir cada número, refazer as
  contas e reaproveitar o banco e o código.

## De onde vêm os dados

| Base | Uso |
|---|---|
| Doses aplicadas do PNI (microdado SI-PNI/RNDS), OpenDataSUS | Doses e pessoas vacinadas de 2023 em diante |
| TabNet DATASUS, Imunizações | Série histórica de doses até 2022 |
| IBGE SIDRA (tabelas 9514, 4714 e 6579) | População por idade e sexo (o denominador) |
| IBGE, API de malhas v3 | Contorno dos municípios no mapa |
| CNES | Unidades de saúde que aplicam a vacina |

O link exato de cada base e o caminho para reproduzir cada número de cada tela
estão em [`docs/FONTES-DE-DADOS.md`](docs/FONTES-DE-DADOS.md).

**Denominador (população):** cada período tem uma fonte, e cada linha da
tabela `populacao` traz o rótulo da que foi usada (coluna `fonte`):

| Anos | Como é calculado | Rótulo |
|---|---|---|
| 2014–2021 | Estimativa: total anual do município pela projeção do IBGE (SIDRA 6579), com a fatia de sexo e idade interpolada entre os Censos de 2010 e 2022 | `ESTIMATIVA_INTERPOLADA_CENSO2010_2022` |
| 2022 | Contagem direta do Censo (SIDRA 9514) | `CENSO_2022` |
| 2023–2026 | Estimativa por envelhecimento de coorte do Censo 2022 (quem tinha 9 anos em 2022 tem 13 em 2026), porque não há censo depois de 2022 | `ESTIMATIVA_COORTE_CENSO2022` |

O método de 2023 em diante está explicado em `etl/estender_serie.py` e
`etl/fontes/ibge.py`.

**Uma regra dos dados:** quando um número não existe, o sistema mostra vazio
(`null`) com o motivo, nunca `0` nem um número emprestado de outro recorte.
Cobertura acima de 100% não é cortada. Ela indica vacina aplicada em quem
mora em outro município ou população estimada abaixo da real.

## Como o sistema funciona

São quatro serviços, cada um num container do Docker:

| Serviço | Endereço | O que faz |
|---|---|---|
| `backend` | localhost:3001 | Entrega o site e cuida de login, contas, alertas e da assistente Nira |
| `api` | interna (:3000) | Responde os dados de cobertura, lidos do banco SQLite |
| `modelo` | interno | Calcula as previsões de cobertura (Python) |
| `postgres` | interno | Guarda contas, sessões e alertas |

O navegador abre o site pela porta 3001. Quando uma tela precisa de números, o
`backend` repassa o pedido para a `api`, que lê o banco e devolve o resultado.

## O que tem em cada pasta

| Pasta | Conteúdo |
|---|---|
| `api/` | A API de dados: cobertura, lacuna, risco, mapa etc. Rotas em `api/README.md` |
| `backend/` | Login, contas, alertas, administração e a Nira. `migrations/` cria as tabelas |
| `frontend/` | O site (React + Vite). A página pública fica em `frontend/landing/` |
| `modelo/` | O serviço de previsão |
| `etl/` | Os scripts que montam o banco a partir do OpenDataSUS, TabNet e IBGE |
| `data/` | Onde o banco fica depois de baixado (`data/processed/`); ver `data/LEIA-ME-BANCOS.md` |
| `deploy/` | Receitas para hospedar a API (`huggingface/` também serve ao Render; `aws/`) |
| `docs/` | Documentação técnica: fontes, regras, prioridade de chamada, Nira |
| `decisões/` | Registro das decisões do projeto, na ordem em que foram tomadas |

## Como rodar no seu computador

Precisa do **Docker** (com Compose).

1. **Baixe o banco** (126 MB compactado) do registro de dados no Zenodo (link
   na seção "Como citar") e descompacte em `data/processed/hpvision.sqlite`.
   Detalhes em [`data/LEIA-ME-BANCOS.md`](data/LEIA-ME-BANCOS.md).
2. **Copie** `.env.example` para `.env`. Os valores padrão servem para uso local.
3. **Ligue:**
   - Linux/Mac: `bash hpvision.sh ligar` (também tem `desligar`, `status`, `logs`).
   - Windows: abra o Docker Desktop, clique com o botão direito em
     `subir-hpvision.ps1` e escolha "Executar com o PowerShell".
4. Abra **http://localhost:3001** e entre com a conta local
   `dev@hpvision.test` / `hpvision-local-2026`.

Sem `RESEND_API_KEY` no `.env`, os códigos que iriam por e-mail aparecem no log
(`bash hpvision.sh logs backend`, procure "código de"). A assistente **Nira** só responde
com `NVIDIA_API_KEY` no `.env`; sem ela, o resto do sistema funciona normalmente.

Testes: `npm test` dentro de `frontend/`, `backend/` e `api/`. Os do `backend/`
precisam de um Postgres no ar (`DATABASE_URL`).

## Como citar

Use o botão **"Cite this repository"** no GitHub (ele lê o `CITATION.cff`) ou o
DOI do Zenodo:

- **Software:** [10.5281/zenodo.24983024](https://doi.org/10.5281/zenodo.24983024) (sempre a versão mais recente; a v1.0.0 é [10.5281/zenodo.24983025](https://doi.org/10.5281/zenodo.24983025))
- **Banco de dados:** [10.5281/zenodo.24983850](https://doi.org/10.5281/zenodo.24983850) (sempre a versão mais recente; a 1.0.0 é [10.5281/zenodo.24983851](https://doi.org/10.5281/zenodo.24983851))

## Autores

- Alicya Alecrim da Silva
- Caleandra dos Santos Coelho
- Éder Junior de Matos Silva
- Pedro Vitor Santos Melo

Ciência da Computação, Universidade de Franca (Unifran)

## Contribuições

- **Murilo Rodrigues da Silva**: código original da plataforma.
