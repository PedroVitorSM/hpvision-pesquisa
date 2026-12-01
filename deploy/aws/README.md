# API de dados + modelo na AWS (guia para o Eder)

Decisão 017. O site e o login ficam na Vercel + Neon (conta do Pedro). Aqui na
AWS fica só a **API de dados e o modelo**, num servidor EC2 pequeno. O banco
de 576 MB (decisão 018) não cabe na Vercel, por isso ele precisa de um servidor.

Tempo: uns 40 minutos. Custo: uns US$ 18 por mês, pagos pelos créditos do
plano grátis da AWS (até US$ 200, por 6 meses).

## Antes de começar: o que o Pedro te passa

Por mensagem **privada**, nunca em grupo nem no GitHub:

- `GITHUB_TOKEN`: token só de leitura deste repositório. Serve para clonar o
  código e baixar o banco.
- `JWT_SECRET`: o mesmo que está na Vercel.

## 1. Conta na AWS

1. Crie a conta em https://aws.amazon.com/free e escolha o **Free plan**.
2. No canto superior direito do console, troque a região para
   **US East (N. Virginia) us-east-1**. É a mais perto da Vercel.

## 2. Criar o servidor

No console, abra **EC2 → Instances → Launch instances**:

- **Name:** `hpvision-api`.
- **Application and OS Images:** **Ubuntu Server 24.04 LTS**, arquitetura
  **64-bit (Arm)**.
- **Instance type:** `t4g.small` (2 CPUs, 2 GB).
- **Key pair:** **Proceed without a key pair**. Vamos entrar pelo navegador.
- **Network settings:** marque **Allow SSH traffic**, **Allow HTTPS traffic
  from the internet** e **Allow HTTP traffic from the internet**.
  - O HTTP é preciso para o certificado do HTTPS.
- **Configure storage:** `20` GiB, tipo `gp3`.
- Clique em **Launch instance**.

## 3. Fixar o endereço (IP elástico)

Sem isso, o IP muda toda vez que o servidor reinicia.

1. **EC2 → Elastic IPs → Allocate Elastic IP address → Allocate**.
2. Selecione o IP criado → **Actions → Associate Elastic IP address** →
   escolha a instância `hpvision-api` → **Associate**.
3. Anote o IP. O endereço da API vai ser ele com traços no lugar dos pontos,
   mais `.sslip.io`. Exemplo: IP `3.91.20.10` → `3-91-20-10.sslip.io`.

## 4. Entrar no servidor

**EC2 → Instances →** marque `hpvision-api` **→ Connect → EC2 Instance
Connect → Connect**. Abre um terminal no navegador.

## 5. Preparar o servidor

Cole um bloco por vez:

```sh
# 2 GB de memória extra no disco (o servidor tem só 2 GB)
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

```sh
# Docker
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu
```

Feche a aba do terminal e conecte de novo (passo 4), para o Docker valer sem
`sudo`.

## 6. Baixar o código e ligar

```sh
git clone https://github.com/PedroVitorSM/hpvision.git
```

O git pede usuário e senha:

- **Username:** o seu usuário do GitHub;
- **Password:** o `GITHUB_TOKEN` que o Pedro passou. A tela não mostra nada
  enquanto você cola, é normal.

```sh
cd hpvision/deploy/aws
cp .env.example .env
nano .env
```

No `nano`, preencha `DOMINIO` (o do passo 3), `GITHUB_TOKEN` e `JWT_SECRET`.
Salve com `Ctrl+O`, `Enter`, e saia com `Ctrl+X`.

```sh
docker compose up -d --build
docker compose logs -f api
```

O build leva uns 5 minutos. Depois, na primeira vez, o servidor baixa o banco
(500 MB) e o descompacta. Está pronto quando aparecer a linha
`[iniciar] banco pronto` e, logo depois, a API escutando. Saia do log com
`Ctrl+C`; o servidor continua rodando.

## 7. Conferir

No seu navegador, abra `https://SEU-DOMINIO/health` (por exemplo
`https://3-91-20-10.sslip.io/health`). Deve aparecer um JSON com `ok`.

Mande esse endereço, **sem** o `/health`, para o Pedro. Ele vai na variável
`API_DADOS_URL` da Vercel.

## Atualizar depois

Depois de código novo na `main`:

```sh
cd ~/hpvision && git pull
cd deploy/aws && docker compose up -d --build
```

O `git pull` pede o usuário e o token de novo. O banco não é baixado de novo.

## Se der problema

- **Ver o que está acontecendo:** `docker compose logs --tail 100 api` (ou
  `caddy`).
- **Erro 401 ou 404 ao baixar o banco:** o `GITHUB_TOKEN` está errado ou
  venceu. Corrija o `.env` e rode `docker compose up -d`.
- **O HTTPS não abre:** confira se as portas 80 e 443 estão liberadas
  (**EC2 → Security Groups**) e se o `DOMINIO` tem o IP certo.
- **Predições dão erro 401 no site:** o `JWT_SECRET` daqui está diferente do
  da Vercel.
