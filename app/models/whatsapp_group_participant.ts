import { WhatsappGroupParticipantSchema } from '#database/schema'
import { compose } from '@adonisjs/core/helpers'
import { withSession } from '#models/mixins/with_session'
import WhatsappContact from '#models/whatsapp_contact'
import WhatsappGroup from '#models/whatsapp_group'

export type WhatsappParticipantRole = 'superadmin' | 'admin' | 'member'

/** Participante de um grupo ou comunidade. */
export default class WhatsappGroupParticipant extends compose(
  WhatsappGroupParticipantSchema,
  withSession
) {
  static table = 'whatsapp_group_participants'

  declare role: WhatsappParticipantRole

  get isAdmin() {
    return this.role === 'admin' || this.role === 'superadmin'
  }

  group() {
    return WhatsappGroup.forSession(this.sessionKey).where('jid', this.groupJid).first()
  }

  contact() {
    return WhatsappContact.forSession(this.sessionKey)
      .whereIn('jid', [this.participantJid, this.lid, this.phoneNumber].filter(Boolean) as string[])
      .first()
  }
}
