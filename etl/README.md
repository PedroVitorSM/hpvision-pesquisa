# ETL — contrato

Reconstrói a base epidemiológica que `data/processed/hpvision.sqlite` contém.

Escrito em 26/08/2026 por engenharia reversa do próprio snapshot, porque a
pipeline original **não estava no repositório**: `README.md` e `api/README.md`
mandavam rodar `python3 etl/build_cobertura.py`, e o diretório `etl/` não
existia. A base era saída derivada sem meio de regenerar.

---

## Como rodar

```bash
# Prova a TRANSFORMAÇÃO: reconstrói a saída a partir do insumo bruto existente.
python etl/build_cobertura.py --fonte snapshot --saida data/processed/reconstruido.sqlite

# Confere o resultado contra os alvos literais.
python etl/validacao.py data/processed/reconstruido.sqlite

# O que a especificação pede — e que hoje falha por projeto (ver abaixo).
python etl/build_cobertura.py --fonte rede
```

`--saida` é um artefato de build. Se este ETL for adotado, o caminho merece
entrar no `.gitignore`; ele não entrou ainda porque a Fase 1 não autoriza mexer
em arquivo fora de `etl/`.

Requisitos: Python 3 e biblioteca padrão. Nenhuma dependência externa.

---

## O que está provado, e o que não está

O ETL tem duas metades, e elas estão em estados diferentes. Confundi-las é o
erro que este README existe para impedir.

| Metade | Estado | Prova |
|---|---|---|
| **Transformação** — dado bruto → cobertura por coorte | **Reconstruída e provada** | Reproduz as 58.050 linhas de `cobertura` e as 1.290 de `qualidade_registro` com divergência máxima de **0,0 p.p.** |
| **Aquisição** — buscar o dado bruto na fonte | **Bloqueada** | O TabNet de imunizações do DATASUS está fora do ar |

Rodar com `--fonte snapshot` **não é "a partir do zero"** no sentido que a
especificação exige. Ele alimenta a transformação com as tabelas brutas do
snapshot — `municipio`, `populacao`, `doses_municipio_ano`,
`doses_uf_ano_idade` — e nunca lê `cobertura` nem `qualidade_registro`, que são
a saída. Sem essa separação a validação seria circular e passaria sempre.

A base gerada por esse caminho grava `origem_do_insumo = 'SNAPSHOT_EXISTENTE'`
na tabela `procedencia`, para que ninguém a encontre depois achando que veio da
fonte primária.

---

## O numerador nacional (14/09/2026)

O que está abaixo descreve a série **2014–2022**, que é de São Paulo e vem do
TabNet. De 2023 em diante existe outra fonte, outro método e outro alcance —
e desde 14/09/2026 o alcance **varia por ano**.

| ano | extrato | alcance |
|---|---|---|
| 2023, 2024, 2026 | `hpv_sp_*` | São Paulo |
| **2025** | `hpv_br_*` | **o país inteiro** |

Três regras saíram disso, e cada uma existe por um acidente que quase
aconteceu:

1. **`extratos_do_diretorio` deduplica por (ano, mês), com o nacional ganhando
   do estadual.** Deduplicar por nome de arquivo faria `hpv_sp_2025_jan` e
   `hpv_br_2025_jan` entrarem os dois — e o nacional contém o paulista. A mesma
   dose contada duas vezes em São Paulo sairia como cobertura em alta, onde ela
   já passa de 100%.

2. **`filtro_aplicacao` vale por ano, não pela base.** Num ano paulista, agregar
   por município de aplicação mostraria unidades de outros estados com as doses
   que deram em paulistas. Num ano nacional, o mesmo filtro esconderia dose real
   de 26 UFs.

3. **`lacuna_vacinal` só recebe quem o extrato daquele ano alcança.** Município
   com denominador e sem numerador **fica fora da tabela**; não entra com zero.
   Zero seria a afirmação "ninguém se vacinou aqui", que é falsa — o que existe
   é ausência de medida.

O denominador é lido da própria base (`denominador_projetado`), que já o tem
nacional para 2023–2026 desde `expandir_nacional.py`. O caminho antigo
recalculava do cache do Censo — que só tem São Paulo — e **apagava o resto**.

---

## Entrada

| Tabela alvo | Fonte | Estado |
|---|---|---|
| `municipio` | IBGE — `localidades/estados/35/municipios` | **No ar.** Devolve exatamente 645 |
| `populacao` | IBGE — SIDRA, agregado 9514 | **No ar.** Serve idade simples, inclusive 15 a 19 |
| `doses_municipio_ano` | TabNet DATASUS, `HPV4_F` / `HPV4_M`, 1ª dose | **Fora do ar** |
| `doses_uf_ano_idade` | TabNet DATASUS, distribuição etária estadual | **Fora do ar** |

O aviso literal na página oficial de Imunizações:

> Informamos que os dados referentes às coberturas vacinais e doses aplicadas
> estão em fase de revisão, com intuído de corrigir possíveis inconsistências na
> integração dos dados capturados pelos sistemas de origem.

Nenhum `.def` de PNI responde. O CGI está de pé; a base é que foi retirada.

---

## Saída

