# Plano — frontend interno do HPVISION (sem a landing)

Escopo: o app interno (`frontend/src`, rotas após o login, menu lateral, cabeçalho e
Íris). A landing (`frontend/landing`, rota `/`) fica fora deste plano.

Gerado em 2026-10-28 a partir do código atual. Onde um documento antigo contradiz o
código, vale o código; a lista de divergências está na seção 1.

## 1. Estado real (conferido)

| Ponto | Situação | Fonte |
|---|---|---|
| Telas do app | Nenhuma usa mais `EmReconstrucao`. As 27 rotas importam componentes de `features/*`. | `grep` em `frontend/src` |
| Typecheck | `tsc -b --noEmit` sem erros nesta data | execução local |
| Testes | Último registro: 93/93 (2026-10-21). **Não rodei de novo.** | `decisões/PLANO.md` |
| Build do app | Compilado na imagem do backend (estágio `frontend` do `backend/Dockerfile`) a partir de `frontend/src`. `.dockerignore` exclui `frontend/dist`. | `backend/Dockerfile`, `.dockerignore` |
| Menu lateral | 26 itens em 6 grupos, fonte única em `frontend/src/constants/navigation.ts` | arquivo |

### Documentos desatualizados (corrigir antes de modelar)

- `docs/MELHORIAS.md`, P0 item 1 ("27 telas sem código-fonte") — já não vale.
- `docs/ESTADO.md` — lista como pendentes os 9 itens de segurança, que estão feitos
  (`docs/seguranca-feita.md`); descreve o Assistente como stub.
- `findings.md` — fala em 57 arquivos em `src` (são 160) e que `HPVISION-arquivo/`
  não existe (existe).
- `PRODUCT.md` — "não há backend / MSW" e "só SP em `public/geo`".
- `README.md` — indica `localhost:3000` para a API (ela é interna).

## 2. Docker — o que já está junto e o que falta

**Já está:** o `backend/Dockerfile` tem três estágios. O primeiro (`frontend`) faz
`npm ci` e `npm run build` a partir de `frontend/` (o `src` inteiro entra na imagem).
O resultado vai para `/app/frontend/dist`, servido pelo backend na porta 3001. O
serviço `frontend` do `docker-compose.yml` (perfil `dev`) roda o Vite na 5190 com o
código montado por volume.

**Falta:**

- [ ] Rodar `docker build -f backend/Dockerfile -t hpvision-backend:latest .` do zero
  e confirmar que o estágio do app passa (não rodei nesta sessão).
- [ ] Teste de fumaça da imagem: `./hpvision.sh reconstruir`, login com a conta local,
  abrir cada item do menu e ver se carrega sem erro no console.
- [ ] Decidir se o `dist` de produção deve virar um artefato separado (VPS) ou
  continuar sendo compilado na imagem.
- [ ] `docker-compose.yml` + `docker-compose.prod.yml` juntos falham (o `transcricao`
  herda `profiles`). Hoje só o `prod` sozinho é caminho de deploy; corrigir ou
  documentar.

## 3. Menu lateral — melhorias por grupo

Itens e rótulos vêm de `navigation.ts`. "Fonte" aponta o documento que registra o
problema.

### Visão geral
- **Dashboard** — indicadores; checar leitura em celular e tema escuro (nunca
  conferido no navegador após a troca para CREMAC).
- **Mapa Epidemiológico** — reconstruído a partir de `reconstrucao/MapPage.jsx`;
  o wordmark WebGL só existia no `dist` e virou texto em `src` (MELHORIAS 13).
  Decidir se volta.
- **Cobertura Vacinal** — incluir aviso de recorte (já feito); conferir dados de 2026
  (só SP).
- **Municípios** — ficha do município sem campanhas e sem dados socioeconômicos
  (MELHORIAS 10).
- **Coortes** — param em 2022 (MELHORIAS 9).
- **Doses e Esquema** — sem faixa etária no esquema vacinal (MELHORIAS 10).
- **Unidades de Saúde** — conferir o critério "parou de enviar".
- **Comparações** — checar comparação lado a lado no celular.

### Inteligência
- **Predições** — param em 2022 (MELHORIAS 9). `POST /api/predicoes` responde 401 via
  backend porque o proxy não repassa `Authorization` (MELHORIAS 5): se a tela dispara
  predição, o backend precisa assinar token próprio.
- **Análise de Risco** — critérios e métricas do modelo "indisponíveis" por falta de
  definição científica (MELHORIAS 11). Definir com quem valida o modelo antes de
  reconstruir a tela.
