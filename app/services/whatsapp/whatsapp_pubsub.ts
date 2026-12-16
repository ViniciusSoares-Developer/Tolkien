import logger from '@adonisjs/core/services/logger'
import activityLog from '#services/logs/activity_log'
import { whatsappEventToLog } from '#services/logs/log_sources'
import redis from '@adonisjs/redis/services/main'
import { BufferJSON } from 'baileys'
import whatsappConfig from '#config/whatsapp'
import { randomUUIDv7 } from 'node:crypto'

/**
 * Publica os eventos do WhatsApp no Redis (Pub/Sub) para sistemas externos
 * acompanharem em tempo real, sem consultar a API.
 *
 * Cada evento vai para dois canais:
 *   - `<prefix>:events`               → todos os eventos de todas as conexões;
 *   - `<prefix>:<key>:<evento>`       → por conexão e tipo (use PSUBSCRIBE,
 *                                        ex.: `whatsapp:<key>:*` ou `whatsapp:*:messages.upsert`).
 *
 * O envio é "dispare e esqueça": se o Redis estiver fora, o evento é
 * descartado e o WhatsApp segue funcionando. Pub/Sub não guarda eventos:
 * só recebe quem estiver inscrito no momento.
 */

export interface PubSubEnvelope<T = unknown> {
  id: string
  event: string
  sessionKey: string
  timestamp: string
  data: T
}

export type WhatsappEventName =
  | 'connection.update'
  | 'connection.qr'
  | 'connection.reconnecting'
  | 'messages.upsert'
  | 'messages.update'
  | 'messages.delete'
  | 'messages.reaction'
  | 'messages.receipt'
  | 'media.downloaded'
  | 'media.failed'
  | 'chats.upsert'
  | 'chats.update'
  | 'chats.delete'
  | 'contacts.upsert'
  | 'contacts.update'
  | 'groups.upsert'
  | 'groups.update'
  | 'groups.participants'
  | 'groups.join_request'
  | 'presence.update'
  | 'call'
  | 'call.incoming'
  | 'call.state'
  | 'call.ended'
  | 'call.recorded'
  | 'call.analyzed'
  | 'labels.edit'
  | 'labels.association'
  | 'blocklist.update'
  | 'newsletter.reaction'
  | 'newsletter.view'
  | 'history.sync'

const { enabled, prefix } = whatsappConfig.pubsub

export const pubsubChannels = {
  all: `${prefix}:events`,
  event: (sessionKey: string, event: string) => `${prefix}:${sessionKey}:${event}`,
}

/** Evita encher o log quando o Redis cai: um aviso por minuto. */
let lastWarnAt = 0

export function publish<T>(sessionKey: string, event: WhatsappEventName, data: T) {
  // Log geral (tela "Logs"): registra o evento mesmo com o Pub/Sub desligado.
  if (activityLog.running) {
    const entry = whatsappEventToLog(sessionKey, event, data)
    if (entry) activityLog.record(entry)
  }
  if (!enabled) return
  if (Array.isArray(data) && data.length === 0) return
  if (redis.connection().status !== 'ready') return

  const envelope: PubSubEnvelope<T> = {
    id: randomUUIDv7(),
    event,
    sessionKey,
    timestamp: new Date().toISOString(),
    data,
  }

  let payload: string
  try {
    payload = JSON.stringify(envelope, BufferJSON.replacer)
  } catch (error) {
    logger.warn({ err: error, event }, 'whatsapp pubsub: evento não serializável')
    return
  }

  redis
    .pipeline()
    .publish(pubsubChannels.all, payload)
    .publish(pubsubChannels.event(sessionKey, event), payload)
    .exec()
    .catch((error) => {
      if (Date.now() - lastWarnAt < 60_000) return
      lastWarnAt = Date.now()
      logger.warn({ err: error }, 'whatsapp pubsub: falha ao publicar')
    })
}

export const pubsub = { publish, channels: pubsubChannels, enabled }
