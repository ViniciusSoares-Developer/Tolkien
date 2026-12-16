import { randomUUID } from 'node:crypto'
import logger from '@adonisjs/core/services/logger'
import redis from '@adonisjs/redis/services/main'
import {
  BufferJSON,
  fetchLatestBaileysVersion,
  type GroupMetadata,
  type PossiblyExtendedCacheStore,
  type WAVersion,
} from 'baileys'
import whatsappConfig from '#config/whatsapp'

/**
 * Tudo o que o WhatsApp guarda no Redis além das filas e do Pub/Sub:
 *  - caches do Baileys (metadados de grupo, mídia enviada, dispositivos);
 *  - trava por sessão, para duas instâncias nunca abrirem a mesma conexão;
 *  - versão do WhatsApp Web (evita uma consulta externa a cada conexão).
 *
 * Redis fora do ar nunca impede a conexão: os caches viram "miss" e a
 * trava é ignorada (com aviso no log).
 */

const PREFIX = 'tolkien:wa'
const isReady = () => redis.connection().status === 'ready'

const encode = (value: unknown) => JSON.stringify(value, BufferJSON.replacer)
const decode = <T>(value: string | null): T | undefined =>
  value === null ? undefined : (JSON.parse(value, BufferJSON.reviver) as T)

/* -------------------------- Caches do Baileys -------------------------- */

/**
 * `CacheStore` do Baileys no Redis, com validade. Valores com Buffer
 * (chaves de mídia) são serializados com o BufferJSON.
 */
export class RedisCacheStore implements PossiblyExtendedCacheStore {
  constructor(
    private namespace: string,
    private ttlSeconds: number
  ) {}

  private key(id: string) {
    return `${PREFIX}:${this.namespace}:${id}`
  }

  /** O tipo do Baileys pede `Promise<T>`, mas um "miss" devolve `undefined`. */
  async get<T>(id: string): Promise<T> {
    if (!isReady()) return undefined as T
    try {
      return decode<T>(await redis.get(this.key(id))) as T
    } catch {
      return undefined as T
    }
  }

  async mget<T>(ids: string[]): Promise<Record<string, T | undefined>> {
    const result: Record<string, T | undefined> = {}
    if (!ids.length || !isReady()) return result
    try {
      const values = await redis.mget(...ids.map((id) => this.key(id)))
      ids.forEach((id, index) => (result[id] = decode<T>(values[index])))
    } catch {
      // miss
    }
    return result
  }

  async set<T>(id: string, value: T) {
    if (!isReady()) return
    await redis.set(this.key(id), encode(value), 'EX', this.ttlSeconds).catch(() => {})
  }

  async del(id: string) {
    if (!isReady()) return
    await redis.del(this.key(id)).catch(() => {})
  }

  async flushAll() {
    if (!isReady()) return
    let cursor = '0'
    do {
      const [next, keys] = await redis.scan(cursor, 'MATCH', this.key('*'), 'COUNT', 500)
      if (keys.length) await redis.del(...keys)
      cursor = next
    } while (cursor !== '0')
  }
}

/** Caches do Baileys de uma sessão. */
export function baileysCaches(sessionKey: string) {
  return {
    /** Mídia já enviada (mesma URL não é enviada de novo para o servidor). */
    mediaCache: new RedisCacheStore(`${sessionKey}:media`, 60 * 60),
    /** Aparelhos de cada contato (evita consultar a cada envio). */
    userDevicesCache: new RedisCacheStore(`${sessionKey}:devices`, 5 * 60),
    /** Tentativas de reenvio por mensagem (sobrevive a reinícios). */
    msgRetryCounterCache: new RedisCacheStore(`${sessionKey}:retry`, 60 * 60),
    /** Metadados de grupo: sem ele, cada envio para grupo busca os participantes. */
    groups: new RedisCacheStore(`${sessionKey}:group`, 5 * 60),
  }
}

/**
 * `cachedGroupMetadata` do Baileys: lê do Redis; se não tiver, busca no
 * WhatsApp e guarda.
 */
