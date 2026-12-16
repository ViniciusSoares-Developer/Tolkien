import { WhatsappGroupSchema } from '#database/schema'
import { compose } from '@adonisjs/core/helpers'
import { withSession } from '#models/mixins/with_session'
import WhatsappChat from '#models/whatsapp_chat'
import WhatsappGroupJoinRequest from '#models/whatsapp_group_join_request'
import WhatsappGroupParticipant from '#models/whatsapp_group_participant'

/**
 * Metadados de um grupo ou comunidade. Uma comunidade é um grupo com
 * `isCommunity`; os grupos dela apontam para ela em `communityJid`.
 */
export default class WhatsappGroup extends compose(WhatsappGroupSchema, withSession) {
  static table = 'whatsapp_groups'

  static findByJid(sessionKey: string, jid: string) {
    return this.forSession(sessionKey).where('jid', jid).first()
  }

  get name() {
    return this.subject ?? this.jid
  }

  chat() {
    return WhatsappChat.forSession(this.sessionKey).where('jid', this.jid).first()
  }

  participants() {
    return WhatsappGroupParticipant.forSession(this.sessionKey).where('group_jid', this.jid)
  }

  admins() {
    return this.participants().whereIn('role', ['admin', 'superadmin'])
  }

  joinRequests() {
    return WhatsappGroupJoinRequest.forSession(this.sessionKey).where('group_jid', this.jid)
  }

  /** Comunidade à qual o grupo pertence. */
  community() {
    if (!this.communityJid) return Promise.resolve(null)
    return WhatsappGroup.findByJid(this.sessionKey, this.communityJid)
  }

  /** Grupos de uma comunidade (vazio para grupos comuns). */
  communityGroups() {
    return WhatsappGroup.forSession(this.sessionKey).where('community_jid', this.jid)
  }
}
