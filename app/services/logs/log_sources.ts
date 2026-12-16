import type { AppLogEntry } from './app_log_sink.js'
import type { LogCategory, LogInput, LogLevel } from './activity_log.js'

/**
 * Como cada fonte vira um registro do log geral: categoria, nível e uma
 * mensagem curta em português.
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
  'connection.update': { category: 'connection', label: 'Conexão atualizada' },
  'connection.qr': { category: 'connection', label: 'QR code gerado', omitData: true },
  'connection.reconnecting': { category: 'connection', label: 'Reconectando', level: 'warn' },
  'history.sync': { category: 'connection', label: 'Histórico sincronizado' },
  'messages.upsert': { category: 'message', label: 'Mensagens novas' },
  'messages.update': { category: 'message', label: 'Mensagens atualizadas' },
  'messages.delete': { category: 'message', label: 'Mensagens apagadas' },
  'messages.reaction': { category: 'message', label: 'Reações' },
  'messages.receipt': {
    category: 'message',
    label: 'Confirmações de entrega/leitura',
    level: 'debug',
  },
  'media.downloaded': { category: 'message', label: 'Mídia baixada' },
  'media.failed': { category: 'message', label: 'Falha ao baixar mídia', level: 'warn' },
  'chats.upsert': { category: 'chat', label: 'Chats novos' },
  'chats.update': { category: 'chat', label: 'Chats atualizados' },
  'chats.delete': { category: 'chat', label: 'Chats apagados' },
  'labels.edit': { category: 'chat', label: 'Etiqueta editada' },
  'labels.association': { category: 'chat', label: 'Etiqueta aplicada/removida' },
  'blocklist.update': { category: 'contact', label: 'Bloqueios atualizados' },
  'contacts.upsert': { category: 'contact', label: 'Contatos novos' },
  'contacts.update': { category: 'contact', label: 'Contatos atualizados' },
  'groups.upsert': { category: 'group', label: 'Grupos novos' },
  'groups.update': { category: 'group', label: 'Grupos atualizados' },
  'groups.participants': { category: 'group', label: 'Participantes do grupo' },
  'groups.join_request': { category: 'group', label: 'Pedido para entrar no grupo' },
  'newsletter.reaction': { category: 'chat', label: 'Reação em canal', level: 'debug' },
  'newsletter.view': { category: 'chat', label: 'Visualização em canal', level: 'debug' },
  'call': { category: 'call', label: 'Chamada (aviso do WhatsApp)' },
  'call.incoming': { category: 'call', label: 'Ligação recebida tocando' },
  'call.state': { category: 'call', label: 'Ligação mudou de estado', level: 'debug' },
  'call.ended': { category: 'call', label: 'Ligação encerrada' },
  'call.recorded': { category: 'call', label: 'Gravação da ligação salva' },
  'call.analyzed': { category: 'call', label: 'Ligação analisada pela IA', omitData: true },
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
    message: entry.message || '(sem mensagem)',
    data: Object.keys(data).length ? data : undefined,
  }
}