export function groupMetadataCache(
  store: RedisCacheStore,
  fetch: (jid: string) => Promise<GroupMetadata>
) {
  return async (jid: string) => {
    const cached = await store.get<GroupMetadata | undefined>(jid)
    if (cached) return cached
    try {
      const metadata = await fetch(jid)
      await store.set(jid, metadata)
      return metadata
    } catch {
      return undefined
    }
  }
}

/* --------------------------- Versão do WhatsApp --------------------------- */

const VERSION_KEY = `${PREFIX}:baileys-version`

/** Versão do WhatsApp Web, guardada por 6 horas. */
export async function cachedBaileysVersion(): Promise<WAVersion> {
  if (isReady()) {
    const cached = await redis.get(VERSION_KEY).catch(() => null)
    if (cached) return JSON.parse(cached) as WAVersion
  }
  const { version, error } = await fetchLatestBaileysVersion()
  // Em caso de erro o Baileys devolve a versão embutida: não guarda.
  if (!error && isReady()) {
    await redis.set(VERSION_KEY, JSON.stringify(version), 'EX', 6 * 60 * 60).catch(() => {})
  }
  return version
}

/* ------------------------------ Trava por sessão ------------------------------ */

/** Identifica este processo como dono das travas. */
export const INSTANCE_ID = randomUUID()

const lockKey = (sessionKey: string) => `${PREFIX}:lock:${sessionKey}`

const RENEW = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('PEXPIRE', KEYS[1], ARGV[2])
end
return 0`

const RELEASE = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('DEL', KEYS[1])
end
return 0`

export type LockResult = 'acquired' | 'held' | 'unavailable'

/**
 * Trava distribuída de uma sessão: só o processo dono abre o socket. Se o
 * processo morrer, a trava expira sozinha em `lockTtlMs`.
 */
export const sessionLocks = {
  async acquire(sessionKey: string): Promise<LockResult> {
    if (!isReady()) return 'unavailable'
    try {
      const ttl = whatsappConfig.reconnect.lockTtlMs
      const ok = await redis.set(lockKey(sessionKey), INSTANCE_ID, 'PX', ttl, 'NX')
      if (ok) return 'acquired'
      // Já é nossa (ex.: reconexão no mesmo processo): só renova.
      const renewed = await redis.eval(RENEW, 1, lockKey(sessionKey), INSTANCE_ID, String(ttl))
      return renewed === 1 ? 'acquired' : 'held'
    } catch (error) {
      logger.warn({ err: error, sessionKey }, 'whatsapp: trava indisponível, seguindo sem ela')
      return 'unavailable'
    }
  },

  /** Renova as travas; devolve as que foram perdidas para outro processo. */
  async renew(sessionKeys: string[]): Promise<string[]> {
    if (!sessionKeys.length || !isReady()) return []
    const ttl = String(whatsappConfig.reconnect.lockTtlMs)
    const lost: string[] = []
    await Promise.all(
      sessionKeys.map(async (key) => {
        const ok = await redis.eval(RENEW, 1, lockKey(key), INSTANCE_ID, ttl).catch(() => null)
        // null = Redis com erro: não derruba a sessão por isso.
        if (ok === 0) {
          const taken = await redis
            .set(lockKey(key), INSTANCE_ID, 'PX', ttl, 'NX')
            .catch(() => null)
          if (!taken) lost.push(key)
        }
      })
    )
    return lost
  },

  async release(sessionKey: string) {
    if (!isReady()) return
    await redis.eval(RELEASE, 1, lockKey(sessionKey), INSTANCE_ID).catch(() => {})
  },

  /** Milissegundos até a trava de outro processo expirar. */
  async remainingMs(sessionKey: string) {
    if (!isReady()) return 0
    return Math.max(0, await redis.pttl(lockKey(sessionKey)).catch(() => 0))
  },
}

/** Espera o Redis ficar pronto (até `timeoutMs`). Devolve se ficou. */
export async function waitForRedis(timeoutMs: number) {
  const deadline = Date.now() + timeoutMs
  while (!isReady() && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  return isReady()
}
