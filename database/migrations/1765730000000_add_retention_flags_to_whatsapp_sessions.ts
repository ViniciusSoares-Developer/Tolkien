import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('whatsapp_sessions', (table) => {
      /** Mensagem apagada para todos: mantém o conteúdo (só marca `deleted_at`). */
      table.boolean('keep_deleted_messages').notNullable().defaultTo(true)
      /** Deslogou (pela tela, API ou celular): mantém contatos, chats, mensagens e mídias. */
      table.boolean('keep_data_on_logout').notNullable().defaultTo(true)
    })
  }

  async down() {
    this.schema.alterTable('whatsapp_sessions', (table) => {
      table.dropColumns('keep_deleted_messages', 'keep_data_on_logout')
    })
  }
}
