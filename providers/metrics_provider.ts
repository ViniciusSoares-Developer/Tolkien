import type { ApplicationService } from '@adonisjs/core/types'
import systemMetrics from '#services/system_metrics'

/**
 * Amostra CPU, memória e event loop do servidor web (para o painel).
 * Comandos do ace não amostram.
 */
export default class MetricsProvider {
  constructor(protected app: ApplicationService) {}

  async ready() {
    if (this.app.getEnvironment() === 'web') systemMetrics.start()
  }

  async shutdown() {
    systemMetrics.stop()
  }
}
