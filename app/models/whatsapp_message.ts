import { WhatsappMessageSchema } from '#database/schema'
import { column } from '@adonisjs/lucid/orm'
import { compose } from '@adonisjs/core/helpers'
import { BufferJSON, type WAMessage } from 'baileys'
import { withSession } from '#models/mixins/with_session'
import { bigintColumn, jsonColumn } from '#models/mixins/columns'
import WhatsappChat from '#models/whatsapp_chat'
import WhatsappMessageReaction from '#models/whatsapp_message_reaction'
import WhatsappMessageReceipt from '#models/whatsapp_message_receipt'
import WhatsappPollVote from '#models/whatsapp_poll_vote'

export type WhatsappMediaType = 'image' | 'video' | 'audio' | 'document' | 'sticker'
export type WhatsappMediaStatus = 'pending' | 'downloaded' | 'skipped' | 'failed'

/**
 * Mensagem salva (sem criptografia). Única por
 * `(session_key, chat_jid, message_id, from_me)`.
 *
 * - `status`: 0 erro, 1 pendente, 2 enviada, 3 entregue, 4 lida, 5 ouvida.
 * - `raw`: o `WAMessage` completo do Baileys; use `toWAMessage()`.
 * - Mídias ficam em disco (`mediaPath`, relativo a `WHATSAPP_MEDIA_PATH`).
 */
export default class WhatsappMessage extends compose(WhatsappMessageSchema, withSession) {
  static table = 'whatsapp_messages'

  declare mediaType: WhatsappMediaType | null
  declare mediaStatus: WhatsappMediaStatus | null

  @column(bigintColumn)
  declare mediaSize: number | null

  /** Nomes das opções, quando a mensagem é uma enquete. */
  @column(jsonColumn)
  declare pollOptions: string[] | null

  /** Contagem de reações em canais (o WhatsApp não diz quem reagiu). */
  @column(jsonColumn)
  declare reactionCounts: Record<string, number> | null

  /** Mensagem original do Baileys, em JSON com Buffers codificados. */
  @column({ ...jsonColumn, serializeAs: null })
  declare raw: Record<string, unknown> | null

  /** Mensagens de um chat. */
  static forChat(sessionKey: string, chatJid: string) {
    return this.forSession(sessionKey).where('chat_jid', chatJid)
  }

  /** Busca pelo id do WhatsApp dentro do chat. */
  static findByMessageId(sessionKey: string, chatJid: string, messageId: string) {
    return this.forChat(sessionKey, chatJid).where('message_id', messageId).first()
  }

  /** Mídias aguardando download. */
  static pendingMedia(sessionKey: string) {
    return this.forSession(sessionKey).where('media_status', 'pending')
  }

  get hasMedia() {
    return this.mediaType !== null
  }

  get isPoll() {
    return Array.isArray(this.pollOptions) && this.pollOptions.length > 0
  }

  get isDeleted() {
    return this.deletedAt !== null
  }

  get isEdited() {
    return this.editedAt !== null
  }

  get isRead() {
    return (this.status ?? 0) >= 4
  }

  /** URL autenticada para ver/baixar a mídia (só quando já está em disco). */
  get mediaUrl() {
    return this.mediaStatus === 'downloaded' ? `/whatsapp/media/${this.id}` : null
  }

  /** Chave da mensagem no formato do Baileys (para reagir, ler, citar...). */
  get waKey() {
    return {
      remoteJid: this.chatJid,
      id: this.messageId,
      fromMe: this.fromMe,
      participant: this.chatJid.endsWith('@g.us') ? (this.senderJid ?? undefined) : undefined,
    }
  }

  /** Reconstrói o `WAMessage` original (com Buffers) a partir do `raw`. */
  toWAMessage(): WAMessage | undefined {
    if (!this.raw) return undefined
    return JSON.parse(JSON.stringify(this.raw), BufferJSON.reviver) as WAMessage
  }

  chat() {
    return WhatsappChat.forSession(this.sessionKey).where('jid', this.chatJid).first()
  }

  /** Mensagem citada (resposta). */
  quoted() {
    if (!this.quotedMessageId) return Promise.resolve(null)
    return WhatsappMessage.forChat(this.sessionKey, this.chatJid)
      .where('message_id', this.quotedMessageId)
      .first()
  }

  reactions() {
    return WhatsappMessageReaction.forSession(this.sessionKey).where({
      chat_jid: this.chatJid,
      message_id: this.messageId,
    })
  }

  /** Entregas e leituras por pessoa (grupos). */
  receipts() {
    return WhatsappMessageReceipt.forSession(this.sessionKey).where({
      chat_jid: this.chatJid,
      message_id: this.messageId,
    })
  }

  pollVotes() {
    return WhatsappPollVote.forSession(this.sessionKey).where({
      chat_jid: this.chatJid,
      message_id: this.messageId,
    })
  }
}