- **Alertas**, **Cenários**, **Anomalias**, **Campanhas** — reconstruídos; conferir
  texto e estados vazios contra o `dist` (referência em `reconstrucao/legivel/`).

### Ciência e dados
- **Fontes de Dados** e **Qualidade dos Dados** — conferir.
- **Modelo Preditivo** e **Experimentos** — o modelo padrão já é único (feito); bancos
  antigos guardam o valor velho em `modelo_padrao`.
- **Metodologia** — revisar o texto contra a decisão de dados atual.
- **Relatórios** — conferir exportação.

### Gestão
- **Usuários**, **Auditoria**, **Sistema** — o painel de Sistema tinha corrida na
  listagem de modelos (corrigida com teto de 3 s; ver MELHORIAS "Feito em 2026-10-21").

### Íris (Assistente)
- **Responde 503 `motor-nao-credenciado`.** O container `opencode` não tem provedor
  autenticado (MELHORIAS 3). Histórico, transcrição e anexos funcionam com
  `--profile assistente`. Decisão pendente: ligar o motor ou manter o botão escondido.

### Conta
- **Configurações**, **Perfil** — conferir fluxos de troca de senha e sessões.
- **Termos** e **Privacidade** — ainda com marcas `[a preencher: razão social, CNPJ,
  prazo de retenção]` (MELHORIAS 12). Bloqueia publicação.

## 4. Redesenho e design

- [ ] Verificar cada tela no tema claro e no escuro, em 1440 px e 390 px. Os prints
  de referência anteriores ao redesenho estão em `frontend/reconstrucao/referencia/`
  (148 arquivos) e não servem mais como alvo visual; o alvo agora é a decisão
  013 (CREMAC/Kchat).
- [ ] **Contraste:** o lima de destaque `--hpv-destaque` tem 3,43:1 no tema claro.
  Serve a elementos gráficos (mínimo 3:1), mas não a texto pequeno (mínimo 4,5:1 no
  WCAG AA). Revisar onde ele aparece como texto.
- [ ] Uniformizar estados vazios (regra do projeto: "vazio é resposta, não erro";
  nunca `0` no lugar de dado ausente).
- [ ] Acessibilidade: foco visível, navegação por teclado no menu e na paleta de
  comandos (⌘K), leitor de tela no gráfico.

## 5. Dados e backend que as telas dependem

- [ ] **Backup do SQLite de cobertura** (`data/processed/hpvision.sqlite`, 402 MB).
  Não pode ser regenerado: os extratos brutos do TabNet e do PNI não estão no
  projeto. Copiar para fora desta máquina. (MELHORIAS P0 2.)
- [ ] Recriar as suítes de segurança do backend em `backend/test/` (100 asserções
  foram apagadas; `docs/seguranca-feita.md`). (MELHORIAS 6.)
- [ ] Chave `RESEND_API_KEY` obrigatória em produção (hoje o código sai no log).
  (MELHORIAS 7.)
- [ ] Fazer `npm run logos` e `npm run mesh` voltarem a funcionar: faltam
  `src/assets/logos/geometry.json` e `src/assets/geo/vacinacao-uf.json`
  (MELHORIAS 14).

## 6. Ordem sugerida

1. **Fundação (1 sessão):** rodar `npm test` e `npm run typecheck`; corrigir os
   documentos da seção 1; `docker build` do zero.
2. **Verificação visual (1–2 sessões):** percorrer o menu inteiro no navegador
   (claro, escuro, celular). Registrar em uma tabela: tela, estado, problema.
3. **Dados e conteúdo (paralelo):** backup do SQLite; textos de Termos e Privacidade;
   faixa etária em Doses; campanhas na ficha do município; 2022 → 2026 em Coortes e
   Predições (depende de dado).
4. **Decisões de produto:** Íris (motor ou esconder), Análise de Risco (critérios),
   wordmark WebGL (voltar ou não).
5. **Backend:** testes de segurança; proxy de `Authorization` em predições; compose
   prod.
6. **Fechamento:** atualizar `docs/ESTADO.md`, `findings.md`, `PRODUCT.md`,
   `README.md`.

## 7. Critério de pronto

- `npm run typecheck` e `npm test` passam.
- `docker build` do zero passa e `./hpvision.sh reconstruir` sobe o sistema.
- Cada item do menu abre sem erro no console, no claro e no escuro, no celular.
- Nenhuma tela mostra texto de placeholder ou `[a preencher]`.
- Documentos da seção 1 refletem o código.
