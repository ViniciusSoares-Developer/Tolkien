import { WhatsappBlocklistSchema } from '#database/schema'
import { compose } from '@adonisjs/core/helpers'
import { withSession } from '#models/mixins/with_session'
import WhatsappContact from '#models/whatsapp_contact'

/** Contato bloqueado na conta. */
export default class WhatsappBlocklist extends compose(WhatsappBlocklistSchema, withSession) {
  static table = 'whatsapp_blocklist'

  contact() {
    return WhatsappContact.forSession(this.sessionKey).where('jid', this.jid).first()
  }
}
