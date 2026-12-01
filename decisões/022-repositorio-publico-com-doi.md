# 022 — Repositório público com DOI (Zenodo)

**Situação:** aceita (30/11/2026)

## Contexto

O grupo quer que o HPVISION possa ser analisado e **citado** por estudiosos.
Para isso o código precisa ser público e ter um DOI, o identificador
permanente que vai na referência de um artigo. O DOI grátis para código vem do
**Zenodo** (CERN): ligado a um repositório público do GitHub, ele guarda uma
cópia congelada de cada versão lançada e dá um DOI a ela.

O repositório atual (`PedroVitorSM/hpvision`, privado) não pode simplesmente
ser aberto. A auditoria de 26/11 achou **nenhuma chave ou senha real**, mas
achou a infra do Murilo (IP da VPS com SSH root, máquina da Hostinger, NAS e
domínios pessoais dele) e prints com o e-mail dele, e isso
está nos **commits antigos**. Não há `LICENSE` nem lista de autores.

Os autores são **Alicya, Caleandra, Éder e Pedro**. O Murilo Rodrigues da Silva
escreveu boa parte do código original (o repositório começou em
`muurxdev/hpvision`).

## Decisão (do Pedro, 30/11)

1. **Repositório público novo, com um commit só, já limpo**, numa
   **organização do GitHub do grupo**, com os quatro como donos. O privado
   continua como está e segue alimentando a Vercel. O público é a versão para
   pesquisa e não precisa estar ligado à Vercel.
2. **Fica de fora** do público: a infra do Murilo (`deploy/` dele,
   `docker-compose.nas/hostinger/vps.yml`, `DEPLOY-HOSTINGER.md`,
   `docs/ONLINE-VPS.md`, trechos de `docs/ESTADO.md`), os prints da raiz, os
   rascunhos de trabalho (`progress.md`, `findings.md`, `task_plan.md`) e as
   pastas internas do Claude (`.superpowers/`, `docs/superpowers/`).
   **Fica**: código, ETL, modelo, documentação e `decisões/` (registro do
   processo), depois de conferidos.
3. **Licenças** (sugestão aceita, ainda dá para trocar antes de publicar):
   **MIT** para o código e **CC-BY 4.0** para dados e textos.
4. **Autores:** Alicya, Caleandra, Éder e Pedro (nomes completos e ordem em
   Consequências). **Murilo como contribuidor**, não como autor.
5. Arquivos novos: `LICENSE`, `LICENSE-DADOS`, `CITATION.cff`, `.zenodo.json`
   e um `README` em português com resumo em inglês.
6. O **banco** vai ao Zenodo como **registro de dados separado**, com DOI
   próprio. O Zenodo só arquiva o código-fonte da versão, não os anexos do
   release.
7. **A Alicya publica** (organização, Zenodo, v1.0, banco), seguindo o guia
   `PUBLICAR.md` que fica na cópia limpa. Nada vai para a internet antes de o
   Pedro conferir a pasta.

## Consequências

- Dois repositórios: mudanças no privado **não** aparecem sozinhas no público.
  Quando houver uma melhoria que valha uma versão nova, ela é levada ao público
  e lançada como v1.1, v2.0 etc., cada uma com seu DOI. Existe também um DOI
  geral que sempre aponta para a última.
- A versão que recebe o DOI fica congelada. Erro em autor ou licença só se
  corrige numa versão nova.
- Com o código aberto fica mais fácil procurar falhas no site. Os segredos de
  produção continuam só na Vercel, e o backend não sobe sem `JWT_SECRET`
  próprio. As contas de administrador de Eder e Alicya, criadas para a
  apresentação, ficam como estão por enquanto.
- Autores, na ordem: Alicya Alecrim da Silva, Caleandra dos Santos Coelho,
  Éder Junior de Matos Silva e Pedro Vitor Santos Melo (Ciência da Computação,
  Universidade de Franca). A cópia limpa se monta com `bash publico/montar.sh <pasta>`, e a publicação
  segue o `PUBLICAR.md` que vai nela.
- **Mudança em 01/12:** em vez da organização, o repositório público fica na
  conta do Pedro, `PedroVitorSM/hpvision-pesquisa`, com o Éder como
  colaborador. Só os dois têm conta no GitHub, então é o Pedro quem liga o
  Zenodo e lança a v1.0.0, seguindo o `PUBLICAR.md`.

## Alternativas descartadas

- **Apagar os arquivos e abrir o atual:** o histórico continua mostrando tudo.
- **Reescrever o histórico do atual:** mexe no que a Vercel usa e não apaga
  cópias que já existam.
- **Repositório na conta de uma pessoa:** mais simples, mas o DOI e o projeto
  ficariam presos a uma conta só.
