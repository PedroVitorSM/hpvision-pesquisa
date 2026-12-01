# Prioridade de chamada (Quem chamar)

Regra aplicada em `frontend/src/features/municipalities/quemChamar.ts` (`prioridadeDaLinha`).

| Prioridade | Quando |
|---|---|
| Alta | faltam 10.000 pessoas ou mais e a cobertura está abaixo da meta |
| Média | faltam 1.000 a 9.999 pessoas e a cobertura está abaixo da meta |
| Baixa | cobertura na meta, ou sem dado de cobertura ou de faltantes |

A meta é a gravada pelo administrador para o município e o ano; sem registro, vale 90%.

Os limites (10.000 e 1.000) são um padrão inicial, escolhido sem consulta. Para mudar, altere as constantes
`LIMITE_PRIORIDADE_ALTA` e `LIMITE_PRIORIDADE_MEDIA` e rode os testes de `quemChamar.test.ts`.
