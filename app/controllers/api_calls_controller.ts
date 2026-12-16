import type { HttpContext } from '@adonisjs/core/http'
import whatsappConfig from '#config/whatsapp'
import { findSessionOrFail } from '#controllers/api_connections_controller'
import { API_CALL_SOCKET_PATH } from '#providers/call_socket_provider'
import env from '#start/env'
import calls from '#services/whatsapp/whatsapp_calls'
import whatsapp from '#services/whatsapp/whatsapp_service'
import { callAnswerValidator, callPlaceValidator } from '#validators/api'

/** Endereço do WebSocket da mídia, a partir de APP_URL ou do próprio pedido. */
function socketUrl(request: HttpContext['request']) {
  const appUrl = env.get('APP_URL')?.replace(/\/+$/, '')
  const origin = appUrl || `${request.protocol()}://${request.host()}`
  return `${origin.replace(/^http/, 'ws')}${API_CALL_SOCKET_PATH}`
}

/**
 * Dados para ligar o cliente à mídia da chamada: o estado dela e um token de
 * uso único para abrir `wss://.../api/v1/calls/ws?token=...`.
 */
function grant(request: HttpContext['request'], key: string, callId: string) {
  const token = calls.issueToken(callId, key)
  return {
    call: calls.get(callId, key),
    token,
    tokenExpiresInMs: whatsappConfig.calls.tokenTtlMs,
    socketUrl: `${socketUrl(request)}?token=${token}`,
  }
}

/**
 * API REST: ligações de voz e vídeo. Estas rotas fazem, atendem e encerram a
 * chamada; o áudio e o vídeo vão pelo WebSocket `/api/v1/calls/ws`.
 */
export default class ApiCallsController {
  /** GET /api/v1/connections/:key/calls — chamadas tocando e em andamento. */
  async index({ params }: HttpContext) {
    const key = String(params.key)
    await findSessionOrFail(key)
    const { ringing, active } = calls.list()
    return {
      data: {
        enabled: calls.enabled,
        ringing: ringing.filter((call) => call.key === key),
        active: active.filter((call) => call.key === key),
      },
    }
  }

  /** GET /api/v1/connections/:key/calls/:callId — estado de uma chamada em andamento. */
  async show({ params }: HttpContext) {
    return { data: calls.get(String(params.callId), String(params.key)) }
  }

  /** POST /api/v1/connections/:key/calls — liga para um contato. */
  async store({ params, request, response }: HttpContext) {
    const key = String(params.key)
    await findSessionOrFail(key)
    const { to, video } = await request.validateUsing(callPlaceValidator)
    const jid = await whatsapp.resolveRecipient(key, to)
    const session = await calls.place(key, jid, { video })
    return response.created({ data: grant(request, key, session.call.id) })
  }

  /** POST /api/v1/connections/:key/calls/:callId/answer */
  async answer({ params, request }: HttpContext) {
    const key = String(params.key)
    const { video } = await request.validateUsing(callAnswerValidator)
    const session = await calls.answer(key, String(params.callId), { video })
    return { data: grant(request, key, session.call.id) }
  }

  /** POST /api/v1/connections/:key/calls/:callId/reject */
  async reject({ params }: HttpContext) {
    await calls.reject(String(params.key), String(params.callId))
    return { data: { rejected: true } }
  }

  /** POST /api/v1/connections/:key/calls/:callId/hangup */
  async hangup({ params }: HttpContext) {
    await calls.hangup(String(params.callId), String(params.key))
    return { data: { ended: true } }
  }

  /** POST /api/v1/connections/:key/calls/:callId/token — novo token para (re)abrir o WebSocket. */
  async token({ params, request }: HttpContext) {
    return { data: grant(request, String(params.key), String(params.callId)) }
  }
}
