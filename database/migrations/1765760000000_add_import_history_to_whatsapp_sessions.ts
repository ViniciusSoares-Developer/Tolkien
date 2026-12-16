import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('whatsapp_sessions', (table) => {
      /**
       * Ao parear, importa o histórico antigo do celular. Desligada, só as
       * mensagens recebidas/enviadas a partir da conexão são salvas.
       */
      table.boolean('import_history').notNullable().defaultTo(true)
    })
  }

  async down() {
    this.schema.alterTable('whatsapp_sessions', (table) => {
      table.dropColumn('import_history')
    })
  }
}
