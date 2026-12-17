import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import env from '#start/env'

/**
 * Criptografia AES-256-GCM para os dados de autenticação do WhatsApp.
 *
 * Formato salvo no banco: `v1.<iv>.<authTag>.<ciphertext>` (base64url).
 *  - IV de 12 bytes aleatório por gravação;
 *  - authTag de 16 bytes garante que o dado não foi adulterado;
 *  - AAD (dado associado) amarra o ciphertext à sua linha (ex.: key da sessão
 *    + tipo + id), então copiar o valor de uma linha/sessão para outra faz a
 *    decriptação falhar.
 *
 * São duas chaves independentes (veja `KEY_SPECS`), cada uma lida da variável
 * ou, se ela não estiver definida, do arquivo indicado em `*_FILE` (Docker):
 *  - `session`: `WHATSAPP_ENCRYPTION_KEY`, credenciais e chaves das conexões
 *    e chaves de API da IA (este arquivo);
 *  - `message`: `WHATSAPP_MESSAGE_ENCRYPTION_KEY`, conteúdo e blind index das
 *    mensagens (`message_cipher.ts`).
 */
const ALGORITHM = 'aes-256-gcm'
const VERSION = 'v1'
const IV_LENGTH = 12
const TAG_LENGTH = 16
export const KEY_LENGTH = 32

/** AAD de cada dado criptografado: amarra o valor à linha de onde veio. */
export const authAad = {
  creds: (sessionKey: string) => `creds|${sessionKey}`,
  signalKey: (sessionKey: string, type: string, keyId: string) =>
    `key|${sessionKey}|${type}|${keyId}`,
  aiKey: (sessionKey: string) => `ai-key:${sessionKey}`,
  transcriptionKey: (sessionKey: string) => `ai-transcription-key:${sessionKey}`,
}

/** As chaves do WhatsApp: variável com o valor e variável com o caminho do arquivo. */
export const KEY_SPECS = {
  session: {
    env: 'WHATSAPP_ENCRYPTION_KEY',
    file: 'WHATSAPP_ENCRYPTION_KEY_FILE',
    label: 'chave das sessões',
  },
  message: {
    env: 'WHATSAPP_MESSAGE_ENCRYPTION_KEY',
    file: 'WHATSAPP_MESSAGE_ENCRYPTION_KEY_FILE',
    label: 'chave das mensagens',
  },
} as const

export type KeyKind = keyof typeof KEY_SPECS
export const KEY_KINDS = Object.keys(KEY_SPECS) as KeyKind[]

export type KeySource = { type: 'env' } | { type: 'file'; path: string }

/** De onde a chave em uso é lida, e o valor em base64. */
export function resolveKey(kind: KeyKind = 'session'): { value: string; source: KeySource } {
  const spec = KEY_SPECS[kind]
  const fromEnv = env.get(spec.env)?.release().trim()
  if (fromEnv) return { value: fromEnv, source: { type: 'env' } }

  const path = env.get(spec.file)?.trim()
  if (path) {
    let value: string
    try {
      value = readFileSync(path, 'utf8').trim()
    } catch (error) {
      throw new Error(`${spec.file}: não foi possível ler ${path}`, { cause: error })
    }
    if (value) return { value, source: { type: 'file', path } }
  }

  throw new Error(`Defina ${spec.env} ou ${spec.file}. Gere com: node ace generate:whatsapp-key`)
}

/** Converte uma chave em base64 para Buffer, validando o tamanho. */
export function parseKey(base64: string, name: string = KEY_SPECS.session.env): Buffer {
  const key = Buffer.from(base64.trim(), 'base64')
  if (key.length !== KEY_LENGTH) {
    throw new Error(
      `${name} deve ter ${KEY_LENGTH} bytes em base64. Gere uma com: node ace generate:whatsapp-key --show`
    )
  }
  return key
}

let cachedKey: Buffer | undefined

function getKey(): Buffer {
  cachedKey ??= parseKey(resolveKey().value)
  return cachedKey
}

export function encryptWith(key: Buffer, plaintext: string, aad: string): string {
  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH })
  cipher.setAAD(Buffer.from(aad, 'utf8'))

  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()

  return [VERSION, iv, tag, ciphertext]
    .map((part) => (typeof part === 'string' ? part : part.toString('base64url')))
    .join('.')
}

export function decryptWith(key: Buffer, payload: string, aad: string): string {
  const [version, iv, tag, ciphertext] = payload.split('.')
  if (version !== VERSION || !iv || !tag || ciphertext === undefined) {
    throw new Error('whatsapp: dado de autenticação em formato inválido')
  }

  const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(iv, 'base64url'), {
    authTagLength: TAG_LENGTH,
  })
  decipher.setAAD(Buffer.from(aad, 'utf8'))
  decipher.setAuthTag(Buffer.from(tag, 'base64url'))

  return Buffer.concat([
    decipher.update(Buffer.from(ciphertext, 'base64url')),
    decipher.final(),
  ]).toString('utf8')
}

export function encrypt(plaintext: string, aad: string): string {
  return encryptWith(getKey(), plaintext, aad)
}

export function decrypt(payload: string, aad: string): string {
  return decryptWith(getKey(), payload, aad)
}
