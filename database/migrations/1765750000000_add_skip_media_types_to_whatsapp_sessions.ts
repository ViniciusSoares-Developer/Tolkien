import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('whatsapp_sessions', (table) => {
      /**
       * Tipos de mídia que NÃO são baixados para o disco (a mensagem é salva,
       * com `media_status = 'skipped'`): image, video, audio, document, sticker.
       */
      table.jsonb('skip_media_types').notNullable().defaultTo('[]')
    })
  }

  async down() {
    this.schema.alterTable('whatsapp_sessions', (table) => {
      table.dropColumn('skip_media_types')
    })
  }
}
