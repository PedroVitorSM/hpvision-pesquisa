# 16 regras que todo software deve seguir

Não existe uma lista oficial de 16 regras. As 16 abaixo foram montadas a partir das fontes
pesquisadas em 2026-10-29. Onde a fonte não traz a regra, a linha diz "prática geral".

Fontes:
- [Golden Rules of Software Development (JDriven)](https://jdriven.com/blog/2024/11/Golden-Rules-of-Software-Development)
- [Princípios de design (AlgoMaster)](https://blog.algomaster.io/p/design-principles)
- [10 princípios de design de software (Medium)](https://medium.com/codeelevation/10-software-design-principles-every-developer-should-actually-use-bf25e0ba7873)
- [Regras de design do Unix (Eric Raymond, via paulvanderlaken.com)](https://paulvanderlaken.com/tag/unix/)

## As regras

| # | Regra | Origem | Como se aplica aqui |
|---|---|---|---|
| 1 | **Não repita código (DRY).** Cada conhecimento tem um lugar só. | JDriven | Regras de negócio ficam em `services/`, não copiadas entre telas. |
| 2 | **Mantenha simples (KISS).** A solução mais simples que resolve. | Medium | Menor mudança possível em cada correção. |
| 3 | **Não construa o que ninguém pediu (YAGNI).** | Medium | Sem recurso "para depois" sem pedido. |
| 4 | **Uma responsabilidade por módulo.** | JDriven, SOLID | Arquivos grandes são divididos em rota, serviço e componente. |
| 5 | **Esconda os detalhes internos (encapsulamento).** | JDriven | Token e segredo ficam fora do alcance do JavaScript (cookie HttpOnly). |
| 6 | **Nomes que dizem o que a coisa faz.** | JDriven | Nomes em português no domínio do projeto. |
| 7 | **Código que se explica sozinho.** Comentário só para o porquê. | JDriven | Comentários explicam decisões, não o óbvio. |
| 8 | **Não engula erros.** Trate, registre ou devolva. | JDriven | O servidor responde com código e mensagem, não com silêncio. |
| 9 | **Camadas separadas.** Interface não fala com o banco direto. | JDriven | Rota chama serviço; serviço chama banco. |
| 10 | **Dependa de abstrações, não de detalhes.** | SOLID (Medium) | Envio de e-mail atrás de uma função `enviarEmail`. |
| 11 | **Módulos pequenos que se combinam.** | Unix (paulvanderlaken) | Cada rota e cada hook é um arquivo com uma função. |
| 12 | **Valide tudo que vem de fora.** | Prática geral | Login, código e identificador de dispositivo são checados no servidor. |
| 13 | **Menor privilégio.** Cada conta vê só o que precisa. | Prática geral | Permissões por papel, conferidas no servidor (não só na tela). |
| 14 | **Teste antes de mudar, e a cada mudança.** | Medium (validação contínua) | 190 testes no frontend e 17 no backend. |
| 15 | **Meça antes de otimizar.** | Prática geral | Tempo de resposta e tamanho dos arquivos medidos antes de cada ajuste. |
| 16 | **Versione e permita voltar atrás.** | Prática geral | Imagem anterior guardada na VPS a cada publicação. |

## Estado atual (2026-10-29)

- Regras 12, 13 e 16 estão cobertas no código e na publicação.
- Regra 14 está coberta por testes, mas a cobertura do backend ainda é pequena (17 casos).
- Regra 15 foi aplicada em parte: o cache do JavaScript foi corrigido no código, mas a publicação
  ainda depende de aprovação.
- Regra 4 ainda não foi aplicada em `routes/assistant.ts` (750 linhas) e `routes/auth.ts`.
