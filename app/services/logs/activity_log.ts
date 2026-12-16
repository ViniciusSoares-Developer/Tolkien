import { MongoClient, ObjectId, type Collection, type Filter } from 'mongodb'
import logsConfig from '#config/logs'

/**
 * Log geral do sistema no MongoDB (tela "Logs").
 *
 * Fontes:
 *  - eventos do WhatsApp (tudo o que passa pelo Pub/Sub: conexão, mensagens,
 *    mídias, chats, grupos, ligações...);
 *  - requisições HTTP do painel e da API REST;
 *  - login/logout e chave de API recusada;
 *  - os logs da própria aplicação (pino) a partir de `LOGS_APP_LEVEL`.
 *
 * `record()` nunca bloqueia nem lança: os registros vão para um buffer e são
 * gravados em lote. Com o MongoDB fora, o buffer segura até `maxBuffered`
 * registros (descartando os mais antigos) e tenta de novo.
 */

export const LOG_LEVELS = ['debug', 'info', 'warn', 'error'] as const
export type LogLevel = (typeof LOG_LEVELS)[number]

export const LOG_CATEGORIES = [
  'connection',
  'message',
  'chat',
  'contact',
  'group',
  'call',
  'ai',
  'queue',
  'auth',
  'api',
  'http',
  'system',
] as const
export type LogCategory = (typeof LOG_CATEGORIES)[number]

export interface HttpLogInfo {
  method: string
  path: string
  status: number
  durationMs: number
  ip?: string
  userAgent?: string
  route?: string
}

export interface LogInput {
  level?: LogLevel
  category: LogCategory
  message: string
  /** Nome curto do evento (ex.: `messages.upsert`, `login.failed`). */
  event?: string
  sessionKey?: string | null
  data?: unknown
  http?: HttpLogInfo
}

export interface LogDocument {
  _id?: ObjectId
  at: Date
  level: LogLevel
  category: LogCategory
  message: string
  event?: string
  sessionKey?: string
  data?: unknown
  http?: HttpLogInfo
}

export interface LogQuery {
  categories?: LogCategory[]
  levels?: LogLevel[]
  sessionKey?: string
  search?: string
  from?: Date
  to?: Date
  /** Paginação: registros mais antigos que este id. */
  before?: string
  limit?: number
}

/* -------------------------------- Limpeza -------------------------------- */

/** Chaves cujo valor nunca vai para o log. */
const SECRET_KEY =
  /pass(word)?|secret|token|api[-_]?key|authorization|cookie|creds|private|access[-_]?key|signature/i

function sanitize(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value
  if (typeof value === 'bigint') return value.toString()
  if (typeof value === 'function' || typeof value === 'symbol') return undefined
  if (value instanceof Date) return value
  if (value instanceof Error) {
    return { name: value.name, message: value.message, stack: value.stack?.slice(0, 4000) }
  }
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) {
    return `<${value.byteLength} bytes>`
  }
  if (typeof value === 'string') return value.length > 4000 ? `${value.slice(0, 4000)}…` : value
  if (typeof value !== 'object') return value
  if (depth >= 8) return '<…>'

  if (Array.isArray(value)) {
    const items = value.slice(0, 100).map((item) => sanitize(item, depth + 1))
    if (value.length > 100) items.push(`<+${value.length - 100} itens>`)
    return items
  }
  const out: Record<string, unknown> = {}
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    // Chaves com "." ou "$" não são aceitas pelo MongoDB.
    const safeKey = key.replace(/^\$/, '_').replace(/\./g, '_')
    out[safeKey] = SECRET_KEY.test(key) ? '[oculto]' : sanitize(item, depth + 1)
  }
  return out
}

/** Limpa e limita o tamanho do `data` (acima do limite guarda só um trecho do JSON). */
export function prepareData(data: unknown) {
  if (data === undefined) return undefined
  const clean = sanitize(data)
  let json: string
  try {
    json = JSON.stringify(clean)
  } catch {
    return { unserializable: true }
  }
  if (json === undefined) return undefined
  if (Buffer.byteLength(json) <= logsConfig.maxDataBytes) return clean
  return { truncated: true, preview: json.slice(0, logsConfig.maxDataBytes) }
}

