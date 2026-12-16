import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import env from '#start/env'
import ApiError from '#exceptions/api_error'
import { secureCompare } from '#services/secure_compare'
import activityLog from '#services/logs/activity_log'

/**
 * Autentica a API REST pela chave definida em `API_KEY`, enviada em
 * `Authorization: Bearer <chave>` ou `X-Api-Key: <chave>`.
 */
export default class ApiKeyMiddleware {
  async handle({ request }: HttpContext, next: NextFn) {
    const expected = env.get('API_KEY')?.release()
    if (!expected) {
      throw new ApiError(503, 'api_disabled', 'A API está desligada: defina API_KEY no .env')
    }

    const header = request.header('authorization') ?? ''
    const given = header.toLowerCase().startsWith('bearer ')
      ? header.slice(7).trim()
      : (request.header('x-api-key') ?? '')

    if (!given || !secureCompare(given, expected)) {
      activityLog.record({
        level: 'warn',
        category: 'auth',
        event: 'api_key.rejected',
        message: given ? 'Chave da API inválida' : 'Requisição à API sem chave',
        data: { path: request.url(), method: request.method(), ip: request.ip() },
      })
      throw new ApiError(401, 'unauthorized', 'Chave da API ausente ou inválida')
    }

    return next()
  }
}
