import type { HttpContext } from '@adonisjs/core/http'
import type { AnyMessageContent } from 'baileys'
import WhatsappAiSetting from '#models/whatsapp_ai_setting'
import { sendStoredMedia } from '#services/whatsapp/media_response'
import whatsapp from '#services/whatsapp/whatsapp_service'
import calls from '#services/whatsapp/whatsapp_calls'
import {
  getChat,
  getConnection,
  listMessages,
  messagePosition,
  searchMessages,
} from '#services/whatsapp/whatsapp_queries'
import { pollValidator, reactionValidator, sendMessageValidator } from '#validators/whatsapp'
import {
  chatSearchValidator,
  transcribeMessageValidator,
  translateMessageValidator,
  updateChatValidator,
} from '#validators/api'
import { transcribeMessage, translateMessage } from '#services/whatsapp/message_ai'
import { t } from '#i18n/index'

const PAGE_SIZE = 50
const MAX_LIMIT = 1000
/** Mensagens mais recentes carregadas além da mensagem em foco. */
const FOCUS_MARGIN = 10
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Um chat do WhatsApp: mensagens, envio, reações, enquetes, histórico
 * antigo e mídias.
 */
export default class WhatsappChatsController {
  async show({ inertia, params, request, response }: HttpContext) {
    const key = params.key as string
    const chatJid = decodeURIComponent(params.jid)

    const connection = await getConnection(key)
    const chat = connection ? await getChat(key, chatJid) : null
    if (!connection || !chat) return response.redirect().toRoute('whatsapp.show', { key })

    let limit = Math.min(
      Math.max(Number(request.input('limit', PAGE_SIZE)) || PAGE_SIZE, 1),
      MAX_LIMIT
    )

    // ?message=<id da linha>: carrega mensagens até ela, para a tela rolar até lá.
    const focus = String(request.input('message', ''))
    let focusId: string | null = null
    if (UUID.test(focus)) {
      const position = await messagePosition(key, chatJid, focus)
      if (position !== null && position <= MAX_LIMIT) {
        limit = Math.max(limit, Math.min(position + FOCUS_MARGIN, MAX_LIMIT))
        focusId = focus
      }
    }

    const { messages, hasMore } = await listMessages(key, chatJid, limit)

    return inertia.render('whatsapp/chat', {
      connection: {
        key,
        status: connection.status,
        active: connection.active,
        aiConfigured: !!(await WhatsappAiSetting.findForSession(key)),
        callsEnabled: calls.enabled,
      },
      chat,
      messages,
      hasMore,
      limit,
      focusId,
    })
  }

  /** Busca textual nas mensagens deste chat (JSON). */
  async search({ params, request }: HttpContext) {
    const { q } = await request.validateUsing(chatSearchValidator)
    const data = await searchMessages(params.key as string, {
      q,
      chatJid: decodeURIComponent(params.jid),
      limit: 100,
    })
    return { data }
  }

  /** Liga/desliga a "Utilização de IA" do chat. */
  async ai({ params, request, response, session }: HttpContext) {
    const { aiEnabled } = await request.validateUsing(updateChatValidator)
    try {
      await whatsapp.setChatAi(params.key as string, decodeURIComponent(params.jid), aiEnabled)
      session.flash('success', aiEnabled ? t('flash.aiChatOn') : t('flash.aiChatOff'))
    } catch (error) {
      session.flash('error', (error as Error).message)
    }
    return response.redirect().back()
  }

  async send({ params, request, response, session }: HttpContext) {
    const key = params.key as string
    const chatJid = decodeURIComponent(params.jid)
    const { text, quotedId, file, asDocument } = await request.validateUsing(sendMessageValidator)

    if (!text && !file) {
      session.flash('error', t('flash.messageEmpty'))
      return response.redirect().back()
    }

    try {
      let content: AnyMessageContent
      if (file?.tmpPath) {
        const mimetype = `${file.type}/${file.subtype}`
        const media = { url: file.tmpPath }
        const fileName = file.clientName
        if (!asDocument && file.type === 'image') {
          content = { image: media, caption: text, mimetype }
        } else if (!asDocument && file.type === 'video') {
          content = { video: media, caption: text, mimetype }
        } else if (!asDocument && file.type === 'audio') {
          content = { audio: media, mimetype }
        } else {
          content = { document: media, mimetype, fileName, caption: text }
        }
      } else {
        content = { text: text! }
      }

      await whatsapp.send(key, chatJid, content, { quotedId })
      // Áudio não tem legenda: o texto vai numa mensagem separada.
      if (file?.type === 'audio' && !asDocument && text) {
        await whatsapp.sendText(key, chatJid, text)
      }
    } catch (error) {
      session.flash('error', t('flash.sendFailed', { message: (error as Error).message }))
    }
    return response.redirect().back()
  }

  async react({ params, request, response, session }: HttpContext) {
    const { emoji } = await request.validateUsing(reactionValidator)
    try {
      await whatsapp.sendReaction(
        params.key,
        decodeURIComponent(params.jid),
        decodeURIComponent(params.messageId),
        emoji
      )
    } catch (error) {
      session.flash('error', (error as Error).message)
    }
    return response.redirect().back()
  }

  async poll({ params, request, response, session }: HttpContext) {
    const { name, options, multiple } = await request.validateUsing(pollValidator)
    try {
      await whatsapp.send(params.key, decodeURIComponent(params.jid), {
        poll: { name, values: options, selectableCount: multiple ? options.length : 1 },
      })
    } catch (error) {
      session.flash('error', (error as Error).message)
    }
    return response.redirect().back()
  }

  /** Pede ao celular mensagens mais antigas deste chat. */
  async history({ params, response, session }: HttpContext) {
    try {
      await whatsapp.fetchOlderMessages(params.key, decodeURIComponent(params.jid))
      session.flash('success', t('flash.historyRequested'))
    } catch (error) {
      session.flash('error', (error as Error).message)
    }
    return response.redirect().back()
  }

  async read({ params, response, session }: HttpContext) {
    try {
      await whatsapp.markChatRead(params.key, decodeURIComponent(params.jid))
    } catch (error) {
      session.flash('error', (error as Error).message)
    }
    return response.redirect().back()
  }

  /** Transcreve o áudio de uma mensagem (JSON, chamado com fetch pela tela). */
  async transcribe({ params, request }: HttpContext) {
    const { force } = await request.validateUsing(transcribeMessageValidator)
    const data = await transcribeMessage(
      params.key as string,
      decodeURIComponent(params.jid),
      decodeURIComponent(params.messageId),
      { force }
    )
    return { data }
  }

  /** Traduz o texto (ou a transcrição) de uma mensagem (JSON). */
  async translate({ params, request }: HttpContext) {
    const { language } = await request.validateUsing(translateMessageValidator)
    const data = await translateMessage(
      params.key as string,
      decodeURIComponent(params.jid),
      decodeURIComponent(params.messageId),
      language
    )
    return { data }
  }

  /** Serve uma mídia baixada (só para usuários logados). */
  async media(ctx: HttpContext) {
    return sendStoredMedia(ctx, String(ctx.params.id))
  }
}
