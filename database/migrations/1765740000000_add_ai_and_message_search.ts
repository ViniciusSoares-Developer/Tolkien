import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    /** Flag "Utilização de IA" por chat: a IA responde as mensagens recebidas. */
    this.schema.alterTable('whatsapp_chats', (table) => {
      table.boolean('ai_enabled').notNullable().defaultTo(false)
    })

    /**
     * Provedor de IA de cada conexão (um por conexão).
     *  - anthropic: API da Anthropic (Claude), pelo SDK oficial;
     *  - openai: API da OpenAI (ChatGPT);
     *  - compatible: qualquer API no formato da OpenAI (base_url + chave);
     *  - local: IA local no formato da OpenAI (Ollama, LM Studio...), por host e porta.
     */
    this.schema.createTable('whatsapp_ai_settings', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('uuidv7()'))
      table
        .string('session_key', 64)
        .notNullable()
        .unique()
        .references('key')
        .inTable('whatsapp_sessions')
        .onDelete('CASCADE')
      table.string('provider', 20).notNullable()
      table.string('model').notNullable()
      // Criptografado com AES-256-GCM (ver auth_cipher.ts)
      table.text('api_key').nullable()
      table.string('base_url', 500).nullable()
      table.string('host').nullable()
      table.integer('port').nullable()
      table.text('system_prompt').nullable()
      /** Quantas mensagens anteriores do chat vão como contexto */
      table.smallint('context_messages').notNullable().defaultTo(20)
      table.integer('max_tokens').notNullable().defaultTo(1024)

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })

    /**
     * Busca textual nas mensagens: coluna gerada com o tsvector do texto
     * (dicionário português) e índice GIN. Consultar com
     * `search_vector @@ websearch_to_tsquery('portuguese', ?)`.
     */
    this.schema.raw(`
      ALTER TABLE whatsapp_messages
      ADD COLUMN search_vector tsvector
      GENERATED ALWAYS AS (to_tsvector('portuguese', coalesce(text, ''))) STORED
    `)
    this.schema.raw(
      'CREATE INDEX whatsapp_messages_search_vector_index ON whatsapp_messages USING GIN (search_vector)'
    )
  }

  async down() {
    this.schema.raw('DROP INDEX IF EXISTS whatsapp_messages_search_vector_index')
    this.schema.alterTable('whatsapp_messages', (table) => {
      table.dropColumn('search_vector')
    })
    this.schema.dropTable('whatsapp_ai_settings')
    this.schema.alterTable('whatsapp_chats', (table) => {
      table.dropColumn('ai_enabled')
    })
  }
}
