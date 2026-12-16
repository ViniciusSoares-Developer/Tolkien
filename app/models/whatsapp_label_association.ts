import { WhatsappLabelAssociationSchema } from '#database/schema'
import { compose } from '@adonisjs/core/helpers'
import { withSession } from '#models/mixins/with_session'
import WhatsappChat from '#models/whatsapp_chat'
import WhatsappLabel from '#models/whatsapp_label'
import WhatsappMessage from '#models/whatsapp_message'

/**
 * Etiqueta aplicada a um chat (`type = 'chat'`, `messageId = ''`) ou a
 * uma mensagem (`type = 'message'`).
 */
export default class WhatsappLabelAssociation extends compose(
  WhatsappLabelAssociationSchema,
  withSession
) {
  static table = 'whatsapp_label_associations'

  declare type: 'chat' | 'message'

  label() {
    return WhatsappLabel.forSession(this.sessionKey).where('label_id', this.labelId).first()
  }

  chat() {
    return WhatsappChat.forSession(this.sessionKey).where('jid', this.chatJid).first()
  }

  message() {
    if (this.type !== 'message') return Promise.resolve(null)
    return WhatsappMessage.forChat(this.sessionKey, this.chatJid)
      .where('message_id', this.messageId)
      .first()
  }
}
