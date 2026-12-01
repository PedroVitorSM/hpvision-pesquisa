# 013 — Telas internas no estilo CREMAC, Assistente no estilo Kchat

**Data:** 2026-10-22 · **Situação:** aceita (pedido do usuário) · **Revista no mesmo dia:** sem verde

> **Revisão (2026-10-22, fim da tarde):** o usuário pediu "remova essa cor verde,
> negócio feio" e "no topo não precisa do nome junto a logo, só a logo". O
> verde-lima de acento (`--hpv-destaque`) virou o azul-marinho da marca (`#35577f`
> no claro, `#9fb6d6` no escuro) e a Íris trocou o verde escuro do Kchat pelo
> azul-marinho `--hpv-brand-900`, com acento azul-claro; o layout do Kchat
> continua. No topo da barra lateral, do cabeçalho do celular e do menu da Íris
> fica só o símbolo. As cores de dado não mudaram — inclusive as séries
> categóricas 3 e 6 e o `--hpv-status-good`, que são verdes por significado.

## Contexto

A decisão [012](012-reconstruir-o-fonte-do-frontend.md) manda reconstruir o
frontend reproduzindo o site como ele está, inclusive no visual ("fidelidade
antes de melhoria"). Em 2026-10-22, com a fundação e os componentes prontos e as
telas ainda por fazer, o usuário pediu um redesenho de verdade:

> nas telas internas, eu quero q vc veja esse crm e coloque todo esse design la
> dentro, no pos login e pra nossa IA deve ser nesse design

As duas referências:

- **CREMAC — CRM Dashboard** (dribbble.com/shots/26660067): fundo cinza-claro;
  menu lateral claro com logo, busca com ⌘K, seções em versalete ("Main menu",
  "Additional"), item ativo em pílula preta e o usuário no pé; cabeçalho com
  título grande, seletor de período e botão preto de exportar; cartões brancos
  de borda fina com selo de variação (↑ verde, ↓ vermelho), valor grande,
  "valor do mês anterior" e "Ver detalhes →" no pé; gráfico de área em
  verde-lima com degradê, rosca e medidor em verde/amarelo; tabela com posição
  numerada.
- **Kchat — AI Chat Bot** (dribbble.com/shots/25291046): escuro, verde, com
  painéis de vidro; três colunas — conversas agrupadas por dia com busca, o
  chat ao centro com balões de vidro e a caixa de texto (anexo, microfone,
  enviar), e um painel de contexto à direita.

## Decisão

1. **Visual das telas pós-login segue o CREMAC.** O Assistente e o histórico
   dele seguem o Kchat. Login, criar conta, recuperar acesso, verificar e-mail e
   navegador **não mudam**: continuam com o cartão central do aura.
2. **O `dist` continua sendo o gabarito de conteúdo**: textos, dados, chamadas à
   API, estados (erro → carregando → vazio → conteúdo) e comportamento. Muda a
   forma, não o que a tela diz nem de onde tira.
3. **Sem dado inventado, também no layout novo.** O CREMAC põe "mês anterior" e
   "Ver detalhes →" em todo cartão; aqui eles só aparecem quando a API já devolve
   a comparação ou quando existe uma rota de detalhe. Nunca se fabrica um valor
   anterior para preencher o espaço.
4. **Cor — a Regra da Tinta Única passa a ser neutra.** Do CREMAC entram os
   neutros: plano cinza, cartão branco de borda 1px, pílula preta no item ativo,
   botão primário preto. **Um** verde-lima entra como acento de dado: a série
   principal, o preenchimento de área e o medidor. **Ficam como estão**:
   `series-2…8`, a escala do mapa e as cores de risco e status — são as
   validadas para daltonismo e carregam significado. Verde contra amarelo de
   luminância parecida falha para deuteranopia, por isso a rosca e os gráficos
   de várias séries não usam o par verde/amarelo do CREMAC.
5. **Tema escuro continua existindo.** O CREMAC só mostra o claro; todo token
   novo ganha valor escuro. O Kchat é escuro por natureza e o Assistente usa o
   verde escuro dele nos dois temas.
6. **Menu (decisão 011):** o abre/fecha sai do clique na logo e vai para o ícone
   ao lado dela, como no CREMAC. O balão "Clique aqui", que ensinava a clicar na
   logo, sai junto.
7. **A camada `redesenho.css` (aura) fica só nas telas de acesso.** As regras
   globais dela para menu, cartão, títulos e grade de fundo brigariam com o
   CREMAC e saem; o CREMAC entra como tokens em `tokens.css` e nas classes dos
   componentes, sem outra camada por cima.

### Tela pronta (substitui o item 5 da 012)

- mesmas chamadas à API e mesmos textos do chunk da tela no `dist`;
- visual CREMAC (ou Kchat, no Assistente) no computador e no celular, tema
  claro e escuro;
- nenhum erro no console;
- `npm run typecheck` e `npm test` passando.

**Não vale mais** comparar o visual com o site da :3001 nem com os 148 prints de
`frontend/reconstrucao/referencia/` — eles servem para conferir conteúdo e
estados, não aparência.

## Consequências

- A troca do site (Fase 4 do plano) passa a ser também a estreia do visual
  novo.
- O `DESIGN.md` descreve o visual antigo (marinho, Bodoni); ele é atualizado
  quando o shell e o Dashboard novos estiverem aprovados.
- Cada tela é feita uma vez só, já no estilo novo — não há reconstrução fiel
  seguida de redesenho.

## Alternativas descartadas

- **Reconstruir fiel primeiro e redesenhar depois.** Faria cada tela duas vezes.
- **Adotar a paleta inteira do CREMAC (verde e amarelo em todo gráfico).** Quebra
  a leitura sob daltonismo e o significado das cores de risco e do mapa.
- **Aplicar o CREMAC como outra camada de CSS por cima, como foi o aura.**
  Seletores globais por cima de seletores globais; a próxima mudança vira caça
  a especificidade.
