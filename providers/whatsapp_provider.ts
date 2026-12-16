import type { ApplicationService } from '@adonisjs/core/types'

/**
 * Quando o servidor HTTP sobe: inicia os workers da fila (histórico e
 * mídias) e restaura as conexões do WhatsApp salvas no banco. Quando ele
 * desce: fecha os sockets (sem deslogar) e as filas.
 */
export default class WhatsappProvider {
  private stopLagWatch?: () => void

  constructor(protected app: ApplicationService) {}

  async ready() {
    if (this.app.getEnvironment() !== 'web') return

    const { default: whatsapp } = await import('#services/whatsapp/whatsapp_service')
    const { default: logger } = await import('@adonisjs/core/services/logger')

    // Travadas do event loop (com ele parado, o pool do banco estoura o
    // timeout mesmo com o banco ocioso). Em dev, grava o perfil de CPU.
    const { watchEventLoop } = await import('#services/lag_profiler')
    this.stopLagWatch = watchEventLoop(logger, { profile: this.app.inDev })

    try {
      whatsapp.startQueueWorkers()
    } catch (error) {
      logger.error({ err: error }, 'whatsapp: falha ao iniciar workers da fila')
    }

    // Banco fora do ar não deve impedir o servidor de subir.
    await whatsapp
      .restoreSessions()
      .catch((error) => logger.error({ err: error }, 'whatsapp: falha ao restaurar sessões'))
  }

  async shutdown() {
    if (this.app.getEnvironment() !== 'web') return

    this.stopLagWatch?.()
    const { default: whatsapp } = await import('#services/whatsapp/whatsapp_service')
    await whatsapp.shutdown()
  }
}
