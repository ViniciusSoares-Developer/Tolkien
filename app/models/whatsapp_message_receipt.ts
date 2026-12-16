import { WhatsappMessageReceiptSchema } from '#database/schema'
import { compose } from '@adonisjs/core/helpers'
import { withSession } from '#models/mixins/with_session'
import WhatsappMessage from '#models/whatsapp_message'

/**
 * Confirmação de entrega/leitura de uma mensagem por uma pessoa (grupos).
 * Cada momento guarda a primeira vez em que aconteceu.
 */
export default class WhatsappMessageReceipt extends compose(
  WhatsappMessageReceiptSchema,
  withSession
) {
  static table = 'whatsapp_message_receipts'

  get isRead() {
    return this.readAt !== null || this.playedAt !== null
  }

  message() {
    return WhatsappMessage.forChat(this.sessionKey, this.chatJid)
      .where('message_id', this.messageId)
      .first()
  }
}
