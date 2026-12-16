import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import activityLog from '#services/logs/activity_log'

/** Arquivos estáticos, HMR, SSE e a própria tela de logs: não entram no log. */
const IGNORED_PREFIXES = [
  '/@',
  '/node_modules/',
  '/assets/',
  '/inertia/',
  '/resources/',
  '/__transmit',
  '/favicon',
  '/logs',
  '/whatsapp/media/',
  '/health',
]
const STATIC_FILE = /\.(js|mjs|css|map|png|jpe?g|gif|svg|ico|webp|woff2?|ttf|json|txt)$/i

/**
 * Registra cada requisição no log geral (MongoDB): método, caminho, status,
 * tempo e IP. `/api/*` vai para a categoria `api`; o resto, `http`.
 */
export default class ActivityLogMiddleware {
  handle(ctx: HttpContext, next: NextFn) {
    if (!activityLog.running) return next()
    const path = ctx.request.url()
    if (IGNORED_PREFIXES.some((p) => path.startsWith(p)) || STATIC_FILE.test(path)) {
      return next()
    }

    const started = process.hrtime.bigint()
    const res = ctx.response.response
    res.once('finish', () => {
      const status = res.statusCode
      const method = ctx.request.method()
      const durationMs = Number((process.hrtime.bigint() - started) / 1_000_000n)
      const key = ctx.params?.key
      activityLog.record({
        level: status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info',
        category: path.startsWith('/api/') ? 'api' : 'http',
        event: 'http.request',
        message: `${method} ${path} → ${status}`,
        sessionKey: typeof key === 'string' ? key : null,
        http: {
          method,
          path,
          status,
          durationMs,
          ip: ctx.request.ip(),
          userAgent: ctx.request.header('user-agent')?.slice(0, 300),
          route: ctx.route?.pattern,
        },
      })
    })
    return next()
  }
}
