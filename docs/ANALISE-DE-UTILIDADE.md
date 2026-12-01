# Análise de utilidade do HPVISION

Data: 2026-10-29. Base: dados que o próprio sistema mostra hoje (painel 2025, Brasil) e o
código das telas. Não é pesquisa com usuários.

## 1. O que o sistema entrega hoje

Com os dados atuais (2025, Brasil, 5.570 municípios):

- **Quanto falta vacinar:** 3.965.609 pessoas de 9 a 14 anos (intervalo de 2,5 a 5,5 milhões).
- **Esquema completo:** 50,1% (5.589.877 de 11.158.073 que iniciaram).
- **Municípios por risco:** 1.109 baixo, 2.288 moderado, 1.282 elevado (ou crítico) e 344 críticos.
- **Municípios abaixo da referência:** 3.914 dos 5.570.

Isso responde a uma pergunta real de gestão: **onde está a lacuna e quanto ela pesa**.

## 2. Para quem é útil e para quem não é

| Quem | Serve? | Por quê |
|---|---|---|
| Gestor estadual ou nacional de imunização | Sim, parcialmente | Vê a lacuna por município e por coorte. Falta o dado de 2026 em todo o país. |
| Equipe de município (sala de vacina, busca ativa) | Pouco hoje | Precisa de uma lista de quem chamar, por bairro ou unidade. A lista de municípios existe, a de pessoas não. |
| Pesquisador ou academia | Sim | Série 2014–2025 e metodologia documentada. |
| Você, dono do projeto, sem contexto | Não, ainda | Não há uma decisão clara a tomar em cada tela. O painel mostra números, não diz o que fazer. |

## 3. O que falta para ser útil de verdade

### Dados
1. **2026 só existe para São Paulo.** Sem o Brasil em 2026, o painel fica com um ano de atraso.
2. **Predições param em 2022** (e coortes também). O modelo não foi retreinado com 2023–2025.
3. **Doses sem faixa etária no esquema vacinal.** Não dá para dizer quem falta por idade exata.
4. **Abandono entre a 1ª e a 2ª dose é nulo** mesmo com as duas doses preenchidas: o cálculo não fecha.
5. **Sem dado socioeconômico nas fichas de município**, que é o que explica por que uma cidade está atrás.

### Ação (o que faz o número virar trabalho)
6. **Lista nominal ou por unidade** de quem está atrasado, exportável para a equipe.
7. **Campanhas e alertas vazios.** A base local não tem nenhum alerta ativo, e as campanhas estão encerradas. Sem isso, a tela de ação não mostra nada.
8. **Metas por município e por ano**, para medir se a ação funcionou.

### Confiança
9. **Critérios de risco e métricas do modelo ainda indisponíveis** (pendência científica registrada em `MELHORIAS.md`).
10. **Termos de uso e privacidade com campos em branco** (`[a preencher]`). Isso impede o uso oficial.

### Uso
11. **Cada tela precisa responder uma pergunta.** Exemplo: "Qual município priorizar esta semana?". Hoje a maioria só exibe indicadores.
12. **A Íris precisa de motor configurado e de limite de uso** antes de ser oferecida a mais gente, porque cada pergunta custa tokens.

## 4. Veredito

O sistema é útil como **painel de diagnóstico** para quem já sabe o que procura: mostra onde
está a lacuna e quanto pesa. Ainda não é útil como **ferramenta de decisão ou de ação**,
porque faltam os itens 6, 7 e 8, e porque os dados de 2026 e as predições estão desatualizados
(itens 1 e 2).

A ordem que mais muda a utilidade:
1. Atualizar o dado e o modelo (itens 1 e 2).
2. Criar a lista de quem chamar (item 6).
3. Fazer cada tela responder a uma pergunta de decisão (item 11).
4. Fechar os termos e a metodologia (itens 9 e 10).
