import app from '@adonisjs/core/services/app'
import { type HttpContext, ExceptionHandler } from '@adonisjs/core/http'
import type { StatusPageRange, StatusPageRenderer } from '@adonisjs/core/types/http'
import ApiError from '#exceptions/api_error'
import WhatsappError from '#services/whatsapp/whatsapp_error'
import { t } from '#i18n/index'

export default class HttpExceptionHandler extends ExceptionHandler {
  /**
   * In debug mode, the exception handler will display verbose errors
   * with pretty printed stack traces.
   */
  protected debug = !app.inProduction

  /**
   * Status pages are used to display a custom HTML pages for certain error
   * codes. You might want to enable them in production only, but feel
   * free to enable them in development as well.
   */
  protected renderStatusPages = app.inProduction

  /**
   * Status pages is a collection of error code range and a callback
   * to return the HTML contents to send as a response.
   */
  protected statusPages: Record<StatusPageRange, StatusPageRenderer> = {
    '404': (_, { inertia }) => inertia.render('errors/not_found', {}),
    '500..599': (_, { inertia }) => inertia.render('errors/server_error', {}),
  }

  /**
   * The method is used for handling errors and returning
   * response to the client
   */
  async handle(error: unknown, ctx: HttpContext) {
    // A API REST sempre responde JSON no mesmo formato, inclusive 404 e validação.
    // As rotas de ligação e as chamadas com fetch pela tela que pedem JSON
    // (sem o cabeçalho do Inertia) também respondem JSON.
    const url = ctx.request.url()
    const wantsJson =
      !ctx.request.header('x-inertia') && ctx.request.accepts(['html', 'json']) === 'json'
    if (url.startsWith('/api/') || url.startsWith('/whatsapp-calls') || wantsJson) {
      return this.renderApiError(error, ctx)
    }
    return super.handle(error, ctx)
  }

  /** `{ "error": { "code", "message", "details"? } }` */
  private async renderApiError(error: unknown, ctx: HttpContext) {
    const err = (error ?? {}) as {
      status?: number
      code?: string
      message?: string
      messages?: unknown
      details?: unknown
    }

    if (err.code === 'E_VALIDATION_ERROR') {
      return ctx.response.status(422).send({
        error: { code: 'validation_error', message: t('errors.validation'), details: err.messages },
      })
    }

    const status = typeof err.status === 'number' ? err.status : 500
    if (status >= 500 && !(error instanceof WhatsappError)) {
      return ctx.response.status(500).send({
        error: {
          code: 'internal_error',
          message: this.debug ? (err.message ?? t('errors.internal')) : t('errors.internal'),
        },
      })
    }

    const codes: Record<string, string> = {
      E_ROUTE_NOT_FOUND: 'route_not_found',
      E_ROW_NOT_FOUND: 'not_found',
    }
    return ctx.response.status(status).send({
      error: {
        code:
          codes[err.code ?? ''] ?? (err.code ? err.code.replace(/^E_/, '').toLowerCase() : 'error'),
        message: err.message ?? t('errors.generic'),
        ...(error instanceof ApiError && err.details !== undefined ? { details: err.details } : {}),
      },
    })
  }

  /**
   * The method is used to report error to the logging service or
   * the a third party error monitoring service.
   *
   * @note You should not attempt to send a response from this method.
   */
  async report(error: unknown, ctx: HttpContext) {
    return super.report(error, ctx)
  }
}
