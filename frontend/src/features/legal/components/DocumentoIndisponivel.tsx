import { Link } from 'react-router'

/** Mostrado só se a landing não responder em /termos ou /privacidade: remete ao endereço oficial. */
export function DocumentoIndisponivel({ titulo, href }: { titulo: string; href: string }) {
  return (
    <main style={{ maxWidth: 560, margin: '4rem auto', padding: '0 1rem' }}>
      <h1>{titulo}</h1>
      <p>Não foi possível abrir o documento agora. Tente de novo em instantes ou abra a versão oficial:</p>
      <p>
        <a href={href}>hpvision.lat{href}</a>
      </p>
      <p>
        <Link to="/">Voltar ao início</Link>
      </p>
    </main>
  )
}
