# Melhorias e funções que faltam — HPVISION

Levantamento de 2026-10-08 (investigação completa: frontend, backend, API,
dados, Docker). Prioridade: **P0** crítico · **P1** importante · **P2** desejável.

## Feito em 2026-10-21 (segunda rodada)

| Item | Onde |
|---|---|
| Marca nova (meio-tom com a lacuna) em favicon, menus da landing e do app | `frontend/landing/scripts/marca.mjs` → `landing/public`, `frontend/{dist,public}` |
| Tela de abertura da landing | `landing/index.html`, `landing/src/abertura.ts` |
| Filtros abrem em 2025, com migração (o `src` tinha, o `dist` não) | `dist/assets/index-D6La8r8G.js` |
| `/login` com sessão vai ao painel | idem |
| `GET /api/assistente/disponivel` (cache 60 s); app esconde o botão e avisa na tela | `backend/src/routes/assistant.ts`, `dist` |
| Teto de 3 s em `listarModelos` (causa, não sintoma; saiu a corrida duplicada do painel de Sistema) | `backend/src/opencode.ts`, `routes/admin.ts` |

Achado: o `frontend/src` que sobreviveu tem correções que o `dist` nunca
recebeu (o filtro em 2025 era uma). Vale comparar o resto antes da reconstrução.

## Feito em 2026-10-21

Plano por estágios (UI → UX → usabilidade do sistema todo): [`PLANO-UI-UX.md`](PLANO-UI-UX.md).

| Item | Onde |
|---|---|
| Landing refeita no layout do template Aura "Void 03 / Modular", com cores e fotos do HPVISION e tudo arredondado | `frontend/landing/src/` (anterior só compilada, em `backups/landing-2026-10-21/dist-anterior`; o fonte antigo não foi guardado) |
| #4 fechado: a semente de `modelo_padrao` lê `MODELO_PADRAO` da config, sem segundo valor | `backend/src/db.ts` |
| #15–18 fechados: ESTADO (segurança feita), README (e-mail só com `RESEND_API_KEY`), findings, PRODUCT (há backend; 27 UFs) | docs |
| `node_modules` da landing reinstalado pelo lockfile (os binários vieram sem permissão de execução) | `frontend/landing/` |

## Feito nesta rodada (2026-10-08)

| # | Item | Onde |
|---|---|---|
| P0 | Landing nova, com fonte completo e compilável (direção visual Aura, paleta HPVISION), servida em `/` | `frontend/landing/`, `backend/src/index.ts` |
| P0 | Fotos que tinham sumido do login e do criar conta (`auth-vaccination.jpg`, `landing-data-team.jpg`) | `frontend/{dist,public}/marketing/real/` |
| P0 | Logos `logo-claro.webp` / `logo-escuro.webp` (eram 404 em toda carga) | `frontend/{dist,public}/marca/` |
| P0 | Script Linux para ligar/desligar/zerar | `hpvision.sh` |
| P0 | Postgres zerado com backup automático antes de apagar | `./hpvision.sh zerar-banco` |
| P1 | Proxy repassa `X-Forwarded-For`: o limite de 120 pedidos/min da API passa a ser por usuário, e não um único limite para todo mundo | `backend/src/apiDeDados.ts` |
| P1 | Senha padrão removida do compose da VPS (`:?` em vez de `:-hpvision`) | `docker-compose.vps.yml:29` |
| P1 | Imagem reprodutível: `npm ci` com lockfile nas três etapas; a landing é compilada na imagem | `backend/Dockerfile` |
| P2 | BOM removido do `.env`; permissão de execução em `gradlew`, `deploy/*.sh`, `compilar.sh` | — |
| P2 | Mensagem do seed apontava `:5190` (porta morta) e dizia que não havia como ler o código | `deploy/acesso-local.mjs` |
| P2 | Textos errados da landing antiga: "projeção até 2028" (as predições param em 2022) e "série 2018–2025" (a base vai de 2014) | landing nova |

## Pendências

