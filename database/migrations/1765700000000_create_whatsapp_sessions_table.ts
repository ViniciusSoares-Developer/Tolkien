import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    /**
     * Uma linha por conexão do WhatsApp. A `key` é gerada no momento
     * em que a conexão é criada e identifica a sessão para sempre.
     */
    this.schema.createTable('whatsapp_sessions', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('uuidv7()'))
      table.string('key', 64).notNullable().unique()
      table.string('status', 20).notNullable().defaultTo('connecting')
      table.string('jid').nullable()
      table.string('push_name').nullable()
      // Criptografado com AES-256-GCM (ver auth_cipher.ts)
      table.text('creds').nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })

    /**
     * Chaves de sinal (pre-keys, sessions, sender-keys...) de cada conexão.
     */
    this.schema.createTable('whatsapp_auth_keys', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('uuidv7()'))
      table
        .string('session_key', 64)
        .notNullable()
        .references('key')
        .inTable('whatsapp_sessions')
        .onDelete('CASCADE')
      table.string('type', 40).notNullable()
      table.string('key_id', 255).notNullable()
      // Criptografado com AES-256-GCM (ver auth_cipher.ts)
      table.text('value').notNullable()

      table.unique(['session_key', 'type', 'key_id'])
    })
  }

  async down() {
    this.schema.dropTable('whatsapp_auth_keys')
    this.schema.dropTable('whatsapp_sessions')
  }
}
