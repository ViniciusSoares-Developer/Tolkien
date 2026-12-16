import type { HttpContext } from '@adonisjs/core/http'
import logsConfig from '#config/logs'
import { t } from '#i18n/index'
import WhatsappSession from '#models/whatsapp_session'
import activityLog, { type LogDocument, type LogQuery } from '#services/logs/activity_log'
import {
  LOG_CATEGORIES,
  LOG_LEVELS,
  logsQueryValidator,
  parseList,
  type LogPeriod,
} from '#validators/logs'

const PERIOD_MS: Record<Exclude<LogPeriod, 'all' | 'custom'>, number> = {
  '1h': 3_600_000,
  '24h': 86_400_000,
  '7d': 7 * 86_400_000,
  '30d': 30 * 86_400_000,
}

function serialize(doc: LogDocument, names: Map<string, string>) {
  return {
    id: doc._id!.toHexString(),
    at: doc.at.toISOString(),
    level: doc.level,
    category: doc.category,
    event: doc.event ?? null,
    message: doc.message,
    sessionKey: doc.sessionKey ?? null,
    sessionName: doc.sessionKey ? (names.get(doc.sessionKey) ?? null) : null,
    // Já limpo na gravação (ver activity_log.ts → prepareData); vai como texto formatado.
    dataJson: doc.data === undefined ? null : JSON.stringify(doc.data, null, 2),
    http: doc.http
      ? {
          method: doc.http.method,
          path: doc.http.path,
          status: doc.http.status,
          durationMs: doc.http.durationMs,
          ip: doc.http.ip ?? null,
          userAgent: doc.http.userAgent ?? null,
          route: doc.http.route ?? null,
        }
      : null,
  }
}

async function connectionNames() {
  const sessions = await WhatsappSession.query().select('key', 'push_name', 'jid')
  return new Map(sessions.map((s) => [s.key, s.pushName || (s.phone ? `+${s.phone}` : s.key)]))
}

/**
 * Tela "Logs": o log geral gravado no MongoDB, por categoria, com filtros
 * de nível, conexão, texto e período.
 */
export default class LogsController {
  private async readQuery(request: HttpContext['request']) {
    const input = await request.validateUsing(logsQueryValidator, { data: request.qs() })
    const period: LogPeriod = input.period ?? '24h'
    const query: LogQuery = {
      categories: parseList(input.category, LOG_CATEGORIES),
      levels: parseList(input.level, LOG_LEVELS),
      sessionKey: input.session || undefined,
      search: input.q || undefined,
      before: input.before,
    }
    if (period === 'custom') {
      query.from = input.from?.toJSDate()
      query.to = input.to?.toJSDate()
    } else if (period !== 'all') {
      query.from = new Date(Date.now() - PERIOD_MS[period])
    }
    const filters = {
      categories: query.categories!,
      levels: query.levels!,
      session: input.session ?? '',
      q: input.q ?? '',
      period,
      from: input.from?.toUTC().toISO() ?? null,
      to: input.to?.toUTC().toISO() ?? null,
    }
    return { query, filters }
  }

  /** GET /logs */
  async index({ inertia, request }: HttpContext) {
    const { query, filters } = await this.readQuery(request)
    const names = await connectionNames()
    const connections = [...names].map(([key, name]) => ({ key, name }))
    const base = {
      enabled: logsConfig.enabled,
      retentionDays: logsConfig.retentionDays,
      filters,
      connections,
    }
    if (!logsConfig.enabled) {
      return inertia.render('logs/index', {
        ...base,
        error: null,
        logs: [],
        hasMore: false,
        counts: { categories: {}, levels: {} },
      })
    }
    try {
      const [{ docs, hasMore }, counts] = await Promise.all([
        activityLog.find({ ...query, before: undefined, limit: 100 }),
        activityLog.counts(query),
      ])
      return inertia.render('logs/index', {
        ...base,
        error: null,
        logs: docs.map((d) => serialize(d, names)),
        hasMore,
        counts,
      })
    } catch (error) {
      return inertia.render('logs/index', {
        ...base,
        error: t('errors.logsUnavailable', { message: (error as Error).message }),
        logs: [],
        hasMore: false,
        counts: { categories: {}, levels: {} },
      })
    }
  }

  /** GET /logs/data — próxima página ("Carregar mais"), em JSON. */
  async data({ request, response }: HttpContext) {
    if (!logsConfig.enabled) return response.serviceUnavailable({ error: 'logs_disabled' })
    const { query } = await this.readQuery(request)
    const names = await connectionNames()
    const { docs, hasMore } = await activityLog.find({ ...query, limit: 100 })
    return { logs: docs.map((d) => serialize(d, names)), hasMore }
  }
}
