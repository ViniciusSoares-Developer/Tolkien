import type { AppLogEntry } from './app_log_sink.js'
import type { LogCategory, LogInput, LogLevel } from './activity_log.js'

/**
 * Como cada fonte vira um registro do log geral: categoria, nível e uma
 * mensagem curta em inglês (idioma principal; o log é gravado num idioma só).
 */

/* ---------------------------- Eventos do WhatsApp ---------------------------- */

interface EventRule {
  category: LogCategory
  label: string
  level?: LogLevel
  /** Não guarda o `data` (ex.: QR code, que permite parear a conta). */
  omitData?: boolean
}

const EVENT_RULES: Record<string, EventRule> = {
  'connection.update': { category: 'connection', label: 'Connection updated' },
  'connection.qr': { category: 'connection', label: 'QR code generated', omitData: true },
  'connection.reconnecting': { category: 'connection', label: 'Reconnecting', level: 'warn' },
  'history.sync': { category: 'connection', label: 'History synced' },
  'messages.upsert': { category: 'message', label: 'New messages' },
  'messages.update': { category: 'message', label: 'Messages updated' },
  'messages.delete': { category: 'message', label: 'Messages deleted' },
  'messages.reaction': { category: 'message', label: 'Reactions' },
  'messages.receipt': {
    category: 'message',
    label: 'Delivery/read receipts',
    level: 'debug',
  },
  'media.downloaded': { category: 'message', label: 'Media downloaded' },
  'media.failed': { category: 'message', label: 'Media download failed', level: 'warn' },
  'chats.upsert': { category: 'chat', label: 'New chats' },
  'chats.update': { category: 'chat', label: 'Chats updated' },
  'chats.delete': { category: 'chat', label: 'Chats deleted' },
  'labels.edit': { category: 'chat', label: 'Label edited' },
  'labels.association': { category: 'chat', label: 'Label applied/removed' },
  'blocklist.update': { category: 'contact', label: 'Blocklist updated' },
  'contacts.upsert': { category: 'contact', label: 'New contacts' },
  'contacts.update': { category: 'contact', label: 'Contacts updated' },
  'groups.upsert': { category: 'group', label: 'New groups' },
  'groups.update': { category: 'group', label: 'Groups updated' },
  'groups.participants': { category: 'group', label: 'Group participants' },
  'groups.join_request': { category: 'group', label: 'Group join request' },
  'newsletter.reaction': { category: 'chat', label: 'Channel reaction', level: 'debug' },
  'newsletter.view': { category: 'chat', label: 'Channel view', level: 'debug' },
  'call': { category: 'call', label: 'Call (WhatsApp notice)' },
  'call.incoming': { category: 'call', label: 'Incoming call ringing' },
  'call.state': { category: 'call', label: 'Call state changed', level: 'debug' },
  'call.ended': { category: 'call', label: 'Call ended' },
  'call.recorded': { category: 'call', label: 'Call recording saved' },
  'call.analyzed': { category: 'call', label: 'Call analyzed by AI', omitData: true },
}

/** Eventos de volume alto e pouco valor para o histórico. */
const SKIPPED_EVENTS = new Set(['presence.update'])

function describeCount(data: unknown) {
  if (Array.isArray(data)) return data.length
  if (data && typeof data === 'object') {
    for (const key of ['messages', 'chats', 'contacts', 'items', 'participants']) {
      const value = (data as Record<string, unknown>)[key]
      if (Array.isArray(value)) return value.length
    }
  }
  return null
}

export function whatsappEventToLog(
  sessionKey: string,
  event: string,
  data: unknown
): LogInput | null {
  if (SKIPPED_EVENTS.has(event)) return null
  const rule = EVENT_RULES[event] ?? { category: 'system' as const, label: event }

  let message = rule.label
  const count = describeCount(data)
  if (count !== null && count !== 1) message += ` (${count})`

  let level = rule.level ?? 'info'
  if (event === 'connection.update' && data && typeof data === 'object') {
    const status = (data as Record<string, unknown>).status
    if (typeof status === 'string') {
      message += `: ${status}`
      if (['logged_out', 'replaced'].includes(status)) level = 'warn'
    }
  }
  if (event === 'call.ended' && data && typeof data === 'object') {
    const { reason, durationSeconds } = data as Record<string, unknown>
    if (reason) message += ` (${reason}${durationSeconds ? `, ${durationSeconds}s` : ''})`
  }

  return {
    level,
    category: rule.category,
    event,
    sessionKey,
    message,
    data: rule.omitData ? undefined : data,
  }
}

/* ---------------------------- Logs da aplicação ---------------------------- */

const LEVEL_NUMBER: Record<LogLevel, number> = { debug: 20, info: 30, warn: 40, error: 50 }

function levelName(level: number): LogLevel {
  if (level >= 50) return 'error'
  if (level >= 40) return 'warn'
  if (level >= 30) return 'info'
  return 'debug'
}

/** Categoria pelo módulo de origem ou pelo começo da mensagem ("whatsapp ligações: ..."). */
function appCategory(message: string, bindings: Record<string, unknown>): LogCategory {
  const text = message.toLowerCase()
  if (/liga[çc][õo]es|\bcall/.test(text)) return 'call'
  if (/queue|fila/.test(text)) return 'queue'
  if (/\bia\b|\bai\b|intelig[êe]ncia/.test(text)) return 'ai'
  if (/\bapi\b|webhook/.test(text)) return 'api'
  if (bindings.module === 'baileys' || text.startsWith('whatsapp')) return 'connection'
  return 'system'
}

export function appLogToLog(entry: AppLogEntry, minLevel: LogLevel): LogInput | null {
  if (entry.level < LEVEL_NUMBER[minLevel]) return null
  const { bindings, object } = entry
  const sessionKey =
    (typeof bindings.key === 'string' && bindings.key) ||
    (typeof object?.key === 'string' && object.key) ||
    (typeof object?.sessionKey === 'string' && object.sessionKey) ||
    null

  // Dados extras: o objeto do log + o módulo de origem (sem as bindings padrão do pino).
  const context = { ...bindings }
  delete context.pid
  delete context.hostname
  delete context.name
  const data = { ...context, ...object }

  return {
    level: levelName(entry.level),
    category: appCategory(entry.message, bindings),
    event: bindings.module ? `app.${String(bindings.module)}` : 'app',
    sessionKey,
    message: entry.message || '(no message)',
    data: Object.keys(data).length ? data : undefined,
  }
}
