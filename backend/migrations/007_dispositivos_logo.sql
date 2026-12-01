-- Navegadores verificados e storage de arquivo do perfil.

/*
 * Um navegador que já provou ser desta pessoa.
 *
 * Guarda o HASH do identificador, nunca ele em claro: um vazamento desta tabela
 * não pode entregar credenciais de dispositivo prontas para uso.
 */
CREATE TABLE IF NOT EXISTS dispositivos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  dispositivo_hash text NOT NULL,
  -- "Chrome no Linux" — para a pessoa reconhecer o que está na lista.
  rotulo text,
  ip text,
  criado_em timestamptz NOT NULL DEFAULT now(),
  ultimo_uso_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (usuario_id, dispositivo_hash)
);

CREATE INDEX IF NOT EXISTS dispositivos_usuario_idx ON dispositivos (usuario_id, ultimo_uso_em DESC);

/*
 * A logo do perfil vira ARQUIVO, não coluna.
 *
 * O avatar cabe como data URI porque é 30 KB. Uma logo institucional chega em
 * PNG grande e é servida em toda tela — carregá-la junto da linha do usuário a
 * cada `/me` colocaria centenas de KB dentro de um JSON que existe para dizer
 * quem você é. Aqui a coluna guarda só o nome do arquivo.
 */
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS logo_arquivo text;
