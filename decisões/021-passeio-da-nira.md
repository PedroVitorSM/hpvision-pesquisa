# 021 — Passeio guiado pela Nira

**Situação:** implementada (17/11/2026) no branch `so-web`, conferida no navegador (computador 1440×900 e celular 390×844)

## Contexto

Quem entra pela primeira vez na plataforma não tem quem mostre onde está cada
coisa. O Pedro quer a Nira **percorrendo o site com animações, apontando e indo
ao foco**, para a pessoa aprender a navegar. Antes se pensou numa conversa da
Nira na tela de login (guia por texto); o passeio substitui essa ideia.

## Decisão

1. **Passeio guiado** com um caminho geral de ~10 paradas (~2 min), na ordem do
   roteiro da apresentação, só com as telas que o cargo vê.
2. **Construção própria** com `motion` + `zustand`, sem biblioteca de passeio
   (driver.js, Shepherd, Joyride descartadas: cara genérica e dependência nova).
3. **Falas escritas por nós**, não geradas pela IA: aparecem na hora, não gastam
   a chave da NVIDIA e não erram fato.
4. **Começa por convite** no primeiro login, pelo menu da conta ou por
   `?passeio=1`; nunca à força. "Já viu" fica nas preferências da conta.
5. **Corpo novo da Nira depois:** por enquanto o avatar é a marca atual; o passeio
   desenha o avatar num ponto só, para trocar pelo personagem em canvas 2D.

Desenho completo: `docs/superpowers/specs/2026-11-17-passeio-da-nira-design.md`.

## Conferência no navegador (17/11)

- Todas as paradas iluminam o alvo certo; a tela muda sozinha; Esc e "Pular" saem.
- Achados corrigidos: o aviso de alerta (Sonner) saltava por cima do passeio e do
  convite — agora espera, sem ser dado por visto; o convite foi para a esquerda;
  a fala da Dashboard citava "cobertura atual" (o cartão é "Esquema completo");
  no celular os botões passavam da borda do balão.
- O convite NÃO espera o aviso de cookies: ele só existe nas telas de entrada e,
  dentro da plataforma, a espera prendia o convite para sempre.

## Revisões (17–18/11)

- **Revisão final** (revisor independente, 4df136b..7d8b7dd): 1 Critical (voltar do
  navegador prendia a tela escura), 3 Important (foco ao começar pelo menu, fala não
  anunciada, "já viu" vazando entre contas) e 11 Minor. Os 4 primeiros corrigidos em
  f1b6c20.
- **Re-revisão de f1b6c20:** os 4 resolvidos; nova Important: a fala ficava fora do
  diálogo e o VoiceOver (iPhone/Safari) não a lia. Corrigida em 1bc14d6, junto com os
  11 Minor e com o Enter do menu da conta, que pulava as boas-vindas.
- **Conferência no celular** achou o mapa escondido atrás do balão: a rolagem passa a
  ser decidida de novo quando a tela assenta e, no celular, conta o balão (1bc14d6).
- **Re-revisão de 1bc14d6:** tudo resolvido, sem quebra grave; 2 ressalvas pequenas
  (Enter segurado; "já viu" de versão nova) corrigidas em e39fbc7; na conferência
  dela, o cancelamento passou a valer só para o Enter (Tab segurado parava), em fdc5b5f.
  Veredito final do revisor: pronto para juntar na main.
- Fica como está: a Nira voa junto com o balão (o corpo novo, em canvas 2D, vem depois).
