import { WhatsappChatSchema } from '#database/schema'
import { compose } from '@adonisjs/core/helpers'
import { DateTime } from 'luxon'
import { withSession } from '#models/mixins/with_session'
import WhatsappContact from '#models/whatsapp_contact'
import WhatsappGroup from '#models/whatsapp_group'
import WhatsappLabel from '#models/whatsapp_label'
import WhatsappMessage from '#models/whatsapp_message'
import WhatsappNewsletter from '#models/whatsapp_newsletter'

export type WhatsappChatType =
  'individual' | 'group' | 'community' | 'newsletter' | 'status' | 'broadcast'

/**
 * Conversa de uma conexão: individual, grupo, comunidade, canal, status ou
 * lista de transmissão. Única por `(session_key, jid)`.
 *
 * As ligações com mensagens, grupo etc. usam a chave composta
 * `(session_key, jid)`, que as relações do Lucid não suportam: por isso são
 * métodos que devolvem a consulta pronta.
 */
export default class WhatsappChat extends compose(WhatsappChatSchema, withSession) {
  static table = 'whatsapp_chats'

  declare type: WhatsappChatType

  static findByJid(sessionKey: string, jid: string) {
    return this.forSession(sessionKey).where('jid', jid).first()
  }

  static findByJidOrFail(sessionKey: string, jid: string) {
    return this.forSession(sessionKey).where('jid', jid).firstOrFail()
  }

  get isGroup() {
    return this.type === 'group' || this.type === 'community'
  }

  get isNewsletter() {
    return this.type === 'newsletter'
  }

  get isPinned() {
    return this.pinnedAt !== null
  }

  get isMuted() {
    return this.mutedUntil !== null && this.mutedUntil > DateTime.now()
  }

  messages() {
    return WhatsappMessage.forChat(this.sessionKey, this.jid)
  }

  /** Últimas mensagens, da mais nova para a mais antiga. */
  latestMessages(limit = 50) {
    return this.messages().orderBy('sent_at', 'desc').limit(limit)
  }

  group() {
    return WhatsappGroup.forSession(this.sessionKey).where('jid', this.jid).first()
  }

  newsletter() {
    return WhatsappNewsletter.forSession(this.sessionKey).where('jid', this.jid).first()
  }

  contact() {
    return WhatsappContact.forSession(this.sessionKey).where('jid', this.jid).first()
  }

  labels() {
    return WhatsappLabel.forChat(this.sessionKey, this.jid)
  }

  /** Zera o contador de não lidas (só no banco; use o service para avisar o WhatsApp). */
  async clearUnread() {
    this.unreadCount = 0
    await this.save()
  }
}
