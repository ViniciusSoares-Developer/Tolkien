import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('whatsapp_messages', (table) => {
      /** Transcrição do áudio, feita sob demanda pela IA ("" = sem fala). */
      table.text('transcript').nullable()
    })
  }

  async down() {
    this.schema.alterTable('whatsapp_messages', (table) => {
      table.dropColumn('transcript')
    })
  }
}
