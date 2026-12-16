import type { HttpContext } from '@adonisjs/core/http'
import WhatsappAiSetting from '#models/whatsapp_ai_setting'
import WhatsappSession from '#models/whatsapp_session'
import whatsapp from '#services/whatsapp/whatsapp_service'
import {
  connectionStats,
  getConnection,
  listBlocked,
  listCalls,
  listChats,
  listConnections,
  listJoinRequests,
  listLabels,
  searchMessages,
} from '#services/whatsapp/whatsapp_queries'
import {
  aiSettingsValidator,
  createConnectionFormValidator,
  updateConnectionValidator,
} from '#validators/api'

const TABS = ['chats', 'calls', 'labels', 'blocked', 'requests'] as const
type Tab = (typeof TABS)[number]

/**
 * Conexões do WhatsApp: lista, criação (QR), detalhes e encerramento.
 */
export default class WhatsappController {
  async index({ inertia }: HttpContext) {
    return inertia.render('whatsapp/index', { connections: await listConnections() })
  }

  /**
   * Cria uma conexão nova e leva para a tela com o QR code. `importHistory`
   * escolhe entre importar o histórico antigo ou salvar só as mensagens novas.
   */
  async store({ request, response, session }: HttpContext) {
    const { importHistory = true } = await request.validateUsing(createConnectionFormValidator)
    try {
      const key = await whatsapp.createConnection({ importHistory })
      return response.redirect().toRoute('whatsapp.show', { key })
    } catch (error) {
      session.flash('error', `Não foi possível criar a conexão: ${(error as Error).message}`)
      return response.redirect().back()
    }
  }

  async show({ inertia, params, request, response }: HttpContext) {
    const key = params.key as string
    const connection = await getConnection(key)
    if (!connection) return response.redirect().toRoute('whatsapp.index')

    const tab: Tab = TABS.includes(request.input('tab')) ? request.input('tab') : 'chats'
    const type = String(request.input('type', 'all'))
    const search = String(request.input('q', '')).trim()

    const aiSettings = await WhatsappAiSetting.findForSession(key)
    const searchable = tab === 'chats' && search.length >= 2

    return inertia.render('whatsapp/show', {
      connection,
      ai: aiSettings?.serializeSettings() ?? null,
      messageResults: searchable ? await searchMessages(key, { q: search, limit: 30 }) : [],
      stats: await connectionStats(key),
      tab,
      filters: { type, q: search },
      chats: tab === 'chats' ? await listChats(key, { type, search }) : [],
      calls: tab === 'calls' ? await listCalls(key) : [],
      labels: tab === 'labels' ? await listLabels(key) : [],
      blocked: tab === 'blocked' ? await listBlocked(key) : [],
      requests: tab === 'requests' ? await listJoinRequests(key) : [],
    })
  }

  /** Grava o provedor de IA da conexão. */
  async saveAi({ params, request, response, session }: HttpContext) {
    const input = await request.validateUsing(aiSettingsValidator)
    try {
      await whatsapp.saveAiSettings(params.key as string, input)
      session.flash('success', 'Provedor de IA salvo.')
    } catch (error) {
      session.flash('error', (error as Error).message)
    }
    return response.redirect().back()
  }

  /** Remove o provedor de IA (e desliga a IA nos chats). */
  async deleteAi({ params, response, session }: HttpContext) {
    await whatsapp.deleteAiSettings(params.key as string)
    session.flash('success', 'Provedor de IA removido. A IA foi desligada em todos os chats.')
    return response.redirect().back()
  }

  /** Testa o provedor de IA salvo. */
  async testAi({ params, response, session }: HttpContext) {
    try {
      const reply = await whatsapp.testAi(params.key as string)
      session.flash('success', `A IA respondeu: ${reply.slice(0, 200) || '(resposta vazia)'}`)
    } catch (error) {
      session.flash('error', `Teste falhou: ${(error as Error).message}`)
    }
    return response.redirect().back()
  }

  /** Liga/desliga as flags de retenção da conexão. */
  async settings({ params, request, response, session }: HttpContext) {
    const settings = await request.validateUsing(updateConnectionValidator)
    try {
      await whatsapp.updateSettings(params.key as string, settings)
      session.flash('success', 'Configuração salva.')
    } catch (error) {
      session.flash('error', (error as Error).message)
    }
    return response.redirect().back()
  }

  /**
   * Ações na conexão:
   *  - reconnect: reabre o socket (gera QR novo se estiver deslogada);
   *  - close: fecha o socket, a sessão continua pareada;
   *  - logout: desconecta o aparelho (mantém o histórico se `keepDataOnLogout`);
   *  - purge: desconecta e apaga tudo (banco e mídias).
   */
  async action({ params, request, response, session }: HttpContext) {
    const key = params.key as string
    const action = String(request.input('action'))

    try {
      switch (action) {
        case 'reconnect':
          await whatsapp.connect(key)
          session.flash('success', 'Reconectando…')
          return response.redirect().back()
        case 'close':
          await whatsapp.disconnect(key)
          session.flash('success', 'Conexão fechada. Ela volta quando o servidor reiniciar.')
          return response.redirect().back()
        case 'logout': {
          const current = await WhatsappSession.findByKey(key)
          const keep = current?.keepDataOnLogout ?? true
          await whatsapp.disconnect(key, { logout: true })
          session.flash(
            'success',
            keep
              ? 'Aparelho desconectado. O histórico foi mantido.'
              : 'Aparelho desconectado e dados da conexão apagados.'
          )
          return response.redirect().back()
        }
        case 'purge':
          await whatsapp.disconnect(key, { purge: true })
          session.flash('success', 'Conexão e todos os dados apagados.')
          return response.redirect().toRoute('whatsapp.index')
        default:
          session.flash('error', 'Ação inválida')
          return response.redirect().back()
      }
    } catch (error) {
      session.flash('error', (error as Error).message)
      return response.redirect().back()
    }
  }
}
