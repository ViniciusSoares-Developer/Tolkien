import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import ApiError from '#exceptions/api_error'
import { apiKeyFromHeaders, configuredApiKey, isValidApiKey } from '#services/api_key'
import activityLog from '#services/logs/activity_log'
import { t } from '#i18n/index'

/**
 * Autentica a API REST pela chave definida em `API_KEY`, enviada em
 * `Authorization: Bearer <chave>` ou `X-Api-Key: <chave>`.
 */
export default class ApiKeyMiddleware {
  async handle({ request }: HttpContext, next: NextFn) {
    const expected = configuredApiKey()
    if (!expected) {
      throw new ApiError(503, 'api_disabled', t('errors.apiDisabled'))
    }

    const given = apiKeyFromHeaders(request.headers())

    if (!isValidApiKey(given, expected)) {
      activityLog.record({
        level: 'warn',
        category: 'auth',
        event: 'api_key.rejected',
        message: given ? 'Invalid API key' : 'API request without a key',
        data: { path: request.url(), method: request.method(), ip: request.ip() },
      })
      throw new ApiError(401, 'unauthorized', t('errors.apiUnauthorized'))
    }

    return next()
  }
}
