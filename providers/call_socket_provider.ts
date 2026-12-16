import type { IncomingMessage } from 'node:http'
import type { Duplex } from 'node:stream'
import type { ApplicationService } from '@adonisjs/core/types'
import type { WebSocketServer } from 'ws'

/** Caminho do WebSocket de mídia das ligações feitas pela interface. */
export const CALL_SOCKET_PATH = '/whatsapp-calls/ws'

/** Caminho do WebSocket de mídia das ligações feitas pela API REST. */
export const API_CALL_SOCKET_PATH = '/api/v1/calls/ws'

const STATUS_TEXT: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
}

/** Recusa o upgrade com uma resposta HTTP no formato de erro da API. */
function refuse(socket: Duplex, status: number, code: string, message: string) {
  const body = JSON.stringify({ error: { code, message } })
  socket.end(
    `HTTP/1.1 ${status} ${STATUS_TEXT[status] ?? 'Error'}\r\n` +
      'Content-Type: application/json; charset=utf-8\r\n' +
      `Content-Length: ${Buffer.byteLength(body)}\r\n` +
      'Connection: close\r\n\r\n' +
      body
  )
}

/**
 * WebSocket das ligações de voz/vídeo: o cliente envia o microfone/câmera
 * e recebe o áudio/vídeo do outro lado. Fica no mesmo servidor HTTP do app.
 *
 * Autenticação:
 *  - interface: `/whatsapp-calls/ws?token=...`, com um token de uso único
 *    obtido numa rota logada (que já passou por sessão e CSRF). Só aceita a
 *    própria origem, porque o login é por cookie;
 *  - API: `/api/v1/calls/ws?token=...`, com o token devolvido pelas rotas de
 *    ligação da API, ou `?callId=...` com a chave da API no cabeçalho
 *    (`Authorization: Bearer` ou `X-Api-Key`). Aceita qualquer origem: não
 *    há cookie envolvido, e o token já prova quem pediu.
 */
export default class CallSocketProvider {
  private wss?: WebSocketServer

  constructor(protected app: ApplicationService) {}

  async ready() {
    if (this.app.getEnvironment() !== 'web') return

    const { default: whatsappConfig } = await import('#config/whatsapp')
    if (!whatsappConfig.calls.enabled) return

    const { default: logger } = await import('@adonisjs/core/services/logger')
    const server = await this.app.container.make('server')
    const nodeServer = server.getNodeServer()
    if (!nodeServer) {
      logger.warn('whatsapp ligações: servidor HTTP indisponível, WebSocket desligado')
      return
    }

    const { WebSocketServer } = await import('ws')
    const { default: calls } = await import('#services/whatsapp/whatsapp_calls')
    const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024 })
    this.wss = wss

    const attach = (request: IncomingMessage, socket: Duplex, head: Buffer, token: string) =>
      wss.handleUpgrade(request, socket, head, (ws) => calls.connectSocket(token, ws))

    nodeServer.on('upgrade', (request, socket, head) => {
      const url = new URL(request.url ?? '/', 'http://localhost')

      if (url.pathname === CALL_SOCKET_PATH) {
        // Só a própria aplicação abre o WebSocket (proteção contra outro site).
        const origin = request.headers.origin
        if (origin && request.headers.host && new URL(origin).host !== request.headers.host) {
          socket.end('HTTP/1.1 403 Forbidden\r\n\r\n')
          return
        }
        attach(request, socket, head, url.searchParams.get('token') ?? '')
        return
      }

      if (url.pathname === API_CALL_SOCKET_PATH) {
        this.upgradeApi(request, socket, url)
          .then((token) => token && attach(request, socket, head, token))
          .catch((error) => {
            logger.warn({ err: error }, 'whatsapp ligações: falha no WebSocket da API')
            refuse(socket, 500, 'internal_error', 'Erro interno')
          })
      }
      // Outros upgrades (ex.: HMR do Vite em desenvolvimento) seguem o caminho deles.
    })
  }

  /**
   * Autentica o WebSocket da API e devolve o token da chamada, ou recusa o
   * upgrade (e devolve `null`).
   */
  private async upgradeApi(request: IncomingMessage, socket: Duplex, url: URL) {
    const { apiKeyFromHeaders, configuredApiKey, isValidApiKey } = await import('#services/api_key')
    const { default: calls } = await import('#services/whatsapp/whatsapp_calls')

    if (!configuredApiKey()) {
      refuse(socket, 503, 'api_disabled', 'A API está desligada: defina API_KEY no .env')
      return null
    }

    // Token de uso único das rotas da API: a validade é conferida ao conectar.
    const token = url.searchParams.get('token')
    if (token) return token

    const given = apiKeyFromHeaders(request.headers)
    if (!isValidApiKey(given)) {
      const { default: activityLog } = await import('#services/logs/activity_log')
      activityLog.record({
        level: 'warn',
        category: 'auth',
        event: 'api_key.rejected',
        message: given ? 'Chave da API inválida' : 'Requisição à API sem chave',
        data: { path: url.pathname, method: 'GET', ip: request.socket.remoteAddress },
      })
      refuse(socket, 401, 'unauthorized', 'Chave da API ausente ou inválida')
      return null
    }

    const callId = url.searchParams.get('callId')
    if (!callId) {
      refuse(socket, 400, 'invalid_request', 'Informe ?token= ou ?callId=')
      return null
    }
    try {
      return calls.issueToken(callId, url.searchParams.get('key') ?? undefined)
    } catch {
      refuse(socket, 404, 'call_not_found', 'Chamada não encontrada ou já encerrada')
      return null
    }
  }

  async shutdown() {
    this.wss?.close()
  }
}
