import logger from '@adonisjs/core/services/logger'
import redis from '@adonisjs/redis/services/main'
import env from '#start/env'

/**
 * Cache de consultas no Redis, organizado por namespace.
 *
 * Cada namespace é um hash (`tolkien:cache:<ns>`) com um campo por consulta.
 * Invalidar é apagar o hash inteiro, então todas as consultas daquele
 * escopo (uma conexão, um chat...) expiram juntas, num comando só.
 *
 * Corrida: se o namespace for invalidado enquanto a consulta roda, o
 * resultado (já velho) não é gravado. Isso é garantido por um contador de
 * geração conferido no mesmo script Lua que grava.
 *
 * Com o Redis fora do ar, tudo continua funcionando, só que sem cache.
 */

const PREFIX = 'tolkien:cache'
const hashKey = (ns: string) => `${PREFIX}:${ns}`
const genKey = (ns: string) => `${PREFIX}:gen:${ns}`

/** Grava só se a geração não mudou desde a leitura. */
const WRITE_IF_SAME_GEN = `
local current = redis.call('GET', KEYS[2]) or '0'
if current ~= ARGV[1] then return 0 end
redis.call('HSET', KEYS[1], ARGV[2], ARGV[3])
redis.call('EXPIRE', KEYS[1], ARGV[4])
return 1`

/** Junta invalidações do mesmo instante (um lote de histórico gera milhares). */
const FLUSH_DELAY_MS = 25

class CacheService {
  readonly enabled = env.get('CACHE_ENABLED', true)
  private pendingForget = new Set<string>()
  private flushTimer: NodeJS.Timeout | null = null

  private get ready() {
    return this.enabled && redis.connection().status === 'ready'
  }

  /**
   * Devolve o valor em cache ou calcula, grava e devolve.
   * O valor precisa ser serializável em JSON.
   */
  async remember<T>(ns: string, field: string, ttlSeconds: number, compute: () => Promise<T>) {
    if (!this.ready) return compute()

    let generation = '0'
    try {
      const [[, cached], [, gen]] = (await redis
        .pipeline()
        .hget(hashKey(ns), field)
        .get(genKey(ns))
        .exec()) as [[unknown, string | null], [unknown, string | null]]
      if (cached !== null) return JSON.parse(cached) as T
      generation = gen ?? '0'
    } catch (error) {
      logger.debug({ err: error, ns }, 'cache: leitura falhou')
      return compute()
    }

    const value = await compute()
    redis
      .eval(
        WRITE_IF_SAME_GEN,
        2,
        hashKey(ns),
        genKey(ns),
        generation,
        field,
        JSON.stringify(value),
        String(ttlSeconds)
      )
      .catch((error) => logger.debug({ err: error, ns }, 'cache: gravação falhou'))
    return value
  }

  /** Invalida os namespaces (em lote, logo em seguida). */
  forget(...namespaces: string[]) {
    if (!this.enabled) return
    for (const ns of namespaces) this.pendingForget.add(ns)
    this.flushTimer ??= setTimeout(() => void this.flush(), FLUSH_DELAY_MS)
  }

  /** Invalida agora (use quando a próxima leitura precisa ver o dado novo). */
  async forgetNow(...namespaces: string[]) {
    if (!this.ready || !namespaces.length) return
    const pipeline = redis.pipeline()
    for (const ns of namespaces)
      pipeline.del(hashKey(ns)).incr(genKey(ns)).expire(genKey(ns), 86_400)
    await pipeline
      .exec()
      .catch((error) => logger.debug({ err: error }, 'cache: invalidação falhou'))
  }

  private async flush() {
    this.flushTimer = null
    const namespaces = [...this.pendingForget]
    this.pendingForget.clear()
    await this.forgetNow(...namespaces)
  }
}

const cache = new CacheService()
export default cache

/** Namespaces e validade do cache do WhatsApp. */
export const waCache = {
  connections: () => 'wa:connections',
  session: (key: string) => `wa:${key}`,
  chat: (key: string, chatJid: string) => `wa:${key}:chat:${chatJid}`,
  ttl: { connections: 300, session: 300, chat: 120 },
}
