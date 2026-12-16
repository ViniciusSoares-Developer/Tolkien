import transmit from '@adonisjs/transmit/services/main'
import cache, { waCache } from '#services/cache_service'

/**
 * Avisos em tempo real (SSE via Transmit) para as telas do WhatsApp.
 * As telas recebem só "o que mudou" e recarregam os dados pelo Inertia.
 * Cada aviso também invalida o cache das consultas daquele escopo.
 *
 * Canais (autorizados em start/transmit.ts):
 *  - whatsapp                      → lista de conexões mudou
 *  - whatsapp/:key                 → status/QR da conexão, lista de chats
 *  - whatsapp/:key/chats/:chat     → mensagens de um chat
 *  - calls                         → ligações tocando/em andamento (todas as conexões)
 */
export type RealtimeEvent =
  | { type: 'connections' }
  | { type: 'status'; status: string }
  | { type: 'qr'; qr: string }
  | { type: 'chats' }
  | { type: 'messages' }
  | { type: 'calls' }

/** Nomes de canal só aceitam letras, números e "/". */
export const channelId = (value: string) => value.replace(/[^a-zA-Z0-9]/g, '_')

export const channels = {
  connections: () => 'whatsapp',
  session: (key: string) => `whatsapp/${channelId(key)}`,
  chat: (key: string, chatJid: string) => `whatsapp/${channelId(key)}/chats/${channelId(chatJid)}`,
  calls: () => 'calls',
}

const DEBOUNCE_MS = 400
const pending = new Map<string, NodeJS.Timeout>()

/** Envia na hora. */
function send(channel: string, event: RealtimeEvent) {
  transmit.broadcast(channel, event as unknown as Record<string, string>)
}

/**
 * Agrupa avisos repetidos do mesmo canal (um histórico grande gera centenas
 * de gravações; a tela só precisa de um aviso).
 */
function debounced(channel: string, event: RealtimeEvent) {
  const id = `${channel}|${event.type}`
  if (pending.has(id)) return
  pending.set(
    id,
    setTimeout(() => {
      pending.delete(id)
      send(channel, event)
    }, DEBOUNCE_MS)
  )
}

export const realtime = {
  connectionsChanged() {
    cache.forget(waCache.connections())
    debounced(channels.connections(), { type: 'connections' })
  },
  status(key: string, status: string) {
    send(channels.session(key), { type: 'status', status })
    this.connectionsChanged()
  },
  qr(key: string, qr: string) {
    send(channels.session(key), { type: 'qr', qr })
  },
  chatsChanged(key: string) {
    cache.forget(waCache.session(key))
    debounced(channels.session(key), { type: 'chats' })
  },
  /** Ligações tocando ou em andamento mudaram (a tela busca a lista de novo). */
  callsChanged() {
    send(channels.calls(), { type: 'calls' })
  },
  messagesChanged(key: string, chatJid: string) {
    // A lista de chats (última mensagem) e as contagens também mudam.
    cache.forget(waCache.chat(key, chatJid), waCache.session(key))
    debounced(channels.chat(key, chatJid), { type: 'messages' })
  },
}
