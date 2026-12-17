/** Helpers de exibição compartilhados pelas telas do WhatsApp. */
import { locale, t, type MessageKey } from '~/i18n'

/** Cores semânticas do Nuxt UI */
export type StatusColor = 'success' | 'warning' | 'neutral' | 'error'

const CONNECTION_STATUS: Record<string, { color: StatusColor; icon: string }> = {
  open: { color: 'success', icon: 'i-lucide-circle-check' },
  connecting: { color: 'warning', icon: 'i-lucide-loader' },
  qr: { color: 'warning', icon: 'i-lucide-qr-code' },
  closed: { color: 'neutral', icon: 'i-lucide-circle-pause' },
  replaced: { color: 'error', icon: 'i-lucide-monitor-x' },
  logged_out: { color: 'error', icon: 'i-lucide-log-out' },
}

/** Rótulo, cor e ícone do status de uma conexão. */
export function connectionStatus(status: string) {
  const known = CONNECTION_STATUS[status]
  if (!known) return { label: status, color: 'neutral' as const, icon: 'i-lucide-circle' }
  return { ...known, label: t(`whatsapp.connectionStatus.${status}` as MessageKey) }
}

export const CHAT_TYPE_ICONS: Record<string, string> = {
  individual: 'i-lucide-user',
  group: 'i-lucide-users',
  community: 'i-lucide-network',
  newsletter: 'i-lucide-megaphone',
  status: 'i-lucide-circle-dashed',
  broadcast: 'i-lucide-radio',
}

/** Busca `prefix.name` no catálogo; devolve `null` se não houver tradução. */
function label(prefix: string, name: string | null | undefined) {
  if (!name) return null
  const key = `${prefix}.${name}` as MessageKey
  const text = t(key)
  return text === key ? null : text
}

/** Tipo do chat (Conversa, Grupo…). */
export const chatTypeLabel = (type: string) => label('whatsapp.chatTypes', type) ?? type

/** Estado de uma ligação no histórico. */
export const callStatusLabel = (status: string) => label('whatsapp.callStatus', status) ?? status

/** Rótulo com emoji de um tipo de mídia (📷 Foto…). */
export const mediaLabel = (type: string | null | undefined) => label('whatsapp.media', type)

/** Rótulo para tipos de mensagem sem texto. */
export const messageTypeLabel = (type: string | null | undefined) =>
  label('whatsapp.messageTypes', type)

const formatters = new Map<string, Intl.DateTimeFormat>()
function formatter(options: Intl.DateTimeFormatOptions) {
  const id = `${locale.value}|${JSON.stringify(options)}`
  let f = formatters.get(id)
  if (!f) {
    f = new Intl.DateTimeFormat(locale.value, options)
    formatters.set(id, f)
  }
  return f
}

export const formatDateTime = (iso: string | null) =>
  iso ? formatter({ dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso)) : '—'
export const formatTime = (iso: string | null) =>
  iso ? formatter({ timeStyle: 'short' }).format(new Date(iso)) : ''
export const formatDay = (iso: string | null) =>
  iso ? formatter({ dateStyle: 'full' }).format(new Date(iso)) : ''
export const formatClock = (iso: string) =>
  formatter({ hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(iso))

/** Hora se for hoje, senão data curta. */
export function formatRelative(iso: string | null) {
  if (!iso) return ''
  const date = new Date(iso)
  const today = new Date()
  return date.toDateString() === today.toDateString()
    ? formatter({ timeStyle: 'short' }).format(date)
    : formatter({ day: '2-digit', month: '2-digit', year: '2-digit' }).format(date)
}

export function formatPhone(phone: string | null) {
  if (!phone) return '—'
  const br = phone.match(/^55(\d{2})(\d{4,5})(\d{4})$/)
  return br ? `+55 (${br[1]}) ${br[2]}-${br[3]}` : `+${phone}`
}

/** Splits a search snippet into highlighted («...») and plain parts. */
export function highlightSnippet(snippet: string) {
  return snippet
    .split(/(«[^»]*»)/)
    .filter(Boolean)
    .map((part) =>
      part.startsWith('«') && part.endsWith('»')
        ? { text: part.slice(1, -1), mark: true }
        : { text: part, mark: false }
    )
}

export function formatBytes(bytes: number | null) {
  if (!bytes) return ''
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  return `${value.toFixed(value < 10 && unit > 0 ? 1 : 0)} ${units[unit]}`
}
