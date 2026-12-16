import { WhatsappPollVoteSchema } from '#database/schema'
import { column } from '@adonisjs/lucid/orm'
import { compose } from '@adonisjs/core/helpers'
import { withSession } from '#models/mixins/with_session'
import { jsonColumn } from '#models/mixins/columns'
import WhatsappMessage from '#models/whatsapp_message'

/** Voto atual de uma pessoa numa enquete (nomes das opções escolhidas). */
export default class WhatsappPollVote extends compose(WhatsappPollVoteSchema, withSession) {
  static table = 'whatsapp_poll_votes'

  @column(jsonColumn)
  declare options: string[]

  poll() {
    return WhatsappMessage.forChat(this.sessionKey, this.chatJid)
      .where('message_id', this.messageId)
      .first()
  }
}
