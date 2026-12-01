# 020 — Só aplicação web: o app Android sai

**Situação:** aceita (17/11/2026)

## Contexto

O HPVISION tinha duas frentes: o site (landing + plataforma) e um app Android
(`android/`, Kotlin). O APK aponta para `hpvision.lat`, um servidor que não
responde mais, e manter as duas frentes dobra o trabalho. Algumas coisas só
existiam no app: a tela **Doenças**, os **Pontos de contato** e **Pessoas**
(busca ativa com nome, CPF/Cartão SUS e foto).

## Decisão (do Pedro, 17/11)

1. **Só aplicação web.** O app Android sai do projeto: código, página pública
   `/app`, tela `/aplicativo`, rotas do servidor feitas só para ele e textos que
   o citam. O código continua no histórico do git.
2. **Doenças vem para o site**, como tela da plataforma. A API já serve os dados
   (`api/src/hpvision/telas/doencas.ts`).
3. **Pontos de contato vêm para o site**, dentro da *Lista de quem chamar*: a
   agenda de quem atende a vacinação em cada município (nome, cargo, telefone e
   e-mail **profissionais**, nunca de paciente).
   - **Privado:** só **Analista** e **Administrador** veem, adicionam, editam e
     removem. Visualizador (que entra sozinho ao confirmar o e-mail) e
     Pesquisador não veem nem a seção. A trava vale no servidor, não só na tela.
   - O registro de quem fez cada mudança continua.
4. **Pessoas sai**, sem vir para o site. Não temos nenhum CPF (os microdados do
   SI-PNI/RNDS são anônimos e o ETL só guarda somas), a tela começaria vazia e
   guardar dado pessoal de saúde não se justifica no projeto.

## O que fica

- `dispositivos` (verificação de navegador novo no login): é do site também.
- Página **Excluir conta**: serve ao site e à LGPD.
- As migrações antigas (`015`, `021`…): as tabelas ficam no banco, vazias onde
  não forem mais usadas. Apagar tabela exige migração nova e não traz ganho agora.

## Consequências

- Uma frente só para manter e apresentar.
- A plataforma ganha Doenças e a agenda de contatos, que antes só o celular tinha.
- Menos dado sensível: o servidor deixa de aceitar cadastro de pessoas.
- O roteiro de execução está em `PLANO-SO-WEB.md`.
