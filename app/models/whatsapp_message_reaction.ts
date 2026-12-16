import { WhatsappMessageReactionSchema } from '#database/schema'
import { compose } from '@adonisjs/core/helpers'
import { withSession } from '#models/mixins/with_session'
import WhatsappMessage from '#models/whatsapp_message'

/** Reação (emoji) de uma pessoa a uma mensagem. Uma por pessoa. */
export default class WhatsappMessageReaction extends compose(
  WhatsappMessageReactionSchema,
  withSession
) {
  static table = 'whatsapp_message_reactions'

  message() {
    return WhatsappMessage.forChat(this.sessionKey, this.chatJid)
      .where('message_id', this.messageId)
      .first()
  }
}
