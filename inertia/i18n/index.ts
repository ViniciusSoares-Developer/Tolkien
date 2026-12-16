/**
 * Interface translations. English is the main language: it is the default
 * and the fallback for any key missing in another locale.
 *
 * The locale comes from the server (shared prop `locale`, resolved from the
 * `locale` cookie or the browser's Accept-Language) and lives in a global
 * ref, so `t()` works in components and in plain modules alike and every
 * render that calls it updates when the language changes.
 */
import { computed, ref } from 'vue'
import { router } from '@inertiajs/vue3'
import { en as uiEn, pt_br as uiPtBr } from '@nuxt/ui/locale'
import en from './en'
import ptBR from './pt_br'

export const LOCALES = [
  { code: 'en', label: 'English', flag: '🇺🇸' },
  { code: 'pt-BR', label: 'Português (Brasil)', flag: '🇧🇷' },
] as const

export type Locale = (typeof LOCALES)[number]['code']
export const DEFAULT_LOCALE: Locale = 'en'

type Leaf = string | ((params: any) => string)
export type Messages = typeof en

/** Same shape as the English catalog, for the other locales. */
export type Translation<T> = {
  [K in keyof T]: T[K] extends Leaf ? T[K] : Translation<T[K]>
}

type Paths<T> = {
  [K in keyof T & string]: T[K] extends Leaf ? K : `${K}.${Paths<T[K]>}`
}[keyof T & string]

export type MessageKey = Paths<Messages>
export type Params = Record<string, string | number | null | undefined>

const catalogs: Record<Locale, Messages> = { 'en': en, 'pt-BR': ptBR }
const uiLocales = { 'en': uiEn, 'pt-BR': uiPtBr }

export const locale = ref<Locale>(DEFAULT_LOCALE)

export function isLocale(value: unknown): value is Locale {
  return LOCALES.some((l) => l.code === value)
}

/** Applies a locale received from the server (ignores unknown values). */
export function setLocale(value: unknown) {
  if (!isLocale(value)) return
  locale.value = value
  if (typeof document !== 'undefined') document.documentElement.lang = value
}

/** Saves the choice in the server cookie and reloads the page in the new language. */
export function changeLocale(value: Locale) {
  setLocale(value)
  router.post('/locale', { locale: value }, { preserveScroll: true })
}

function lookup(messages: Messages, key: string): Leaf | undefined {
  let node: unknown = messages
  for (const part of key.split('.')) {
    if (!node || typeof node !== 'object') return undefined
    node = (node as Record<string, unknown>)[part]
  }
  return typeof node === 'string' || typeof node === 'function' ? (node as Leaf) : undefined
}

/**
 * Translates `key`. Strings replace `{name}` with `params.name`; functions
 * receive `params` (used for plurals and other logic).
 */
export function t(key: MessageKey, params: Params = {}): string {
  const entry = lookup(catalogs[locale.value], key) ?? lookup(catalogs[DEFAULT_LOCALE], key)
  if (entry === undefined) return key
  if (typeof entry === 'function') return entry(params)
  return entry.replace(/\{(\w+)\}/g, (match, name: string) =>
    params[name] === undefined || params[name] === null ? match : String(params[name])
  )
}

/** Locale of the Nuxt UI components (date pickers, empty states…). */
export const uiLocale = computed(() => uiLocales[locale.value])
