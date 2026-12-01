import { z } from 'zod'

/** Dados do formulário de entrada — `kg` do gabarito. */
export const signInSchema = z.object({
  email: z.string().min(1, 'Informe seu e-mail.').email('Informe um e-mail válido.'),
  password: z.string().min(1, 'Informe sua senha.'),
  remember: z.boolean(),
})

/** Só o e-mail — `Ag` do gabarito, usado na recuperação de senha. */
export const recoverySchema = z.object({
  email: z.string().min(1, 'Informe seu e-mail.').email('Informe um e-mail válido.'),
})

/**
 * O que cada falha de login diz — `jg` do gabarito.
 *
 * `email-nao-verificado` e `dispositivo-nao-verificado` nunca chegam aqui:
 * a página desvia para a verificação antes de consultar o mapa. `limite-excedido`
 * fica vazio de propósito — o texto do servidor já é o bastante nesse caso.
 */
export const mensagensDeFalhaDeLogin: Record<string, string> = {
  'credenciais-invalidas': 'E-mail ou senha incorretos. Verifique os dados e tente novamente.',
  'usuario-bloqueado':
    'Este acesso está bloqueado. Procure o administrador da plataforma para reativá-lo.',
  'email-nao-verificado':
    'Confirme seu e-mail para liberar o acesso. Enviamos um código de seis dígitos.',
  'usuario-inativo':
    'Este acesso está inativo. Procure o administrador da plataforma para reativá-lo.',
  'limite-excedido': '',
  indisponivel:
    'O serviço de autenticação está temporariamente indisponível. Tente novamente em instantes.',
  network: 'Não foi possível conectar ao serviço. Verifique sua conexão e tente novamente.',
}

/**
 * O que dizer quando a volta do Google não deu certo.
 *
 * O backend redireciona para `/login?erro=<código>` em cada ponto em que o
 * fluxo pode parar. Sem este mapa a pessoa caía numa tela de login normal, sem
 * nenhuma explicação — o código ficava só na barra de endereços.
 */
export const mensagensDeFalhaGoogle: Record<string, string> = {
  'google-indisponivel':
    'Entrar com Google não está configurado nesta instalação. Use o e-mail e a senha.',
  'google-estado': 'A sessão do Google expirou antes da volta. Tente entrar de novo.',
  'google-token':
    'Não foi possível confirmar a conta Google. Tente de novo ou use o e-mail e a senha.',
  'google-sem-conta':
    'Não há conta HPVISION com esse e-mail. Peça acesso à administração da plataforma.',
  'google-conta-inativa':
    'A conta desse e-mail ainda não está ativa. Procure a administração da plataforma.',
}
