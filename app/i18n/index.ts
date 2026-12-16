import { HttpContext } from '@adonisjs/core/http'
import en from './locales/en.js'
import ptBR from './locales/pt_br.js'

/**
 * Server-side translations. English is the main language: it is the default
 * and the fallback for any missing key.
 *
 * The locale of the current request is resolved by `LocaleMiddleware` and read
 * here through async local storage, so services can call `t()` without
 * receiving the HTTP context. Outside a request (queues, WhatsApp events) the
 * default locale is used.
 */

export const LOCALES = ['en', 'pt-BR'] as const
export type Locale = (typeof LOCALES)[number]
export const DEFAULT_LOCALE: Locale = 'en'

/** Name of the cookie that keeps the language chosen in the panel. */
export const LOCALE_COOKIE = 'locale'

export type Messages = typeof en

type Paths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${Paths<T[K]>}`
}[keyof T & string]

export type MessageKey = Paths<Messages>

const catalogs: Record<Locale, Messages> = { 'en': en, 'pt-BR': ptBR }

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value)
}

/** Maps any language tag ("pt", "pt-PT", "en-US"…) to a supported locale. */
export function matchLocale(tag: string | null | undefined): Locale | null {
  if (!tag) return null
  const lower = tag.trim().toLowerCase()
  const exact = LOCALES.find((l) => l.toLowerCase() === lower)
  if (exact) return exact
  const base = lower.split('-')[0]
  return LOCALES.find((l) => l.toLowerCase().split('-')[0] === base) ?? null
}

/** Picks the best supported locale from an `Accept-Language` header. */
export function localeFromAcceptLanguage(header: string | null | undefined): Locale | null {
  if (!header) return null
  const tags = header
    .split(',')
    .map((part) => {
      const [tag, ...attrs] = part.trim().split(';')
      const q = attrs.find((a) => a.trim().startsWith('q='))
      return { tag, q: q ? Number(q.trim().slice(2)) || 0 : 1 }
    })
    .filter((entry) => entry.tag && entry.tag !== '*' && entry.q > 0)
    .sort((a, b) => b.q - a.q)
  for (const { tag } of tags) {
    const locale = matchLocale(tag)
    if (locale) return locale
  }
  return null
}

/** Locale of the current request, or the default one outside a request. */
export function currentLocale(): Locale {
  return HttpContext.get()?.locale ?? DEFAULT_LOCALE
}

function lookup(messages: Messages, key: string): string | undefined {
  let node: unknown = messages
  for (const part of key.split('.')) {
    if (!node || typeof node !== 'object') return undefined
    node = (node as Record<string, unknown>)[part]
  }
  return typeof node === 'string' ? node : undefined
}

/** Translates `key`, replacing `{name}` placeholders with `params`. */
export function t(
  key: MessageKey,
  params: Record<string, string | number> = {},
  locale: Locale = currentLocale()
): string {
  const template = lookup(catalogs[locale], key) ?? lookup(catalogs[DEFAULT_LOCALE], key) ?? key
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match
  )
}

declare module '@adonisjs/core/http' {
  interface HttpContext {
    /** Language of the request: see `LocaleMiddleware`. */
    locale: Locale
  }
}
