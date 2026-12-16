import type { HttpContext } from '@adonisjs/core/http'
import QRCode from 'qrcode'
import WhatsappAiSetting from '#models/whatsapp_ai_setting'
import WhatsappSession from '#models/whatsapp_session'
import WhatsappError from '#services/whatsapp/whatsapp_error'
import whatsapp from '#services/whatsapp/whatsapp_service'
import {
  connectionStats,
  getConnection,
  listConnections,
} from '#services/whatsapp/whatsapp_queries'
import {
  aiSettingsValidator,
  checkNumbersValidator,
  createConnectionValidator,
  pairingCodeValidator,
  presenceValidator,
  updateConnectionValidator,
} from '#validators/api'

/** Garante que a conexão existe no banco. */
export async function findSessionOrFail(key: string) {
  const session = await WhatsappSession.findByKey(key)
  if (!session) throw WhatsappError.connectionNotFound(key)
  return session
}

/** Conexão no formato da API, com o QR em texto e como imagem. */
async function present(key: string) {
  const connection = await getConnection(key)
  if (!connection) throw WhatsappError.connectionNotFound(key)
  const qr = whatsapp.getQr(key) ?? null
  return { ...connection, qr, qrImage: connection.qr }
}

/**
 * API REST: conexões do WhatsApp (criar, parear, consultar e encerrar).
 */
export default class ApiConnectionsController {
  /** GET /api/v1/connections */
  async index() {
    return { data: await listConnections() }
  }

  /**
   * POST /api/v1/connections
   * Cria a conexão e devolve o QR code, ou o código de pareamento quando
   * `phone` é informado.
   */
  async store({ request, response }: HttpContext) {
    const {
      phone,
      wait = true,
      ...settings
    } = await request.validateUsing(createConnectionValidator)
    const key = await whatsapp.createConnection(settings)

    let pairingCode: string | null = null
    let pairingError: { code: string; message: string } | null = null

    if (phone) {
      try {
        pairingCode = await whatsapp.requestPairingCode(key, phone)
      } catch (error) {
        const err = error as WhatsappError
        pairingError = { code: err.code ?? 'pairing_failed', message: err.message }
      }
    } else if (wait) {
      await whatsapp.waitForQr(key).catch(() => null)
    }

    return response.created({
      data: { ...(await present(key)), pairingCode },
      ...(pairingError ? { error: pairingError } : {}),
    })
  }

  /** GET /api/v1/connections/:key */
  async show({ params }: HttpContext) {
    const key = String(params.key)
    const connection = await present(key)
    return { data: { ...connection, stats: await connectionStats(key) } }
  }

  /**
   * PATCH /api/v1/connections/:key
   * Liga/desliga as flags de retenção (`keepDeletedMessages`, `keepDataOnLogout`).
   */
  async update({ params, request }: HttpContext) {
    const key = String(params.key)
    await findSessionOrFail(key)
    const settings = await request.validateUsing(updateConnectionValidator)
    await whatsapp.updateSettings(key, settings)
    return { data: await present(key) }
  }

  /**
   * GET /api/v1/connections/:key/qr
   * `?format=png` devolve a imagem; `?wait=1` espera o próximo QR (até 20 s).
   */
  async qr({ params, request, response }: HttpContext) {
    const key = String(params.key)
    const session = await findSessionOrFail(key)

    let qr = whatsapp.getQr(key) ?? null
    if (!qr && request.input('wait') && whatsapp.has(key)) {
      qr = await whatsapp.waitForQr(key)
    }
    if (!qr) {
      throw new WhatsappError(
        session.isOpen
          ? 'A conexão já está aberta: não há QR code'
          : 'Nenhum QR code disponível. Use /reconnect para gerar um novo.',
        { status: 404, code: 'qr_not_available' }
      )
    }

    if (request.input('format') === 'png') {
      const png = await QRCode.toBuffer(qr, { margin: 1, width: 400 })
      response.header('Content-Type', 'image/png')
      response.header('Cache-Control', 'no-store')
      return response.send(png)
    }
    return {
      data: {
        key,
        status: session.status,
        qr,
        qrImage: await QRCode.toDataURL(qr, { margin: 1, width: 280 }),
      },
    }
  }

