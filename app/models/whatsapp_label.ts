import { WhatsappLabelSchema } from '#database/schema'
import { compose } from '@adonisjs/core/helpers'
import { withSession } from '#models/mixins/with_session'
import WhatsappChat from '#models/whatsapp_chat'
import WhatsappLabelAssociation from '#models/whatsapp_label_association'

/** Etiqueta do WhatsApp Business. */
export default class WhatsappLabel extends compose(WhatsappLabelSchema, withSession) {
  static table = 'whatsapp_labels'

  /** Etiquetas não apagadas. */
  static active(sessionKey: string) {
    return this.forSession(sessionKey).where('deleted', false)
  }

  /** Etiquetas aplicadas a um chat. */
  static forChat(sessionKey: string, chatJid: string) {
    return this.active(sessionKey).whereIn(
      'label_id',
      WhatsappLabelAssociation.forSession(sessionKey)
        .where({ chat_jid: chatJid, type: 'chat' })
        .select('label_id')
    )
  }

  associations() {
    return WhatsappLabelAssociation.forSession(this.sessionKey).where('label_id', this.labelId)
  }

  /** Chats marcados com esta etiqueta. */
  chats() {
    return WhatsappChat.forSession(this.sessionKey).whereIn(
      'jid',
      WhatsappLabelAssociation.forSession(this.sessionKey)
        .where({ label_id: this.labelId, type: 'chat' })
        .select('chat_jid')
    )
  }
}
