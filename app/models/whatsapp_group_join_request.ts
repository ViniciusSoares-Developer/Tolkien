import { WhatsappGroupJoinRequestSchema } from '#database/schema'
import { compose } from '@adonisjs/core/helpers'
import { withSession } from '#models/mixins/with_session'
import WhatsappGroup from '#models/whatsapp_group'

export type WhatsappJoinRequestStatus = 'created' | 'revoked' | 'rejected'

/** Pedido para entrar em um grupo que exige aprovação. */
export default class WhatsappGroupJoinRequest extends compose(
  WhatsappGroupJoinRequestSchema,
  withSession
) {
  static table = 'whatsapp_group_join_requests'

  declare status: WhatsappJoinRequestStatus

  get isPending() {
    return this.status === 'created'
  }

  group() {
    return WhatsappGroup.forSession(this.sessionKey).where('jid', this.groupJid).first()
  }
}
