import type { HttpContext } from '@adonisjs/core/http'
import { setTimeout as sleep } from 'node:timers/promises'
import type { AnyMessageContent, WAMessage } from 'baileys'
import ApiError from '#exceptions/api_error'
import { builders, resolveMedia } from '#services/whatsapp/message_builder'
import { sendStoredMedia } from '#services/whatsapp/media_response'
import whatsapp from '#services/whatsapp/whatsapp_service'
import { listMessages, searchMessages } from '#services/whatsapp/whatsapp_queries'
import {
  listMessagesValidator,
  MESSAGE_TYPES,
  messageValidators,
  searchMessagesValidator,
  transcribeMessageValidator,
  translateMessageValidator,
} from '#validators/api'
import { transcribeMessage, translateMessage } from '#services/whatsapp/message_ai'
import { findSessionOrFail } from '#controllers/api_connections_controller'
import { t } from '#i18n/index'

/** Resposta padrão de envio. */
function sent(message: WAMessage | undefined, chatJid: string, type: string) {
  return {
    messageId: message?.key.id ?? null,
    chatJid: message?.key.remoteJid ?? chatJid,
    fromMe: true,
    type,
    status: 'pending',
    timestamp: message?.messageTimestamp
      ? new Date(Number(message.messageTimestamp) * 1000).toISOString()
      : new Date().toISOString(),
  }
}

/** Troca a URL de mídia das telas pela URL da API. */
const apiMediaUrl = (url: string | null) =>
  url ? url.replace('/whatsapp/media/', '/api/v1/media/') : null

/**
 * API REST: envio e leitura de mensagens.
 */
export default class ApiMessagesController {
  /**
   * POST /api/v1/connections/:key/messages
   * Um endpoint para todos os tipos: o campo `type` escolhe o formato.
   */
  async store({ params, request, response }: HttpContext) {
    const key = String(params.key)
    await findSessionOrFail(key)

    const type = String(request.input('type') ?? 'text') as keyof typeof messageValidators
    if (!MESSAGE_TYPES.includes(type)) {
      throw ApiError.badRequest(
        t('errors.invalidMessageType', { types: MESSAGE_TYPES.join(', ') }),
        'invalid_message_type'
      )
    }

    // Multipart: o arquivo vem em `file`; JSON: em `media`.
    const input = { ...request.all(), file: request.file('file') ?? undefined }
    const to = (value: string) => whatsapp.resolveRecipient(key, value)

    let message: WAMessage | undefined
    let chatJid: string
    switch (type) {
      case 'reaction': {
        const p = await messageValidators.reaction.validate(input)
        chatJid = await to(p.to)
        message = await whatsapp.sendReaction(key, chatJid, p.messageId, p.emoji ?? '')
        break
      }
      case 'edit': {
        const p = await messageValidators.edit.validate(input)
        chatJid = await to(p.to)
        message = await whatsapp.editMessage(key, chatJid, p.messageId, p.text)
        break
      }
      case 'delete': {
        const p = await messageValidators.delete.validate(input)
        chatJid = await to(p.to)
        message = await whatsapp.deleteMessage(key, chatJid, p.messageId)
        break
      }
      case 'forward': {
        const p = await messageValidators.forward.validate(input)
        chatJid = await to(p.to)
        message = await whatsapp.forwardMessage(key, await to(p.from), p.messageId, chatJid)
        break
      }
      case 'album': {
        const p = await messageValidators.album.validate(input)
        chatJid = await to(p.to)
        const items = p.items.map((item) => ({
          type: item.type,
          upload: resolveMedia({ media: item.media }),
          caption: item.caption,
        }))
        message = await whatsapp.sendAlbum(key, chatJid, items, { quotedId: p.quotedId })
        break
      }
      case 'pin': {
        const p = await messageValidators.pin.validate(input)
        chatJid = await to(p.to)
        message = await whatsapp.pinMessage(key, chatJid, p.messageId, {
          unpin: p.unpin,
          duration: p.duration,
        })
        break
      }
      default: {
        const p = await messageValidators[type].validate(input)
        chatJid = await to(p.to)
        const build = builders[type] as (payload: typeof p) => AnyMessageContent
        const content = build(p)

        if (p.delayMs) {
          const presence = type === 'audio' ? 'recording' : 'composing'
          await whatsapp.sendPresence(key, presence, chatJid).catch(() => {})
          await sleep(p.delayMs)
          await whatsapp.sendPresence(key, 'paused', chatJid).catch(() => {})
        }
        message = await whatsapp.send(key, chatJid, content, { quotedId: p.quotedId })
      }
    }

    return response.created({ data: sent(message, chatJid, type) })
  }

  /** GET /api/v1/connections/:key/chats/:jid/messages?limit=50 */
  async index({ params, request }: HttpContext) {
    const key = String(params.key)
    await findSessionOrFail(key)
    const { limit = 50 } = await request.validateUsing(listMessagesValidator, {
      data: request.qs(),
    })
    const chatJid = decodeURIComponent(params.jid)
    const { messages, hasMore } = await listMessages(key, chatJid, limit)

    return {
      data: messages.map((m) => ({
        ...m,
        media: m.media ? { ...m.media, url: apiMediaUrl(m.media.url) } : null,
      })),
      meta: { limit, hasMore },
    }
  }

  /**
   * GET /api/v1/connections/:key/messages/search?q=boleto&chatJid=...
   * Busca textual (tsvector, português) em todas as mensagens ou num chat.
   */
  async search({ params, request }: HttpContext) {
    const key = String(params.key)
    await findSessionOrFail(key)
    const {
      q,
      chatJid,
      limit = 50,
    } = await request.validateUsing(searchMessagesValidator, {
      data: request.qs(),
    })
    const results = await searchMessages(key, { q, chatJid, limit })
    return { data: results, meta: { q, limit } }
  }

  /** POST /api/v1/connections/:key/chats/:jid/read */
  async read({ params }: HttpContext) {
    const key = String(params.key)
    await findSessionOrFail(key)
    const chatJid = decodeURIComponent(params.jid)
    await whatsapp.markChatRead(key, chatJid)
    return { data: { chatJid, read: true } }
  }

  /** POST /api/v1/connections/:key/chats/:jid/messages/:messageId/transcribe */
  async transcribe({ params, request }: HttpContext) {
    const key = String(params.key)
    await findSessionOrFail(key)
    const { force } = await request.validateUsing(transcribeMessageValidator)
    const data = await transcribeMessage(
      key,
      decodeURIComponent(params.jid),
      decodeURIComponent(params.messageId),
      { force }
    )
    return { data }
  }

  /** POST /api/v1/connections/:key/chats/:jid/messages/:messageId/translate */
  async translate({ params, request }: HttpContext) {
    const key = String(params.key)
    await findSessionOrFail(key)
    const { language } = await request.validateUsing(translateMessageValidator)
    const data = await translateMessage(
      key,
      decodeURIComponent(params.jid),
      decodeURIComponent(params.messageId),
      language
    )
    return { data }
  }

  /** GET /api/v1/media/:id */
  async media(ctx: HttpContext) {
    return sendStoredMedia(ctx, String(ctx.params.id))
  }
}
