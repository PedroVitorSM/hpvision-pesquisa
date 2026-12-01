# 014 — A Íris responde pela API do Claude; o opencode sai

**Data:** 2026-10-23 · **Situação:** aceita (pedido do usuário) · substitui o motor
opencode da decisão 008

## Contexto

A Íris tinha dois motores: o `opencode` headless (um container com modelos
gratuitos de terceiros, que quase nunca tinha provedor autenticado) e o motor
nativo, que monta um resumo com os números da API de dados sem modelo de
linguagem. Na prática ela respondia sempre pelo nativo. O usuário pediu:

> coloque a api do claude pra responder, remova tudo q tem a ver com o opencode
> e de verdade, vamos melhorar a parte interna do sistema, configurar o resend
> pro codigo e deixar ele realmente bem feito

## Decisão

1. **Claude como motor** (`backend/src/claude.ts`): Messages API em streaming,
   sem SDK (como Resend e transcrição), com laço de ferramentas de até 6 voltas.
   Modelos no seletor: Opus 5.5 (padrão, `CLAUDE_MODELO`), Sonnet 5.5, Haiku 5.5.
2. **A Íris consulta a base de verdade** (`backend/src/iris.ts`): 11 ferramentas —
   panorama, busca e ficha de município, ranking, doses, cobertura detalhada,
   risco, predições, coortes, anomalias e fontes. Entradas do modelo são
   validadas como entrada de usuário; respostas grandes (lacuna e risco passam de
   1 MB) são resumidas antes de ir ao modelo. A instrução de sistema herda as
   regras do agente `hpvision` do opencode (as duas séries, faixas, "não medido ≠
   zero").
3. **Motor nativo fica como reserva**: sem `ANTHROPIC_API_KEY`, ou quando o Claude
   falha antes de escrever, a Íris responde com o resumo automático e diz isso.
   Se falhar no meio, a resposta parcial termina com um aviso — nunca emendada.
4. **NDJSON só para quem pede** (`Accept: application/x-ndjson`): texto, etapas
   ("Lendo o panorama · Brasil, 2025"), motor, aviso e erro. Quem não pede (o
   `dist` publicado) recebe texto puro como antes.
5. **Opencode removido**: código, container, variáveis e compose. Arquivos
   guardados em `HPVISION-arquivo/2026-10-23-opencode-removido/`. A coluna
   `conversas.opencode_session_id` fica no banco, sem uso: a imagem de rollback
   da VPS ainda a lê.
6. **Resend**: tempo-limite de 10 s, `Idempotency-Key` por código emitido, erros
   traduzidos no log (chave recusada, domínio não verificado, remetente de teste),
   aviso no painel Sistema quando o remetente é `@resend.dev`, e um botão de
   e-mail de teste que só envia para o próprio administrador.

## Consequências

- Duas chaves passam a existir no `.env`: `ANTHROPIC_API_KEY` e `RESEND_API_KEY`,
  e o `EMAIL_REMETENTE` precisa de domínio verificado na Resend (DEPLOY.md 2.1).
- Sem as chaves, nada quebra: a Íris volta ao resumo automático e os códigos vão
  para o log do servidor — e o painel Sistema mostra os dois em "Atenção".
- O caminho do Claude está coberto por teste com fluxo SSE gravado
  (`backend/test/claude.test.ts`), mas só é verificado de ponta a ponta quando a
  chave real for configurada.
- Custo: cada pergunta faz de 1 a 6 chamadas ao Claude e algumas consultas à API
  de dados, que repassam o IP de quem perguntou (limite de 120/min por IP).

## Alternativas descartadas

- **SDK oficial da Anthropic**: resolveria o SSE, mas o backend não usa SDK para
  nenhum serviço externo; o parser tem 20 linhas e teste.
- **Mandar uma "ficha de dados" fixa na pergunta** (como no opencode): o modelo
  só via o panorama nacional; com ferramentas ele busca o município, o ranking ou
  a UF que a pergunta pede.
