import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('whatsapp_calls', (table) => {
      /** `incoming` (recebida) ou `outgoing` (feita pelo sistema). */
      table.string('direction', 10).notNullable().defaultTo('incoming')
      /** Número de quem ligou, quando o WhatsApp manda só o LID. */
      table.string('caller_pn').nullable()
      /** Quem encerrou: local (nós), peer (o outro lado), media (falha de mídia), connection (queda). */
      table.string('end_reason', 20).nullable()
    })
  }

  async down() {
    this.schema.alterTable('whatsapp_calls', (table) => {
      table.dropColumn('direction')
      table.dropColumn('caller_pn')
      table.dropColumn('end_reason')
    })
  }
}
