# Banco de dados do HPVISION

O banco analítico (`hpvision.sqlite`, 576 MB) passa do limite do GitHub e **não
está no git**. Ele está publicado compactado (gzip, 126 MB) no **Zenodo**, com
DOI próprio e licença CC BY 4.0:

- **Banco de dados:** [10.5281/zenodo.24983850](https://doi.org/10.5281/zenodo.24983850) (sempre a versão mais recente; a 1.0.0 é [10.5281/zenodo.24983851](https://doi.org/10.5281/zenodo.24983851))

Restaurar:

```bash
# baixe hpvision.sqlite.gz pela página do DOI acima e depois:
mkdir -p data/processed
gunzip -c hpvision.sqlite.gz > data/processed/hpvision.sqlite
```

Para conferir o download da versão 1.0.0, o SHA-256 do `hpvision.sqlite.gz` é
`8069f241ebc6bad9e29d6574a20273f3301822c2d6fc3778aa817d22cf13ea6b`
(`sha256sum hpvision.sqlite.gz`).

O banco só tem **números agregados** (por município, ano, sexo, idade e dose) e
o cadastro público de estabelecimentos do CNES (nome, endereço e localização).
Na versão do Zenodo, o e-mail e o telefone dos estabelecimentos vêm vazios:
quem precisar deles encontra no próprio CNES. Não tem dado de paciente: nem
nome, nem CPF, nem Cartão SUS. A série vai de 2014 a 2026, com 2026 até setembro.

Desde 16/11/2026 o banco não traz a tabela `doses_doenca_ano` (14 milhões de
linhas): as outras doenças vêm dos resumos `dda_*`
([decisão 018](../decisões/018-encolher-o-banco-sem-a-tabela-de-doses-por-doenca.md)).

Para montar o banco do zero a partir das fontes públicas, veja `etl/README.md`.

Depois: `bash hpvision.sh ligar` (Linux/Mac) ou `subir-hpvision.ps1` (Windows).
Segredos (`.env`) não vão no git: copie `.env.example`.
