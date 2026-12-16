import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, localeFromAcceptLanguage } from '#i18n/index'

/**
 * Resolves the language of the request, in this order:
 * 1. the `locale` cookie (language chosen in the panel);
 * 2. the `Accept-Language` header (browser or API client);
 * 3. English, the main language.
 */
export default class LocaleMiddleware {
  handle(ctx: HttpContext, next: NextFn) {
    const cookie = ctx.request.plainCookie(LOCALE_COOKIE)
    ctx.locale = isLocale(cookie)
      ? cookie
      : (localeFromAcceptLanguage(ctx.request.header('accept-language')) ?? DEFAULT_LOCALE)

    if ('view' in ctx) ctx.view.share({ locale: ctx.locale })
    return next()
  }
}
