import type { ApplicationService } from '@adonisjs/core/types'
import logsConfig from '#config/logs'
import activityLog from '#services/logs/activity_log'
import { setAppLogSink } from '#services/logs/app_log_sink'
import { appLogToLog } from '#services/logs/log_sources'

/**
 * Liga o log geral no MongoDB no servidor web (comandos do ace não gravam).
 * Sem `MONGODB_URL` não faz nada.
 */
export default class ActivityLogProvider {
  constructor(protected app: ApplicationService) {}

  async ready() {
    if (this.app.getEnvironment() !== 'web' || !activityLog.enabled) return
    await activityLog.start()
    setAppLogSink((entry) => {
      const log = appLogToLog(entry, logsConfig.appLevel)
      if (log) activityLog.record(log)
    })
    activityLog.record({
      category: 'system',
      event: 'server.started',
      message: 'Servidor iniciado',
      data: { pid: process.pid, node: process.version },
    })
  }

  async shutdown() {
    if (!activityLog.running) return
    activityLog.record({ category: 'system', event: 'server.stopped', message: 'Servidor parando' })
    setAppLogSink(undefined)
    await activityLog.stop()
  }
}
