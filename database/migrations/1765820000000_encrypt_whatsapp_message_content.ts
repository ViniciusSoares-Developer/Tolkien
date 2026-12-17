import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Conteúdo das mensagens criptografado (veja `message_cipher.ts`):
 *  - `text`, `transcript` e `raw` viram `encrypted_*` (AES-256-GCM, texto);
 *  - a busca deixa o tsvector (que exigia o texto aberto) e passa a usar o
 *    blind index `text_blind_index` (HMACs dos termos) com índice GIN.
 *
 * As mensagens salvas são apagadas: elas não têm como ser convertidas aqui
 * (a migration não conhece a chave) e o ambiente ainda é de desenvolvimento.
 * Reações, confirmações e votos vão junto, porque dependem delas.
 */
const MESSAGE_TABLES = [
  'whatsapp_poll_votes',
  'whatsapp_message_receipts',
  'whatsapp_message_reactions',
  'whatsapp_messages',
]

export default class extends BaseSchema {
  async up() {
    this.schema.raw(`TRUNCATE ${MESSAGE_TABLES.join(', ')}`)

    this.schema.raw('DROP INDEX IF EXISTS whatsapp_messages_search_vector_index')
    this.schema.alterTable('whatsapp_messages', (table) => {
      table.dropColumn('search_vector')
    })
    this.schema.alterTable('whatsapp_messages', (table) => {
      table.dropColumn('text')
      table.dropColumn('transcript')
      table.dropColumn('raw')

      /** Texto principal da mensagem, criptografado. */
      table.text('encrypted_text').nullable()
      /** Transcrição do áudio, criptografada ("" cifrado = sem fala). */
      table.text('encrypted_transcript').nullable()
      /** `WAMessage` completo do Baileys (JSON), criptografado. */
      table.text('encrypted_raw').nullable()
      /** Blind index: HMAC (base64url, 128 bits) de cada termo do texto. */
      table.specificType('text_blind_index', 'text[]').nullable()
    })
    this.schema.raw(
      'CREATE INDEX whatsapp_messages_text_blind_index_index ON whatsapp_messages USING GIN (text_blind_index)'
    )
  }

  async down() {
    this.schema.raw(`TRUNCATE ${MESSAGE_TABLES.join(', ')}`)

    this.schema.raw('DROP INDEX IF EXISTS whatsapp_messages_text_blind_index_index')
    this.schema.alterTable('whatsapp_messages', (table) => {
      table.dropColumn('encrypted_text')
      table.dropColumn('encrypted_transcript')
      table.dropColumn('encrypted_raw')
      table.dropColumn('text_blind_index')

      table.text('text').nullable()
      table.text('transcript').nullable()
      table.jsonb('raw').nullable()
    })
    this.schema.raw(`
      ALTER TABLE whatsapp_messages
      ADD COLUMN search_vector tsvector
      GENERATED ALWAYS AS (to_tsvector('portuguese', coalesce(text, ''))) STORED
    `)
    this.schema.raw(
      'CREATE INDEX whatsapp_messages_search_vector_index ON whatsapp_messages USING GIN (search_vector)'
    )
  }
}
