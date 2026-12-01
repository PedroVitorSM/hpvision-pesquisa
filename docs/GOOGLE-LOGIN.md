# Login com Google

O código já está pronto no servidor (`backend/src/routes/auth.ts`) e no site (botão "Continuar com o Google"). Só falta o cliente OAuth do Google.
Só entra quem **já tem conta ativa no HPVISION com o mesmo e-mail**; o Google não cria conta. Navegador novo ainda pede o código por e-mail.

## 1. Criar o cliente no Google Cloud (uns 5 minutos)
1. Abra https://console.cloud.google.com/ e escolha (ou crie) um projeto.
2. **APIs e serviços → Tela de permissão OAuth**: tipo *Externo*, nome "HPVISION", e-mail de suporte seu; escopos básicos (`openid`, `email`, `profile`); adicione seu e-mail como usuário de teste (ou publique o app).
3. **APIs e serviços → Credenciais → Criar credenciais → ID do cliente OAuth → Aplicativo da Web**.
4. Em **URIs de redirecionamento autorizados**, adicione exatamente: `https://hpvision.lat/api/auth/google/callback`
5. Copie o **ID do cliente** (termina em `.apps.googleusercontent.com`) e a **Chave secreta do cliente**.

## 2. Ativar na VPS
```
deploy/ativar-google.sh
```
Cola o ID e o Secret quando pedir. O script grava no `.env` da VPS (cópia em `.env.antes-google`), recria o backend e confere `GET /api/auth/google/disponivel`.

## 3. Conferir
No site, o botão do Google passa a abrir a conta Google. Se aparecer "redirect_uri_mismatch", a URI do passo 4 não está igual.
