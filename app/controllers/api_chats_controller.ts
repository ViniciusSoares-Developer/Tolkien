import type { HttpContext } from '@adonisjs/core/http'
import WhatsappError from '#services/whatsapp/whatsapp_error'
import whatsapp from '#services/whatsapp/whatsapp_service'
import { getChat, listChats } from '#services/whatsapp/whatsapp_queries'
import { listChatsValidator, updateChatValidator } from '#validators/api'
import { findSessionOrFail } from '#controllers/api_connections_controller'
import { t } from '#i18n/index'

/**
 * API REST: chats salvos de uma conexão.
 */
export default class ApiChatsController {
  /** GET /api/v1/connections/:key/chats?type=group&search=família */
  async index({ params, request }: HttpContext) {
    const key = String(params.key)
    await findSessionOrFail(key)
    const filters = await request.validateUsing(listChatsValidator, { data: request.qs() })
    return { data: await listChats(key, filters) }
  }

  /** GET /api/v1/connections/:key/chats/:jid */
  async show({ params }: HttpContext) {
    const key = String(params.key)
    await findSessionOrFail(key)
    const chat = await getChat(key, decodeURIComponent(params.jid))
    if (!chat) {
      throw new WhatsappError(t('errors.chatNotFound'), { status: 404, code: 'chat_not_found' })
    }
    return { data: chat }
  }

  /** PATCH /api/v1/connections/:key/chats/:jid — liga/desliga a "Utilização de IA". */
  async update({ params, request }: HttpContext) {
    const key = String(params.key)
    await findSessionOrFail(key)
    const chatJid = decodeURIComponent(params.jid)
    const { aiEnabled } = await request.validateUsing(updateChatValidator)
    await whatsapp.setChatAi(key, chatJid, aiEnabled)
    return { data: await getChat(key, chatJid) }
  }
}
