import type { ApplicationService } from '@adonisjs/core/types'
import type { WebSocketServer } from 'ws'

/** Caminho do WebSocket de mídia das ligações. */
export const CALL_SOCKET_PATH = '/whatsapp-calls/ws'

/**
 * WebSocket das ligações de voz/vídeo: o navegador envia o microfone/câmera
 * e recebe o áudio/vídeo do outro lado. Fica no mesmo servidor HTTP do app.
 *
 * Autenticação: o navegador abre `/whatsapp-calls/ws?token=...` com um token
 * de uso único obtido numa rota logada (que já passou por sessão e CSRF).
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

    nodeServer.on('upgrade', (request, socket, head) => {
      const url = new URL(request.url ?? '/', 'http://localhost')
      // Outros upgrades (ex.: HMR do Vite em desenvolvimento) seguem o caminho deles.
      if (url.pathname !== CALL_SOCKET_PATH) return

      // Só a própria aplicação abre o WebSocket (proteção contra outro site).
      const origin = request.headers.origin
      if (origin && request.headers.host && new URL(origin).host !== request.headers.host) {
        socket.end('HTTP/1.1 403 Forbidden\r\n\r\n')
        return
      }

      const token = url.searchParams.get('token') ?? ''
      wss.handleUpgrade(request, socket, head, (ws) => calls.connectSocket(token, ws))
    })
  }

  async shutdown() {
    this.wss?.close()
  }
}
