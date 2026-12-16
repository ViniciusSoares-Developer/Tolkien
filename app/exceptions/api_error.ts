import { Exception } from '@adonisjs/core/exceptions'
import { t } from '#i18n/index'

/**
 * Erro da API REST. O handler responde como
 * `{ "error": { "code": "...", "message": "...", "details"?: ... } }`.
 */
export default class ApiError extends Exception {
  constructor(
    status: number,
    code: string,
    message: string,
    readonly details?: unknown
  ) {
    super(message, { status, code })
  }

  static notFound(message = t('errors.notFound'), code = 'not_found') {
    return new ApiError(404, code, message)
  }

  static badRequest(message: string, code = 'bad_request', details?: unknown) {
    return new ApiError(400, code, message, details)
  }

  static conflict(message: string, code = 'conflict') {
    return new ApiError(409, code, message)
  }
}
