# Como publicar uma versão do HPVISION (com DOI)

Guia para quem mantém o repositório. A primeira vez leva uns 30 minutos.
Depois, cada versão nova leva 5.

**Antes de tudo:** os **arquivos** da versão que recebe DOI ficam
**congelados para sempre** no Zenodo, e o registro não pode ser apagado.
Confira nomes, licença e README antes do passo 2. A ficha do registro (nomes,
descrição) ainda pode ser corrigida no Zenodo pelo botão **Edit**; já um erro
no código ou no README só se corrige numa versão nova (v1.0.1).

---

## Primeira vez

O repositório público é
[`PedroVitorSM/hpvision-pesquisa`](https://github.com/PedroVitorSM/hpvision-pesquisa)
e já tem o código. Os passos 1 e 2 são feitos pelo dono da conta (Pedro),
porque o Zenodo entra com a conta do GitHub dona do repositório.

### 1. Ligar o Zenodo

1. zenodo.org → **Log in** → **Log in with GitHub**, com a conta `PedroVitorSM`.
2. No Zenodo: menu da conta (canto superior direito) → **GitHub** →
   **Sync now** → ligue o botão ao lado de `PedroVitorSM/hpvision-pesquisa`.

### 2. Lançar a versão 1.0.0 (é aqui que nasce o DOI)

Antes: se o lançamento não for em 01/12/2026, troque `date-released` no
`CITATION.cff` pela data do dia (formato `AAAA-MM-DD`), faça commit e push.

1. No GitHub: **Releases** → **Draft a new release**.
2. **Tag:** `v1.0.0` (criar nova). **Título:** `HPVISION 1.0.0`.
3. Descrição curta (o que é e o que tem nesta versão) → **Publish release**.
4. Em alguns minutos o Zenodo cria o registro. Ele aparece em zenodo.org →
   **GitHub**, com o selo do DOI.

O Zenodo dá **dois** DOIs:
- um **desta versão** (v1.0.0);
- um **geral** ("Cite all versions"), que sempre aponta para a mais recente.
  **É esse que vai no README** e que os outros devem citar.

### 3. Publicar o banco de dados (DOI próprio)

O Zenodo guarda só o código da versão. O banco vai num registro separado.

1. Gere o `hpvision.sqlite.gz` (126 MB) a partir de uma **cópia** do banco,
   com o e-mail e o telefone dos estabelecimentos esvaziados:
   ```bash
   cp data/processed/hpvision.sqlite hpvision.sqlite
   sqlite3 hpvision.sqlite "UPDATE estabelecimento SET email=NULL, telefone=NULL; UPDATE unidade_cadastro SET telefone=NULL; VACUUM;"
   gzip hpvision.sqlite
   ```
2. zenodo.org → **New upload**.
3. Arraste o `hpvision.sqlite.gz`.
4. Preencha:
   - **Resource type:** Dataset
   - **Title:** `HPVISION: banco analítico da cobertura vacinal contra o HPV nos municípios brasileiros (2014–2026)`
   - **Creators:** os mesmos autores, na mesma ordem
   - **Description:** o que tem no banco (números agregados por município,
     ano, sexo, idade e dose, de 2014 a 2026, com 2026 até setembro; cadastro
     público do CNES, sem e-mail e telefone dos estabelecimentos; nenhum
     dado de paciente)
     e as fontes (OpenDataSUS, TabNet/DATASUS, IBGE, CNES)
   - **License:** Creative Commons Attribution 4.0 International
   - **Related works:** `Is supplement to` + o DOI **geral** do software (passo 2),
     tipo Software
5. **Publish**.

### 4. Pôr os DOIs no README

Troque no `README.md` (seções do topo e "Como citar") e em
`data/LEIA-ME-BANCOS.md` os textos "(DOI depois ...)" pelos links
`https://doi.org/...`. No `CITATION.cff`, acrescente uma linha
`doi: 10.5281/zenodo.XXXXXXX` (o DOI geral), para o botão "Cite this
repository" mostrar o DOI. Faça commit e push. Isso **não** precisa de versão
nova.

Selo para o topo do README (o Zenodo mostra o código pronto na página do
registro, em **Markdown**):

```markdown
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.XXXXXXX.svg)](https://doi.org/10.5281/zenodo.XXXXXXX)
```

---

## Versões seguintes

1. Leve as mudanças para o repositório público e atualize `version` no
   `CITATION.cff` e no `.zenodo.json`, e `date-released` no `CITATION.cff`.
2. Commit e push.
3. GitHub → **Releases** → nova tag (`v1.1.0` para novidade, `v1.0.1` para
   correção).
4. O Zenodo cria o DOI da versão sozinho. O DOI geral passa a apontar para ela.

## Se algo der errado

- **Nome errado numa versão publicada:** corrija na ficha do Zenodo (**Edit**)
  e também no `CITATION.cff` e no `.zenodo.json`, para a próxima versão já sair
  certa.
- **Licença ou README errados:** corrija os arquivos e lance `v1.0.1`. A versão
  errada continua no Zenodo, mas a geral passa a ser a certa.
- **O Zenodo não criou o registro:** confira se o botão do passo 1 está ligado
  **antes** de publicar o release. Se não estava, ligue e publique um release
  novo (`v1.0.1`).
- **O `.zenodo.json` tem erro:** o Zenodo recusa o release e mostra o motivo na
  página **GitHub** do Zenodo. Corrija e publique um release novo.
