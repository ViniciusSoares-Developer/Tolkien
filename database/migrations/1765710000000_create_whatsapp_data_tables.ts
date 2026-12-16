import { BaseSchema } from '@adonisjs/lucid/schema'
import type { Knex } from 'knex'

/**
 * Dados sincronizados de cada conexão do WhatsApp. Toda tabela é isolada
 * por `session_key` e é apagada junto com a sessão (ON DELETE CASCADE).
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
    this.schema.createTable('whatsapp_contacts', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('uuidv7()'))
      this.sessionKey(table)
      table.string('jid').notNullable()
      table.string('lid').nullable()
      table.string('phone_number').nullable()
      /** Nome salvo na agenda do aparelho */
      table.string('name').nullable()
      /** Nome que o próprio contato definiu (push name) */
      table.string('notify').nullable()
      table.string('verified_name').nullable()
      table.string('username').nullable()
      table.text('img_url').nullable()
      table.text('status').nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.unique(['session_key', 'jid'])
    })

    this.schema.createTable('whatsapp_chats', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('uuidv7()'))
      this.sessionKey(table)
      table.string('jid').notNullable()
      /** individual | group | community | newsletter | broadcast */
      table.string('type', 20).notNullable()
      table.string('name').nullable()
      table.integer('unread_count').nullable()
      table.boolean('archived').nullable()
      table.timestamp('pinned_at').nullable()
      table.timestamp('muted_until').nullable()
      table.boolean('read_only').nullable()
      table.integer('ephemeral_expiration').nullable()
      table.timestamp('last_message_at').nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.unique(['session_key', 'jid'])
      table.index(['session_key', 'type', 'last_message_at'])
    })

    /**
     * Grupos e comunidades. No WhatsApp uma comunidade é um grupo "pai"
     * (`is_community = true`); os grupos que fazem parte dela apontam para
     * ela em `community_jid`, e o grupo de avisos tem `is_community_announce`.
     */
    this.schema.createTable('whatsapp_groups', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('uuidv7()'))
      this.sessionKey(table)
      table.string('jid').notNullable()
      table.string('subject').nullable()
      table.text('description').nullable()
      table.string('owner_jid').nullable()
      table.boolean('is_community').notNullable().defaultTo(false)
      table.boolean('is_community_announce').notNullable().defaultTo(false)
      table.string('community_jid').nullable()
      /** Só admins enviam mensagens (announce) */
      table.boolean('admins_only_send').nullable()
      /** Só admins editam dados do grupo (restrict) */
      table.boolean('admins_only_edit').nullable()
      table.boolean('join_approval').nullable()
      table.boolean('member_add_mode').nullable()
      table.integer('size').nullable()
      table.integer('ephemeral_duration').nullable()
      table.string('invite_code').nullable()
      table.string('addressing_mode', 10).nullable()
      table.timestamp('group_created_at').nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.unique(['session_key', 'jid'])
      table.index(['session_key', 'community_jid'])
    })

    this.schema.createTable('whatsapp_group_participants', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('uuidv7()'))
      this.sessionKey(table)
      table.string('group_jid').notNullable()
      table.string('participant_jid').notNullable()
      table.string('phone_number').nullable()
      table.string('lid').nullable()
      /** member | admin | superadmin */
      table.string('role', 12).notNullable().defaultTo('member')

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.unique(['session_key', 'group_jid', 'participant_jid'])
    })

    /** Canais (newsletters) */
    this.schema.createTable('whatsapp_newsletters', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('uuidv7()'))
      this.sessionKey(table)
      table.string('jid').notNullable()
      table.string('name').nullable()
      table.text('description').nullable()
      table.string('invite_code').nullable()
      table.integer('subscribers').nullable()
      table.string('verification', 12).nullable()
      /** OWNER | ADMIN | SUBSCRIBER | GUEST */
      table.string('role', 12).nullable()
      table.boolean('muted').nullable()
      table.text('picture_url').nullable()
      table.timestamp('newsletter_created_at').nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.unique(['session_key', 'jid'])
    })

    this.schema.createTable('whatsapp_messages', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('uuidv7()'))
      this.sessionKey(table)
      table.string('chat_jid').notNullable()
      table.string('message_id').notNullable()
      table.boolean('from_me').notNullable()
      /** Autor: o participante em grupos, o próprio chat em conversas individuais */
      table.string('sender_jid').nullable()
      table.string('push_name').nullable()
      /** conversation, imageMessage, ... ou "system" para avisos (entrou, saiu...) */
      table.string('type', 60).nullable()
      table.text('text').nullable()
      /** WebMessageInfo.Status: 0 erro, 1 pendente, 2 servidor, 3 entregue, 4 lida, 5 tocada */
      table.smallint('status').nullable()
      table.string('quoted_message_id').nullable()
      table.timestamp('sent_at').nullable()
      table.timestamp('edited_at').nullable()
      table.timestamp('deleted_at').nullable()
      /** Mensagem completa do Baileys (para mídia, botões, etc.) */
      table.jsonb('raw').nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.unique(['session_key', 'chat_jid', 'message_id', 'from_me'])
      table.index(['session_key', 'chat_jid', 'sent_at'])
    })

    this.schema.createTable('whatsapp_message_reactions', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('uuidv7()'))
      this.sessionKey(table)
      table.string('chat_jid').notNullable()
      table.string('message_id').notNullable()
      table.string('sender_jid').notNullable()
      table.string('emoji', 32).notNullable()
      table.timestamp('reacted_at').nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.unique(['session_key', 'chat_jid', 'message_id', 'sender_jid'])
    })
  }

  async down() {
    this.schema.dropTable('whatsapp_message_reactions')
    this.schema.dropTable('whatsapp_messages')
    this.schema.dropTable('whatsapp_newsletters')
    this.schema.dropTable('whatsapp_group_participants')
    this.schema.dropTable('whatsapp_groups')
    this.schema.dropTable('whatsapp_chats')
    this.schema.dropTable('whatsapp_contacts')
  }
}
