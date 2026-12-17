import { createHmac, hkdfSync } from 'node:crypto'
import logger from '@adonisjs/core/services/logger'
import { decryptWith, encryptWith, KEY_SPECS, parseKey, resolveKey } from './auth_cipher.js'
import { tokenize } from './message_search.js'

/**
 * Criptografia do conteúdo das mensagens (texto, transcrição e `raw`).
 *
 * - **Conteúdo, reversível**: AES-256-GCM no mesmo formato do `auth_cipher`
 *   (`v1.<iv>.<authTag>.<ciphertext>`), com IV aleatório. O AAD amarra o valor
 *   ao campo e à mensagem (sessão + chat + id + fromMe): copiar o valor para
 *   outra linha ou outro campo faz a decriptação falhar.
 * - **Blind index, mão única**: cada termo do texto (veja `message_search.ts`)
 *   vira `HMAC-SHA256(chave, sessão + termo)`, truncado em 128 bits. A busca
 *   calcula o HMAC dos termos procurados e compara com o índice, sem que o
 *   banco conheça as palavras. A sessão entra no HMAC: o mesmo termo em duas
 *   conexões gera valores diferentes.
 *
 * As duas chaves são derivadas (HKDF) da `WHATSAPP_MESSAGE_ENCRYPTION_KEY`
 * (separada da chave das sessões), uma para cada finalidade: a chave da
 * cifra nunca é usada no HMAC e vice-versa. O `whatsapp:rotate-key`
 * recriptografa o conteúdo e recalcula o índice.
 */

export type MessageField = 'text' | 'transcript' | 'raw'

/** Coluna de cada campo criptografado. */
export const MESSAGE_FIELD_COLUMNS = {
  text: 'encrypted_text',
  transcript: 'encrypted_transcript',
  raw: 'encrypted_raw',
} as const satisfies Record<MessageField, string>

export const BLIND_INDEX_COLUMN = 'text_blind_index'

/** Identifica a mensagem dona do valor (vai no AAD). */
export interface MessageRef {
  sessionKey: string
  chatJid: string
  messageId: string
  fromMe: boolean
}

export interface MessageKeys {
  /** AES-256-GCM do conteúdo. */
  content: Buffer
  /** HMAC-SHA256 do blind index. */
  index: Buffer
}

const BLIND_INDEX_BYTES = 16

/** Deriva as chaves das mensagens a partir da chave mestra do WhatsApp. */
export function deriveMessageKeys(master: Buffer): MessageKeys {
  const derive = (info: string) =>
    Buffer.from(hkdfSync('sha256', master, Buffer.alloc(0), info, 32))
  return {
    content: derive('tolkien/whatsapp-message/content/v1'),
    index: derive('tolkien/whatsapp-message/blind-index/v1'),
  }
}

let cachedKeys: MessageKeys | undefined

function keys(): MessageKeys {
  cachedKeys ??= deriveMessageKeys(parseKey(resolveKey('message').value, KEY_SPECS.message.env))
  return cachedKeys
}

/** Referência da mensagem a partir de uma linha do banco (snake_case). */
export function refOfRow(row: Record<string, unknown>): MessageRef {
  return {
    sessionKey: row.session_key as string,
    chatJid: row.chat_jid as string,
    messageId: row.message_id as string,
    fromMe: !!row.from_me,
  }
}

export function messageAad(field: MessageField, ref: MessageRef) {
  return `msg|${field}|${ref.sessionKey}|${ref.chatJid}|${ref.messageId}|${ref.fromMe ? 1 : 0}`
}

export function sealWith(
  k: MessageKeys,
  field: MessageField,
  ref: MessageRef,
  plaintext: string | null | undefined
): string | null {
  if (plaintext === null || plaintext === undefined) return null
  return encryptWith(k.content, plaintext, messageAad(field, ref))
}

/** Abre o valor; lança erro se a chave estiver errada ou o dado adulterado. */
export function openWith(
  k: MessageKeys,
  field: MessageField,
  ref: MessageRef,
  payload: string | null | undefined
): string | null {
  if (payload === null || payload === undefined) return null
  return decryptWith(k.content, payload, messageAad(field, ref))
}

/** HMAC de um termo já tokenizado. */
export function termHashWith(k: MessageKeys, sessionKey: string, term: string) {
  return createHmac('sha256', k.index)
    .update(`${sessionKey}\u0000${term}`, 'utf8')
    .digest()
    .subarray(0, BLIND_INDEX_BYTES)
    .toString('base64url')
}

/** Blind index do texto: HMAC de cada termo único (ou `null` sem termos). */
export function blindIndexWith(
  k: MessageKeys,
  sessionKey: string,
  text: string | null | undefined
): string[] | null {
  if (!text) return null
  const terms = tokenize(text)
  return terms.length ? terms.map((t) => termHashWith(k, sessionKey, t)) : null
}

/* -------------------------- Com a chave atual -------------------------- */

export function seal(field: MessageField, ref: MessageRef, plaintext: string | null | undefined) {
  return sealWith(keys(), field, ref, plaintext)
}

export function open(field: MessageField, ref: MessageRef, payload: string | null | undefined) {
  return openWith(keys(), field, ref, payload)
}

/**
 * Como `open`, mas um valor que não abre vira `null` (e um aviso no log), para
 * que uma mensagem ilegível não derrube a lista inteira.
 */
export function openOrNull(
  field: MessageField,
  ref: MessageRef,
  payload: string | null | undefined
): string | null {
  try {
    return open(field, ref, payload)
  } catch (error) {
    logger.warn(
      { err: error, field, sessionKey: ref.sessionKey, messageId: ref.messageId },
      'whatsapp: conteúdo de mensagem não pôde ser descriptografado'
    )
    return null
  }
}

export function termHash(sessionKey: string, term: string) {
  return termHashWith(keys(), sessionKey, term)
}

export function blindIndex(sessionKey: string, text: string | null | undefined) {
  return blindIndexWith(keys(), sessionKey, text)
}

/**
 * Colunas criptografadas de uma mensagem para gravar no banco: texto, `raw`
 * (JSON já serializado) e o blind index do texto.
 */
export function sealedContent(ref: MessageRef, text: string | null, raw?: string | null) {
  return {
    [MESSAGE_FIELD_COLUMNS.text]: seal('text', ref, text),
    [BLIND_INDEX_COLUMN]: blindIndex(ref.sessionKey, text),
    ...(raw === undefined ? {} : { [MESSAGE_FIELD_COLUMNS.raw]: seal('raw', ref, raw) }),
  }
}
