import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('whatsapp_calls', (table) => {
      /**
       * Vídeo gravado de cada lado (MP4 H.264, sem áudio: o áudio é o WAV):
       * `{ peer?: { path, offsetMs, size, frames, width, height }, local?: {...} }`.
       * `offsetMs` = quando a primeira imagem chegou, contado do início do WAV.
       */
      table.jsonb('recording_video').nullable()
    })
  }

  async down() {
    this.schema.alterTable('whatsapp_calls', (table) => {
      table.dropColumn('recording_video')
    })
  }
}
