# 017 — API de dados na AWS, em vez do Hugging Face

**Situação:** aceita (16/11/2026). Muda só a parte da API na decisão 016.

## Contexto

Na decisão 016, a API de dados e o modelo iam para um Space Docker grátis no
Hugging Face. Em 2026, o Hugging Face passou a exigir o plano PRO
(US$ 9 por mês) para Spaces Docker, mesmo no hardware grátis.

O Pedro não conseguiu criar a conta na AWS. Quem cria e cuida do servidor é o
Eder, com acesso ao repositório.

## Decisão

- **A API de dados e o modelo vão para um servidor EC2 da AWS:** um
  `t4g.small` (2 CPUs, 2 GB, Arm) com 20 GB de disco, em `us-east-1`.
- **O container é o mesmo do Hugging Face.** O código vem do clone do
  repositório no servidor. O banco vem do release, na primeira vez que o
  container liga, e fica num volume.
- **HTTPS pelo Caddy**, no endereço `IP-com-traços.sslip.io`, sem comprar
  domínio.
- **O resto da 016 continua:** o site e o backend na Vercel, e o Postgres no
  Neon, na conta do Pedro.
- **Arquivos:** `deploy/aws/` (`Dockerfile`, `docker-compose.yml`, `Caddyfile`,
  `.env.example` e o `README.md`, que é o guia do Eder).

## Consequências

- **Custo:** uns US$ 18 por mês (servidor, disco e IP), pagos pelos créditos
  do plano grátis da AWS: até US$ 200, por 6 meses. Depois disso, a conta grátis
  fecha sozinha. Para continuar, é preciso passar para o plano pago ou mudar de
  lugar.
- **O servidor não dorme**, ao contrário do Space. Não há espera na primeira
  visita.
- **O Pedro passa dois segredos ao Eder**, por mensagem privada: o
  `GITHUB_TOKEN` (só leitura, só este repositório) e o `JWT_SECRET` (o mesmo da
  Vercel).
- **Atualizar** é manual: `git pull` e `docker compose up -d --build` no
  servidor.
- **`deploy/huggingface/` fica no repositório.** Serve se um dia houver o PRO,
  e o `iniciar.sh` dele é usado pelo container da AWS.
- **Teste:** a imagem da AWS foi montada no PC e ligada com o banco local:
  `/health` ok, modelo ok e `/api/lacuna` 200. O download do banco com o token
  e o HTTPS só podem ser testados no servidor.
