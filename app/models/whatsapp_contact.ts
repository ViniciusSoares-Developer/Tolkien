import { WhatsappContactSchema } from '#database/schema'
import { compose } from '@adonisjs/core/helpers'
import { withSession } from '#models/mixins/with_session'
import WhatsappChat from '#models/whatsapp_chat'

/** Contato da agenda ou visto em conversas/grupos. */
export default class WhatsappContact extends compose(WhatsappContactSchema, withSession) {
  static table = 'whatsapp_contacts'

  /** Nome de exibição: agenda > perfil > nome verificado > número. */
  get displayName() {
    return this.name || this.notify || this.verifiedName || this.phone || this.jid
  }

  get phone() {
    if (this.phoneNumber) return this.phoneNumber.split('@')[0]
    return this.jid.endsWith('@s.whatsapp.net') ? this.jid.split('@')[0] : null
  }

  get isLid() {
    return this.jid.endsWith('@lid')
  }

  /** Conversa individual com este contato. */
  chat() {
    return WhatsappChat.forSession(this.sessionKey).where('jid', this.jid).first()
  }
}
