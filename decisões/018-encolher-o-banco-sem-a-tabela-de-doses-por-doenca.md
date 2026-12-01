# 018 — Encolher o banco: trocar `doses_doenca_ano` por resumos

**Situação:** aceita (16/11/2026)

## Contexto

A API de dados não consegue ficar no ar de graça: o `hpvision.sqlite` tem
1,9 GB, e a AWS (017) não deu certo. Medindo página por página do arquivo:

| Tabela | Tamanho | % |
|---|---|---|
| `doses_doenca_ano` (14 milhões de linhas: doença × vacina × município × faixa × sexo × dose) | 1.343 MB (642 de dados + 700 de índices) | 71% |
| todo o resto (HPV: cobertura, lacuna, população, estabelecimentos…) | ~554 MB | 29% |

`doses_doenca_ano` só é lida pela tela **Doenças**, e só quando a pessoa
escolhe **um município**: Brasil e UF já leem os resumos `dda_ano`, `dda_uf` e
`dda_mun`. A tela de um município mostra quatro somas separadas (por faixa,
sexo, dose e vacina), nunca o cruzamento delas, então guardar todas as
combinações é desperdício.

## Decisão

1. Nova tabela de resumo **`dda_mun_dim`**: `(doenca, ano, cod_ibge, dim,
   valor, doses)`, `dim` ∈ `faixa | sexo | dose | sigla`, chave primária nessas
   cinco colunas e `WITHOUT ROWID` (a chave já é o índice).
2. `doses_doenca_ano` vira tabela **de passagem** do ETL: `gravar()` monta os
   resumos e depois a apaga e compacta o arquivo (`VACUUM`).
3. A API (`telas/doencas.ts`) lê **só** os resumos. Os caminhos de reserva
   que liam a tabela grande saem.
4. O banco atual é encolhido sem baixar nada de novo
   (`pni_agregado.py --encolher`). O de 1,9 GB fica guardado fora do git como
   cópia.

## Consequências

- A tela Doenças continua igual para quem usa, inclusive por município.
- O HPV, a Nira e o modelo não mudam (nenhum lê essa tabela).
- O banco caiu de 1.897 MB para **576 MB** (16/11, `dda_mun_dim` com 1.223.527 linhas). Conferido contra o original: São Paulo, Rio e Acrelândia, todas as doenças e dimensões, zero diferenças; `dda_ano/uf/mun` iguais; `integrity_check` ok.
- Perde-se a possibilidade de cruzar dimensões numa consulta nova (ex.:
  faixa × dose no mesmo município). Se um dia for preciso, o ETL refaz a
  tabela a partir dos `agg_*.csv.gz`.

## Alternativas descartadas

- **Apagar a tabela sem resumo:** a tela perderia o detalhe por município.
- **Supabase/Neon (Postgres):** limite grátis de 500 MB, não roda a API e
  exigiria reescrever as consultas da API para Postgres.