### P0
1. ~~**27 telas do app sem código-fonte.**~~ **Resolvido (conferido em 2026-10-28):**
   nenhuma tela usa mais `EmReconstrucao`; `npm run typecheck` passa e `npx vitest run`
   dá 180/180. O `dist` não é mais a única fonte. Plano e próximos passos:
   [`PLANO-FRONTEND-INTERNO.md`](PLANO-FRONTEND-INTERNO.md).
2. **Backup do SQLite de cobertura.** `data/processed/hpvision.sqlite` (402 MB) não pode
   ser regenerado: os extratos brutos do TabNet e do PNI não estão no projeto. Precisa
   de uma cópia fora desta máquina.

### P1
3. **Assistente sem motor.** `POST /api/assistente/perguntar` responde 503
   `motor-nao-credenciado`: o container `opencode` não tem provedor autenticado.
   Histórico, transcrição e anexos já funcionam (`--profile assistente`).
4. ~~**Modelo padrão em dois lugares que divergem**~~ (feito em 2026-10-21; bancos já criados guardam o valor antigo na linha `modelo_padrao`, que o backend não lê): `backend/src/config.ts`
   (`opencode/ling-3.1-flash-free`) e a semente de `configuracoes.modelo_padrao` em
   `backend/src/db.ts` (`opencode/nemotron-3-ultra-free`).
5. **`POST /api/predicoes` via backend responde 401**: o proxy não repassa
   `Authorization` (decisão de projeto: a credencial da plataforma não atravessa para
   outro serviço). Se a tela precisar disparar predição, o backend tem de assinar um
   token próprio para a API.
6. **Backend sem testes versionados.** As suítes de segurança (100 asserções) foram
   apagadas depois de rodar (`docs/seguranca-feita.md`). Recriar em `backend/test/`.
7. **E-mail real desligado em dev** (`RESEND_API_KEY` vazia): os códigos saem no log
   (`./hpvision.sh logs backend | grep RESEND`). Em produção a chave é obrigatória.
8. **Combinar `docker-compose.yml` com `docker-compose.prod.yml`** falha (`transcricao`
   herda `profiles` do base). Só o `prod` sozinho é caminho de deploy.

### P2 — dados e produto
9. Coortes e Predições param em 2022; 2026 só tem SP.
10. `/doses` sem faixa etária no esquema vacinal; ficha do município sem campanhas e
    sem dados socioeconômicos.
11. Critérios de risco e métricas do modelo preditivo "indisponíveis" por falta de
    definição científica (a interface já diz isso).
12. Termos e Privacidade com marcas "[a preencher: razão social, CNPJ, prazo de
    retenção]".
13. Wordmark WebGL (metal líquido) só existe no `dist`; em `src` virou texto.
14. `npm run logos` e `npm run mesh` falham: faltam `src/assets/logos/geometry.json` e
    `src/assets/geo/vacinacao-uf.json`.

### P2 — documentação desatualizada (15–18 feitos em 2026-10-21)
15. `docs/ESTADO.md` ainda lista os 9 itens de segurança como pendentes (estão feitos,
    ver `docs/seguranca-feita.md`) e descreve o Assistente como stub.
16. `findings.md` e decisão 012 falam em 57 arquivos em `src` (são 160) e dizem que
    `HPVISION-arquivo/` não existe (existe).
17. `PRODUCT.md` diz "não há backend / MSW" e "só SP em `public/geo`" (há API real e 27
    UFs).
18. `README.md` dizia que a API fica em `localhost:3000`; ela não publica porta (é
    interna, acessada pelo backend).
19. `rodar-local.ps1` depende de `C:\Users\mrodr\hpvision-local` (fora do projeto).
    No Linux, para o app Android: `./hpvision.sh ligar`, depois
    `adb reverse tcp:3001 tcp:3001` e `./android/gradlew -p android :app:installDevDebug`
    (ajustar `android/local.properties` para `sdk.dir=/home/<usuario>/Android/Sdk`).
