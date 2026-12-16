import env from '#start/env'
import { secureCompare } from '#services/secure_compare'

/** Chave da API definida em `API_KEY` (sem ela a API fica desligada). */
export function configuredApiKey() {
  return env.get('API_KEY')?.release() || undefined
}

/**
 * Chave enviada pelo cliente: `Authorization: Bearer <chave>` ou
 * `X-Api-Key: <chave>`. Serve para a API REST e para o WebSocket das ligações.
 */
export function apiKeyFromHeaders(headers: {
  authorization?: string | string[]
  ['x-api-key']?: string | string[]
}) {
  const first = (value?: string | string[]) => (Array.isArray(value) ? value[0] : value) ?? ''
  const authorization = first(headers.authorization)
  return authorization.toLowerCase().startsWith('bearer ')
    ? authorization.slice(7).trim()
    : first(headers['x-api-key']).trim()
}

/** Compara com a chave configurada em tempo constante. */
export function isValidApiKey(given: string, expected = configuredApiKey()) {
  return !!given && !!expected && secureCompare(given, expected)
}
