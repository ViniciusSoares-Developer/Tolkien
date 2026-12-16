import { WhatsappNewsletterSchema } from '#database/schema'
import { compose } from '@adonisjs/core/helpers'
import { withSession } from '#models/mixins/with_session'
import WhatsappChat from '#models/whatsapp_chat'
import WhatsappMessage from '#models/whatsapp_message'

/** Canal do WhatsApp. */
export default class WhatsappNewsletter extends compose(WhatsappNewsletterSchema, withSession) {
  static table = 'whatsapp_newsletters'

  get isVerified() {
    return this.verification === 'VERIFIED'
  }

  /** A conta pode publicar no canal. */
  get canPost() {
    return this.role === 'OWNER' || this.role === 'ADMIN'
  }

  chat() {
    return WhatsappChat.forSession(this.sessionKey).where('jid', this.jid).first()
  }

  messages() {
    return WhatsappMessage.forChat(this.sessionKey, this.jid)
  }
}
