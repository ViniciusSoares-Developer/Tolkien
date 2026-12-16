import { BaseSchema } from '@adonisjs/lucid/schema'
import type { Knex } from 'knex'

/**
 * Mídias, recibos por pessoa, enquetes, etiquetas, chamadas, bloqueados,
 * pedidos de entrada em grupos e mapeamento LID <-> número.
 */
export default class extends BaseSchema {
  private sessionKey(table: Knex.CreateTableBuilder) {
    table
      .string('session_key', 64)
      .notNullable()
      .references('key')
      .inTable('whatsapp_sessions')
      .onDelete('CASCADE')
  }

  async up() {
    /** Sessões deslogadas continuam no banco com o histórico. */
    this.schema.alterTable('whatsapp_sessions', (table) => {
      table.timestamp('logged_out_at').nullable()
    })

    this.schema.alterTable('whatsapp_messages', (table) => {
      /** Id da mensagem no servidor (canais usam para views/reações) */
      table.string('server_id').nullable()
      /** image | video | audio | document | sticker */
      table.string('media_type', 20).nullable()
      table.string('media_mime').nullable()
      table.string('media_file_name').nullable()
      table.bigInteger('media_size').nullable()
      /** Caminho relativo à pasta de mídias (WHATSAPP_MEDIA_PATH) */
      table.text('media_path').nullable()
      /** pending | downloaded | failed | skipped */
      table.string('media_status', 12).nullable()
      table.text('media_error').nullable()
      /** Canais: visualizações e contagem de reações por emoji */
      table.integer('views').nullable()
      table.jsonb('reaction_counts').nullable()
      /** Enquetes: nomes das opções */
      table.jsonb('poll_options').nullable()

      table.index(['session_key', 'chat_jid', 'server_id'])
      table.index(['media_status'])
    })

    /** Quem recebeu / leu / ouviu cada mensagem (principalmente em grupos). */
    this.schema.createTable('whatsapp_message_receipts', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('uuidv7()'))
      this.sessionKey(table)
      table.string('chat_jid').notNullable()
      table.string('message_id').notNullable()
      table.string('user_jid').notNullable()
      table.timestamp('delivered_at').nullable()
      table.timestamp('read_at').nullable()
      table.timestamp('played_at').nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.unique(['session_key', 'chat_jid', 'message_id', 'user_jid'])
    })

    /** Voto atual de cada pessoa em cada enquete. */
    this.schema.createTable('whatsapp_poll_votes', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('uuidv7()'))
      this.sessionKey(table)
      table.string('chat_jid').notNullable()
      table.string('message_id').notNullable()
      table.string('voter_jid').notNullable()
      /** Nomes das opções escolhidas (vazio = voto retirado) */
      table.jsonb('options').notNullable()
      table.timestamp('voted_at').nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.unique(['session_key', 'chat_jid', 'message_id', 'voter_jid'])
    })

    /** Etiquetas (WhatsApp Business). */
    this.schema.createTable('whatsapp_labels', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('uuidv7()'))
      this.sessionKey(table)
      table.string('label_id').notNullable()
      table.string('name').nullable()
      table.integer('color').nullable()
      table.string('predefined_id').nullable()
      table.boolean('deleted').notNullable().defaultTo(false)

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.unique(['session_key', 'label_id'])
    })

    this.schema.createTable('whatsapp_label_associations', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('uuidv7()'))
      this.sessionKey(table)
      table.string('label_id').notNullable()
      /** chat | message */
      table.string('type', 10).notNullable()
      table.string('chat_jid').notNullable()
      /** Vazio quando a etiqueta é do chat */
      table.string('message_id').notNullable().defaultTo('')

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.unique(['session_key', 'label_id', 'chat_jid', 'message_id'])
    })

    this.schema.createTable('whatsapp_calls', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('uuidv7()'))
      this.sessionKey(table)
      table.string('call_id').notNullable()
      table.string('chat_jid').notNullable()
      table.string('from_jid').notNullable()
      table.string('group_jid').nullable()
      table.boolean('is_video').notNullable().defaultTo(false)
      table.boolean('is_group').notNullable().defaultTo(false)
      /** offer, ringing, accept, reject, timeout, terminate... (último status) */
      table.string('status', 20).notNullable()
      table.boolean('offline').notNullable().defaultTo(false)
      table.timestamp('started_at').nullable()
      table.timestamp('accepted_at').nullable()
      table.timestamp('ended_at').nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.unique(['session_key', 'call_id'])
    })

    this.schema.createTable('whatsapp_blocklist', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('uuidv7()'))
      this.sessionKey(table)
      table.string('jid').notNullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.unique(['session_key', 'jid'])
    })

    this.schema.createTable('whatsapp_group_join_requests', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('uuidv7()'))
      this.sessionKey(table)
      table.string('group_jid').notNullable()
      table.string('participant_jid').notNullable()
      table.string('participant_pn').nullable()
      /** invite_link | linked_group_join | non_admin_add */
      table.string('method', 30).nullable()
      /** created | revoked | rejected */
      table.string('status', 12).notNullable()
      table.string('author_jid').nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.unique(['session_key', 'group_jid', 'participant_jid'])
    })

    /** O WhatsApp identifica pessoas por LID ou por número; aqui fica o vínculo. */
    this.schema.createTable('whatsapp_lid_mappings', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('uuidv7()'))
      this.sessionKey(table)
      table.string('lid').notNullable()
      table.string('pn').notNullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.unique(['session_key', 'lid'])
      table.index(['session_key', 'pn'])
    })
  }

  async down() {
    this.schema.dropTable('whatsapp_lid_mappings')
    this.schema.dropTable('whatsapp_group_join_requests')
    this.schema.dropTable('whatsapp_blocklist')
    this.schema.dropTable('whatsapp_calls')
    this.schema.dropTable('whatsapp_label_associations')
    this.schema.dropTable('whatsapp_labels')
    this.schema.dropTable('whatsapp_poll_votes')
    this.schema.dropTable('whatsapp_message_receipts')

    this.schema.alterTable('whatsapp_messages', (table) => {
      table.dropIndex(['session_key', 'chat_jid', 'server_id'])
      table.dropIndex(['media_status'])
      table.dropColumns(
        'server_id',
        'media_type',
        'media_mime',
        'media_file_name',
        'media_size',
        'media_path',
        'media_status',
        'media_error',
        'views',
        'reaction_counts',
        'poll_options'
      )
    })
    this.schema.alterTable('whatsapp_sessions', (table) => {
      table.dropColumn('logged_out_at')
    })
  }
}