function escapeRegex(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/* -------------------------------- Serviço -------------------------------- */

class ActivityLog {
  private client?: MongoClient
  private collection?: Collection<LogDocument>
  private buffer: LogDocument[] = []
  private timer?: NodeJS.Timeout
  private flushing = false
  private started = false
  private dropped = 0
  private lastErrorAt = 0

  get enabled() {
    return logsConfig.enabled
  }

  get running() {
    return this.started
  }

  /** Conecta e começa a gravar (chamado pelo provider no servidor web). */
  async start() {
    if (!this.enabled || this.started) return
    this.started = true
    this.timer = setInterval(() => void this.flush(), logsConfig.flushIntervalMs)
    this.timer.unref()
    try {
      await this.ensureCollection()
    } catch (error) {
      this.reportError('não foi possível conectar ao MongoDB', error)
    }
  }

  async stop() {
    if (!this.started) return
    clearInterval(this.timer)
    await this.flush()
    this.started = false
    await this.client?.close().catch(() => {})
    this.client = undefined
    this.collection = undefined
  }

  /** Registra um evento. Não espera o banco e nunca lança. */
  record(input: LogInput) {
    if (!this.started) return
    try {
      const doc: LogDocument = {
        at: new Date(),
        level: input.level ?? 'info',
        category: input.category,
        message: input.message.slice(0, 2000),
      }
      if (input.event) doc.event = input.event
      if (input.sessionKey) doc.sessionKey = input.sessionKey
      if (input.http) doc.http = input.http
      const data = prepareData(input.data)
      if (data !== undefined) doc.data = data

      this.buffer.push(doc)
      if (this.buffer.length > logsConfig.maxBuffered) {
        const excess = this.buffer.length - logsConfig.maxBuffered
        this.buffer.splice(0, excess)
        this.dropped += excess
      }
      if (this.buffer.length >= logsConfig.batchSize) void this.flush()
    } catch {
      // Log nunca derruba quem chamou.
    }
  }

  private async ensureCollection() {
    if (this.collection) return this.collection
    this.client ??= new MongoClient(logsConfig.url, {
      serverSelectionTimeoutMS: 3_000,
      appName: 'tolkien-logs',
    })
    await this.client.connect()
    const collection = this.client
      .db(logsConfig.database)
      .collection<LogDocument>(logsConfig.collection)
    // Expira cada registro depois de `retentionDays` (também serve à ordenação por data).
    const expireAfterSeconds = logsConfig.retentionDays * 86_400
    try {
      await collection.createIndex({ at: 1 }, { name: 'ttl_at', expireAfterSeconds })
    } catch (error) {
      // Índice já existe com outra retenção (LOGS_RETENTION_DAYS mudou): só atualiza o prazo.
      if ((error as { code?: number }).code !== 85) throw error
      await this.client
        .db(logsConfig.database)
        .command({ collMod: logsConfig.collection, index: { name: 'ttl_at', expireAfterSeconds } })
    }
    await collection.createIndexes([
      { key: { category: 1, at: -1 }, name: 'category_at' },
      { key: { level: 1, at: -1 }, name: 'level_at' },
      { key: { sessionKey: 1, at: -1 }, name: 'session_at', sparse: true },
    ])
    this.collection = collection
    return collection
  }

  /** Grava o que está no buffer. */
  async flush() {
    if (this.flushing || !this.buffer.length) return
    this.flushing = true
    const batch = this.buffer.splice(0, this.buffer.length)
    try {
      const collection = await this.ensureCollection()
      if (this.dropped) {
        batch.push({
          at: new Date(),
          level: 'warn',
          category: 'system',
          event: 'logs.dropped',
          message: `${this.dropped} log records dropped (MongoDB unavailable)`,
        })
        this.dropped = 0
      }
      await collection.insertMany(batch, { ordered: false })
    } catch (error) {
      // Devolve o lote para a fila (na frente) e tenta no próximo ciclo.
      this.buffer.unshift(...batch)
      if (this.buffer.length > logsConfig.maxBuffered) {
        const excess = this.buffer.length - logsConfig.maxBuffered
        this.buffer.splice(0, excess)
        this.dropped += excess
      }
      this.collection = undefined
      this.reportError('falha ao gravar no MongoDB', error)
    } finally {
      this.flushing = false
    }
  }

  /**
   * Erros do próprio log vão direto para o console (não para o logger, que
   * copia para cá e entraria em laço). No máximo um aviso por minuto.
   */
  private reportError(message: string, error: unknown) {
    if (Date.now() - this.lastErrorAt < 60_000) return
    this.lastErrorAt = Date.now()
    console.warn(`[logs] ${message}: ${(error as Error)?.message ?? error}`)
  }

  /* ------------------------------- Consulta ------------------------------- */

  private filter(query: LogQuery, withCategory = true): Filter<LogDocument> {
    const filter: Filter<LogDocument> = {}
    if (withCategory && query.categories?.length) filter.category = { $in: query.categories }
    if (query.levels?.length) filter.level = { $in: query.levels }
    if (query.sessionKey) filter.sessionKey = query.sessionKey
    if (query.from || query.to) {
      filter.at = {}
      if (query.from) filter.at.$gte = query.from
      if (query.to) filter.at.$lte = query.to
    }
    if (query.search?.trim()) {
      const regex = { $regex: escapeRegex(query.search.trim()), $options: 'i' }
      filter.$or = [
        { message: regex },
        { event: regex },
        { 'http.path': regex },
        { sessionKey: regex },
      ]
    }
    return filter
  }

  /** Confere se o MongoDB responde (para o painel). */
  async ping() {
    await this.ensureCollection()
    await this.client!.db(logsConfig.database).command({ ping: 1 })
  }

  /** Registros do filtro, do mais novo para o mais antigo. */
  async find(query: LogQuery) {
    const collection = await this.ensureCollection()
    const limit = Math.min(Math.max(query.limit ?? 100, 1), 500)
    const filter = this.filter(query)
    if (query.before && ObjectId.isValid(query.before)) {
      filter._id = { $lt: new ObjectId(query.before) }
    }
    const docs = await collection
      .find(filter)
      .sort({ _id: -1 })
      .limit(limit + 1)
      .toArray()
    const hasMore = docs.length > limit
    return { docs: docs.slice(0, limit), hasMore }
  }

  /** Quantidade por categoria e por nível, com os demais filtros aplicados. */
  async counts(query: LogQuery) {
    const collection = await this.ensureCollection()
    const [byCategory, byLevel] = await Promise.all([
      collection
        .aggregate<{ _id: LogCategory; count: number }>([
          { $match: this.filter(query, false) },
          { $group: { _id: '$category', count: { $sum: 1 } } },
        ])
        .toArray(),
      collection
        .aggregate<{ _id: LogLevel; count: number }>([
          { $match: this.filter(query) },
          { $group: { _id: '$level', count: { $sum: 1 } } },
        ])
        .toArray(),
    ])
    return {
      categories: Object.fromEntries(byCategory.map((c) => [c._id, c.count])) as Partial<
        Record<LogCategory, number>
      >,
      levels: Object.fromEntries(byLevel.map((l) => [l._id, l.count])) as Partial<
        Record<LogLevel, number>
      >,
    }
  }
}

export const activityLog = new ActivityLog()
export default activityLog