  /** POST /api/v1/connections/:key/pairing-code */
  async pairingCode({ params, request }: HttpContext) {
    const key = String(params.key)
    await findSessionOrFail(key)
    const { phone } = await request.validateUsing(pairingCodeValidator)
    return { data: { key, pairingCode: await whatsapp.requestPairingCode(key, phone) } }
  }

  /** POST /api/v1/connections/:key/reconnect */
  async reconnect({ params }: HttpContext) {
    const key = String(params.key)
    await findSessionOrFail(key)
    await whatsapp.connect(key)
    await whatsapp.waitForQr(key, 10_000).catch(() => null)
    return { data: await present(key) }
  }

  /** POST /api/v1/connections/:key/close — fecha o socket, a sessão continua pareada. */
  async close({ params }: HttpContext) {
    const key = String(params.key)
    await findSessionOrFail(key)
    await whatsapp.disconnect(key)
    return { data: await present(key) }
  }

  /**
   * POST /api/v1/connections/:key/logout — desconecta o aparelho. O histórico
   * é mantido, a não ser que `keepDataOnLogout` esteja desligada.
   */
  async logout({ params }: HttpContext) {
    const key = String(params.key)
    await findSessionOrFail(key)
    await whatsapp.disconnect(key, { logout: true })
    return { data: await present(key) }
  }

  /** DELETE /api/v1/connections/:key — desconecta e apaga todos os dados. */
  async destroy({ params, response }: HttpContext) {
    const key = String(params.key)
    await findSessionOrFail(key)
    await whatsapp.disconnect(key, { purge: true })
    return response.noContent()
  }

  /** GET /api/v1/connections/:key/ai — provedor de IA (a chave nunca é devolvida). */
  async aiShow({ params }: HttpContext) {
    const key = String(params.key)
    await findSessionOrFail(key)
    const settings = await WhatsappAiSetting.findForSession(key)
    return { data: settings?.serializeSettings() ?? null }
  }

  /** PUT /api/v1/connections/:key/ai */
  async aiUpdate({ params, request }: HttpContext) {
    const key = String(params.key)
    await findSessionOrFail(key)
    const input = await request.validateUsing(aiSettingsValidator)
    const settings = await whatsapp.saveAiSettings(key, input)
    return { data: settings.serializeSettings() }
  }

  /** DELETE /api/v1/connections/:key/ai — remove o provedor e desliga a IA nos chats. */
  async aiDestroy({ params, response }: HttpContext) {
    const key = String(params.key)
    await findSessionOrFail(key)
    await whatsapp.deleteAiSettings(key)
    return response.noContent()
  }

  /** POST /api/v1/connections/:key/ai/test — manda uma mensagem de teste à IA. */
  async aiTest({ params }: HttpContext) {
    const key = String(params.key)
    await findSessionOrFail(key)
    return { data: { reply: await whatsapp.testAi(key) } }
  }

  /** POST /api/v1/connections/:key/numbers/check */
  async checkNumbers({ params, request }: HttpContext) {
    const key = String(params.key)
    await findSessionOrFail(key)
    const { numbers } = await request.validateUsing(checkNumbersValidator)
    return { data: await whatsapp.checkNumbers(key, numbers) }
  }

  /** POST /api/v1/connections/:key/presence */
  async presence({ params, request }: HttpContext) {
    const key = String(params.key)
    await findSessionOrFail(key)
    const { to, presence } = await request.validateUsing(presenceValidator)
    const jid = to ? await whatsapp.resolveRecipient(key, to) : undefined
    await whatsapp.sendPresence(key, presence, jid)
    return { data: { presence, to: jid ?? null } }
  }
}
