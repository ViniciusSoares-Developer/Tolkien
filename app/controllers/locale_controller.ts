import type { HttpContext } from '@adonisjs/core/http'
import { LOCALE_COOKIE, isLocale, t } from '#i18n/index'
import ApiError from '#exceptions/api_error'

/** Saves the language chosen in the panel in a cookie (one year). */
export default class LocaleController {
  async update({ request, response }: HttpContext) {
    const locale = request.input('locale')
    if (!isLocale(locale)) throw ApiError.badRequest(t('errors.invalidLocale'), 'invalid_locale')

    response.plainCookie(LOCALE_COOKIE, locale, {
      maxAge: '1y',
      httpOnly: false,
      sameSite: 'lax',
    })
    return response.redirect().back()
  }
}
