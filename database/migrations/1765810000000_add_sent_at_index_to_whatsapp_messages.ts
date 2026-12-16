import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Índice por data de envio, para o painel contar as mensagens das últimas
 * 24 horas sem ler a tabela inteira. CONCURRENTLY não trava as gravações
 * enquanto o índice é criado (e não pode rodar dentro de uma transação).
 */
export default class extends BaseSchema {
  static disableTransactions = true

  async up() {
    this.defer(async (db) => {
      await db.rawQuery(
        'CREATE INDEX CONCURRENTLY IF NOT EXISTS whatsapp_messages_sent_at_index ON whatsapp_messages (sent_at)'
      )
    })
  }

  async down() {
    this.defer(async (db) => {
      await db.rawQuery('DROP INDEX CONCURRENTLY IF EXISTS whatsapp_messages_sent_at_index')
    })
  }
}