Oito objetos. **Dois deles são `VIEW`, não tabela** — vale dizer porque a
especificação os lista junto das tabelas, com contagem de linhas, e quem ler
aquela lista vai tentar materializá-los:

| Objeto | Tipo | Linhas |
|---|---|---|
| `municipio` | tabela | 645 |
| `populacao` | tabela | 69.660 |
| `doses_municipio_ano` | tabela | 11.610 |
| `doses_uf_ano_idade` | tabela | 108 |
| `cobertura` | tabela | 58.050 |
| `qualidade_registro` | tabela | 1.290 |
| `cobertura_9_14` | **view** | 9.675 |
| `ranking_vacinacao` | **view** | 8.511 |

Serem views é o que garante que a soma por município nunca divirja da linha por
coorte: não existem duas cópias do número.

---

## O método, em três passos

O snapshot nomeia o método na coluna `metodo_calculo`:
`ALOCACAO_PROPORCAO_ESTADUAL_1A_DOSE`. Desdobrado:

**1. Alocar.** O TabNet publica doses por município e ano, sem idade. A idade
vem da distribuição etária do estado:

```
alocado(mun, ano, sexo, idade) = quantidade(mun, ano) × proporcao(SP, ano, idade)
```

É uma imputação, e é a maior fonte de incerteza da base: assume que um
município do interior reparte doses entre 9 e 14 anos como a capital.

**2. Acumular por coorte.** A cobertura da coorte no ano R é tudo que ela
recebeu desde que entrou no programa, não a dose daquele ano:

```
doses(mun, R, N, sexo) = Σ alocado(mun, y, sexo, y−N)
                         y de inicio(sexo) até R, com 9 ≤ y−N ≤ 14
```

**3. Dividir pelo denominador do ano de referência**, não pelo da coorte ao
nascer.

### Como o passo 2 foi descoberto

A razão entre a soma alocada e a quantidade municipal é **constante** apenas em
2014-F e 2017-M — os primeiros anos de cada programa, quando ainda não há o que
acumular. Em todo ano posterior ela varia por município, porque cada um
acumulou história diferente. Foi esse contraste que revelou a acumulação.

---

## Decisões da pipeline original, reproduzidas de propósito

- **Programa masculino começa em 2017.** A base bruta tem 223 linhas de
  `HPV4_M` anteriores, somando 12.062 doses, e a pipeline **as descarta**.
  Confirmado porque `doses_registradas` só fecha quando a soma masculina começa
  em 2017. Registro anterior ao programa é ruído de digitação.
- **Cobertura acima de 100% é preservada.** 1.043 linhas de `cobertura_9_14`
  passam de 100%, com máximo de 236,7%. Truncar apagaria o achado que sustenta
  o produto.
- **`ranking_vacinacao` exclui `ENTRADA_DE_FORA`.** Comparar quem infla o
  numerador com quem não infla produziria um ranking de qualidade de cadastro,
  não de vacinação.

## Convenções nossas, que o snapshot não determina

Uma coisa não é recuperável do dado e foi escolhida aqui. Quem estender a base
precisa saber:

1. **O limiar é `> 1.1`, não `>= 1.1`.** A maior razão `SEM_EVIDENCIA` é 1,0995
   e a menor `ENTRADA_DE_FORA` é 1,1002; nenhuma linha vale exatamente 1,1.
   Nesta base as duas formas dão o mesmo resultado — numa base futura, não.

## O denominador de 2014 a 2021 (método recuperado)

Este README dizia que o método de `ESTIMATIVA_INTERPOLADA_CENSO2010_2022` não
estava registrado. Ele foi reconstruído e conferido:

```
pop(mun, ano, sexo, idade) = total(mun, ano) × fatia(mun, ano, sexo, idade)
```

- `total`: estimativa anual do IBGE para o município inteiro (SIDRA 6579).
- `fatia`: proporção daquele sexo e idade no município, interpolada em linha
  reta entre o Censo 2010 e o Censo 2022.

Em 18/09/2026 o cálculo nacional reproduziu as 61.920 populações paulistas com
diferença zero (`fontes/nacional.py`). Exemplo: meninos de 9 anos em
Adamantina, 2017 → 35.139 × 0,557% = 195,69, o valor da base. Detalhes no
cabeçalho de `fontes/ibge.py`. O script que fez esse cálculo
(`nosso/etl/build_populacao_nacional.py`) ficou fora do repositório, então o
denominador histórico continua vindo da base gravada.

---

## Estrutura

```
etl/
  README.md              este contrato
  build_cobertura.py     ponto de entrada, idempotente
  fontes/
    ibge.py              municípios e população (no ar, verificado)
    tabnet.py            doses (fora do ar; levanta FonteIndisponivel)
    snapshot.py          insumo bruto do snapshot; NUNCA lê a saída
  transformacoes/
    coorte.py            alocação e acumulação por coorte de nascimento
    cobertura.py         a tabela `cobertura` e as duas views
    qualidade.py         `qualidade_registro` e a razão de registro
  validacao.py           as asserções de aceite
```

`fontes/snapshot.py` não estava previsto na especificação. Foi acrescentado
porque sem ele não há como separar "a transformação está errada" de "a fonte
não responde" — e essas duas falhas exigem respostas opostas.
