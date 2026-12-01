# Nira · Pesquisa profunda

Implementada em 05/11/2026 (backend `src/niraPesquisa.ts`, rota `POST /api/assistente/perguntar` com `pesquisaProfunda: true`; o botão "Pesquisa profunda" do chat do site já existia e agora dispara o fluxo completo). O app usa o mesmo endpoint pelo gateway do backend.

## Fluxo
1. **Planejar:** o motor devolve até 4 subperguntas e até 3 consultas em inglês para o PubMed (sem plano válido, usa a pergunta e consultas de reserva por palavra-chave).
2. **Base curada:** busca por subpergunta em `nira_documentos`/`nira_trechos`.
3. **Literatura:** PubMed (MEDLINE) pelo Europe PMC, sem chave, só artigos com resumo, 2015 em diante, até 8.
4. **Relatório:** o motor escreve (Resumo, O que as fontes dizem, O que os dados do HPVISION mostram, Limites) citando [n] e usando as ferramentas de dados do HPVISION.
5. **Fontes:** a lista final é montada pelo servidor com o que foi recuperado (o modelo não escreve referências). Sai mesmo se o relatório ficar incompleto.

Eventos de progresso (`etapa`) já aparecem no chat: planejando, consultando a base, buscando literatura, N artigos lidos, escrevendo o relatório, leituras de dados.

## Limites
- 5 pesquisas profundas por dia por pessoa (configuração `limite_pesquisas_profundas_dia`); administrador sem teto. Resposta 429 `limite-pesquisa-profunda`.
- Tempo: o motor NVIDIA (mistral-large) é lento (8 a 16 tokens/s). Uma pesquisa leva de 1 a 4 minutos; cada volta do motor tem teto de 300 s (plano: 120 s).
- Do artigo só o **resumo** é lido; o relatório avisa. Não há busca na web aberta.
- A base curada tem 3 documentos; para mais profundidade, ampliar `nira_documentos` (marcar "aguardando revisão").

## Aplicativo
Mesmo endpoint e mesmos eventos NDJSON (`etapa`, `texto`, `erro`, `gravado`). No celular, mostrar o progresso e permitir sair e voltar: o resultado fica na conversa (`mensagens`, marcada `pesquisa_profunda`).
