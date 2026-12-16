/**
 * Documentação da API REST (página /api-docs): tipos, geradores de exemplo e
 * o conteúdo no idioma atual da interface.
 */
import { locale, type Locale } from '~/i18n'
import type { ApiDocsContent } from './types'
import en from './en'
import ptBR from './pt_br'

export * from './types'

const contents: Record<Locale, ApiDocsContent> = { 'en': en, 'pt-BR': ptBR }

/** Conteúdo da documentação no idioma atual (inglês como padrão). */
export function apiDocs(): ApiDocsContent {
  return contents[locale.value] ?? en
}
