# Banco de dados do HPVISION

O banco analítico (`hpvision.sqlite`, 576 MB) passa do limite do GitHub e **não
está no git**. Ele está publicado compactado (gzip, 126 MB) no **Zenodo**, com
DOI próprio e licença CC BY 4.0:

- **Banco de dados:** (DOI depois do envio ao Zenodo)

Restaurar:

```bash
# baixe hpvision.sqlite.gz pela página do DOI acima e depois:
mkdir -p data/processed
gunzip -c hpvision.sqlite.gz > data/processed/hpvision.sqlite
```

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
