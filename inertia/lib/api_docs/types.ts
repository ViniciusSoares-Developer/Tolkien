/**
 * Tipos e geradores de código da documentação da API REST (página /api-docs).
 * O conteúdo de cada idioma fica em `en.ts` e `pt_br.ts`.
 */
import { t } from '~/i18n'

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export type Field = {
  name: string
  type: string
  required?: boolean
  description: string
}

export type Example = {
  /** Corpo JSON */
  body?: Record<string, unknown>
  /** Campos multipart/form-data (valor começando com @ é arquivo) */
  form?: Record<string, string>
  /** Query string, sem o "?" */
  query?: string
  /** Substitui os parâmetros do caminho */
  params?: Record<string, string>
}

export type ResponseExample = {
  status: number
  body?: unknown
  /** Quando a resposta não é JSON (ex.: imagem) */
  note?: string
}

export type MessageVariant = {
  type: string
  title: string
  description: string
  fields: Field[]
  example: Example
}

export type Endpoint = {
  id: string
  method: HttpMethod
  path: string
  title: string
  description: string
  pathParams?: Field[]
  query?: Field[]
  body?: Field[]
  example: Example
  response: ResponseExample
  notes?: string[]
  variants?: MessageVariant[]
}

export type Section = {
  id: string
  title: string
  description: string
  icon: string
  endpoints: Endpoint[]
}

export type SocketControl = { direction: string; message: string; description: string }
export type PubSubEvent = { event: string; description: string; data: string }

/** Conteúdo da página num idioma. */
export type ApiDocsContent = {
  sections: Section[]
  errorCodes: { code: string; status: number; description: string }[]
  callSocketControl: SocketControl[]
  callSocketCloseCodes: { code: number; description: string }[]
  callSocketNodeExample: (baseUrl: string) => string
  callSocketAuthExample: (baseUrl: string) => string
  pubsubEvents: { group: string; events: PubSubEvent[] }[]
  pubsubEnvelopeExample: string
  pubsubCliExample: (prefix: string) => string
  pubsubNodeExample: (prefix: string) => string
}

export const EXAMPLE_KEY = '0194c3a2-7b1e-7c40-9a51-3f2d8e6b1a20'
export const EXAMPLE_JID = '5511988887777@s.whatsapp.net'
export const EXAMPLE_GROUP = '120363025246125486@g.us'
export const EXAMPLE_CALL_ID = 'A1B2C3D4E5F60718293A4B5C6D7E8F90'
export const CALL_SOCKET_PATH = '/calls/ws'

/* ---------------------------- Geração de código ---------------------------- */

const fillPath = (path: string, params: Record<string, string> = {}) =>
  path
    .replace('{key}', params.key ?? EXAMPLE_KEY)
    .replace('{jid}', encodeURIComponent(params.jid ?? EXAMPLE_JID))
    .replace('{id}', params.id ?? '')
    .replace('{callId}', params.callId ?? EXAMPLE_CALL_ID)

export function exampleUrl(baseUrl: string, endpoint: Endpoint, example: Example) {
  const query = example.query ? `?${example.query}` : ''
  return `${baseUrl}${fillPath(endpoint.path, example.params)}${query}`
}

export function curlExample(baseUrl: string, endpoint: Endpoint, example: Example) {
  const lines = [`curl -X ${endpoint.method} "${exampleUrl(baseUrl, endpoint, example)}"`]
  lines.push(`  -H "Authorization: Bearer $API_KEY"`)
  if (example.form) {
    for (const [name, value] of Object.entries(example.form)) {
      lines.push(`  -F "${name}=${value}"`)
    }
  } else if (example.body) {
    lines.push(`  -H "Content-Type: application/json"`)
    const json = JSON.stringify(example.body, null, 2).replaceAll("'", "'\\''")
    lines.push(`  -d '${json}'`)
  }
  return lines.join(' \\\n')
}

export function fetchExample(baseUrl: string, endpoint: Endpoint, example: Example) {
  const url = exampleUrl(baseUrl, endpoint, example)
  const indent = (text: string) => text.replaceAll('\n', '\n  ')

  if (example.form) {
    const appends = Object.entries(example.form)
      .map(([name, value]) =>
        value.startsWith('@')
          ? `form.append('${name}', ${t('apiDocs.code.fileVar')}) // ${t('apiDocs.code.fileComment')}`
          : `form.append('${name}', ${JSON.stringify(value)})`
      )
      .join('\n')
    return `const form = new FormData()
${appends}

const response = await fetch('${url}', {
  method: '${endpoint.method}',
  headers: { Authorization: \`Bearer \${API_KEY}\` },
  body: form,
})
const data = await response.json()`
  }

  const headers = example.body
    ? `{
    Authorization: \`Bearer \${API_KEY}\`,
    'Content-Type': 'application/json',
  }`
    : '{ Authorization: `Bearer ${API_KEY}` }'
  const body = example.body
    ? `\n  body: JSON.stringify(${indent(JSON.stringify(example.body, null, 2))}),`
    : ''
  const parse =
    endpoint.response.status === 204
      ? `// ${t('apiDocs.code.noBody')}`
      : endpoint.response.body === undefined
        ? 'const blob = await response.blob()'
        : 'const data = await response.json()'

  return `const response = await fetch('${url}', {
  method: '${endpoint.method}',
  headers: ${headers},${body}
})
${parse}`
}
