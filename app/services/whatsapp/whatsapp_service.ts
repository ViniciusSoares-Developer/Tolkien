import { EventEmitter } from 'node:events'
import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import logger from '@adonisjs/core/services/logger'
import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import makeWASocket, {
  jidNormalizedUser,
  proto,
  type WAMediaUpload,
  type WAPresence,
  BufferJSON,
  DisconnectReason,
  makeCacheableSignalKeyStore,
  type AnyMessageContent,
  type ConnectionState,
  type WASocket,
} from 'baileys'
import whatsappConfig from '#config/whatsapp'
import WhatsappAiSetting, { type AiProvider } from '#models/whatsapp_ai_setting'
import WhatsappAuthKey from '#models/whatsapp_auth_key'
import WhatsappChat from '#models/whatsapp_chat'
import WhatsappMessage from '#models/whatsapp_message'
import WhatsappSession, {
  type WhatsappSessionSettings,
  type WhatsappStatus,
} from '#models/whatsapp_session'
import { AiError, generateAiReply, type AiTurn } from './ai_client.js'
import whatsappCalls from './whatsapp_calls.js'
import { downloadMessageMedia } from './media_downloader.js'
import { usePostgresAuthState } from './postgres_auth_state.js'
import { closeQueues, startWorkers, type AiJob } from './whatsapp_queue.js'
import { randomUUIDv7 } from 'node:crypto'
import WhatsappError from './whatsapp_error.js'
import { pubsub } from './whatsapp_pubsub.js'
import { realtime } from './whatsapp_realtime.js'
import {
  baileysCaches,
  cachedBaileysVersion,
  groupMetadataCache,
  sessionLocks,
  waitForRedis,
} from './whatsapp_redis.js'
import { loadStoredMessage, WhatsappStore } from './whatsapp_store.js'

export type { WhatsappStatus } from '#models/whatsapp_session'

export interface WhatsappEvents {
  qr: [key: string, qr: string]
  open: [key: string, jid: string | undefined]
  close: [key: string, reason: number | undefined]
  logged_out: [key: string]
}

/** Tabelas com dados da conta (todas por `session_key`), apagadas ao deslogar. */
const SESSION_DATA_TABLES = [
  'whatsapp_poll_votes',
  'whatsapp_message_receipts',
  'whatsapp_message_reactions',
  'whatsapp_label_associations',
  'whatsapp_labels',
  'whatsapp_messages',
  'whatsapp_group_join_requests',
  'whatsapp_group_participants',
  'whatsapp_groups',
  'whatsapp_newsletters',
  'whatsapp_calls',
  'whatsapp_blocklist',
  'whatsapp_chats',
  'whatsapp_lid_mappings',
  'whatsapp_contacts',
] as const

export interface AiSettingsInput {
  provider: AiProvider
  model: string
  apiKey?: string | null
  baseUrl?: string | null
  host?: string | null
  port?: number | null
  systemPrompt?: string | null
  contextMessages?: number
  maxTokens?: number
  transcriptionModel?: string | null
  transcriptionBaseUrl?: string | null
  transcriptionApiKey?: string | null
  callAnalysisPrompt?: string | null
}

/** Pasta das mídias baixadas da sessão. */
const sessionMediaDir = (key: string) =>
  join(whatsappConfig.mediaPath, key.replace(/[^a-zA-Z0-9._-]/g, '_'))

type BaileysLogger = NonNullable<Parameters<typeof makeWASocket>[0]['logger']>

interface RetryState {
  /** Tentativas seguidas sem conseguir abrir a conexão. */
  attempt: number
  timer?: NodeJS.Timeout
  /** Quando a próxima tentativa acontece (ms epoch). */
  nextAt?: number
}

/** Dados da mídia publicados no Pub/Sub (`media.downloaded` / `media.failed`). */
function mediaEvent(row: WhatsappMessage) {
  return {
    id: row.id,
    messageId: row.messageId,
    chatJid: row.chatJid,
    mediaType: row.mediaType,
    mimetype: row.mediaMime,
    fileName: row.mediaFileName,
    size: row.mediaSize,
    status: row.mediaStatus,
    error: row.mediaError,
    url: row.mediaStatus === 'downloaded' ? `/api/v1/media/${row.id}` : null,
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Gerencia várias conexões do WhatsApp (Baileys), cada uma identificada por
 * uma key única gerada no momento em que a conexão é criada.
 *
 * - `connections` (Set) guarda as keys ativas e impede duplicatas;
 * - credenciais e chaves de sinal ficam no PostgreSQL, então as conexões
 *   sobrevivem a reinícios do servidor (veja `restoreSessions`);
 * - tudo o que a conexão sincroniza é salvo pelo `WhatsappStore`.
 */
export class WhatsappService extends EventEmitter<WhatsappEvents> {
  /** Keys das conexões ativas (sem duplicatas). */
  readonly connections = new Set<string>()

  private sockets = new Map<string, WASocket>()
  private stores = new Map<string, WhatsappStore>()
  private qrCodes = new Map<string, string>()
  /** Keys que estão abrindo um socket agora; evita dois sockets na mesma key. */
  private starting = new Set<string>()
  /** Keys fechadas de propósito; não devem reconectar. */
  private closing = new Set<string>()
  /** Keys paradas nesta execução (fechadas, deslogadas, substituídas): o vigia não reabre. */
  private stopped = new Set<string>()
  /** Reconexões agendadas, com backoff exponencial. */
  private retries = new Map<string, RetryState>()
  /** Caches do Baileys no Redis, por sessão. */
  private caches = new Map<string, ReturnType<typeof baileysCaches>>()
  private watchdog?: NodeJS.Timeout
  private lockRenewer?: NodeJS.Timeout
  private shuttingDown = false

  /**
   * Gera a key da conexão como UUIDv7: os primeiros 48 bits são o momento
   * da conexão (ms) e o resto é aleatório, então é única e ordenável no tempo.
   */
  private generateKey(): string {
    let key: string
    do {
      key = randomUUIDv7()
    } while (this.connections.has(key))
    return key
  }

  /** Altera as flags de retenção da conexão (valem a partir de agora). */
  async updateSettings(key: string, settings: Partial<WhatsappSessionSettings>) {
    const session = await WhatsappSession.findByKey(key)
    if (!session) throw WhatsappError.connectionNotFound(key)
    await session.merge(settings).save()
    this.stores.get(key)?.setSettings(session.settings)
    realtime.connectionsChanged()
    return session.settings
  }

  /* ---------------------------------- IA ----------------------------------- */

  /** Liga/desliga a "Utilização de IA" de um chat. */
  async setChatAi(key: string, chatJid: string, enabled: boolean) {
    const chat = await WhatsappChat.findByJid(key, chatJid)
    if (!chat)
      throw new WhatsappError('Chat não encontrado', { status: 404, code: 'chat_not_found' })
    if (enabled && !(await WhatsappAiSetting.findForSession(key))) {
      throw WhatsappError.invalid(
        'Configure o provedor de IA da conexão antes de ligar a IA no chat'
      )
    }
    await chat.merge({ aiEnabled: enabled }).save()
    realtime.chatsChanged(key)
    return enabled
  }

  /**
   * Grava o provedor de IA da conexão. `apiKey` vazio mantém a chave salva;
   * `null` apaga.
   */
  async saveAiSettings(key: string, input: AiSettingsInput) {
    const session = await WhatsappSession.findByKey(key)
    if (!session) throw WhatsappError.connectionNotFound(key)

    const settings =
      (await WhatsappAiSetting.findForSession(key)) ??
      new WhatsappAiSetting().merge({ sessionKey: key })
    settings.merge({
      provider: input.provider,
      model: input.model,
      baseUrl: input.provider === 'compatible' ? (input.baseUrl ?? null) : null,
      host: input.provider === 'local' ? (input.host ?? null) : null,
      port: input.provider === 'local' ? (input.port ?? null) : null,
      systemPrompt: input.systemPrompt?.trim() || null,
      contextMessages: input.contextMessages ?? settings.contextMessages ?? 20,
      maxTokens: input.maxTokens ?? settings.maxTokens ?? 1024,
    })
    if (input.transcriptionModel !== undefined) {
      settings.transcriptionModel = input.transcriptionModel?.trim() || null
    }
    if (input.transcriptionBaseUrl !== undefined) {
      settings.transcriptionBaseUrl = input.transcriptionBaseUrl?.trim() || null
    }
    if (input.callAnalysisPrompt !== undefined) {
      settings.callAnalysisPrompt = input.callAnalysisPrompt?.trim() || null
    }
    if (input.apiKey === null) settings.setApiKey(null)
    else if (input.apiKey) settings.setApiKey(input.apiKey)
    if (input.transcriptionApiKey === null) settings.setTranscriptionApiKey(null)
    else if (input.transcriptionApiKey) settings.setTranscriptionApiKey(input.transcriptionApiKey)

    if (['anthropic', 'openai'].includes(settings.provider) && !settings.apiKey) {
      throw WhatsappError.invalid('Informe a chave da API do provedor')
    }
    await settings.save()
    return settings
  }

  /** Remove o provedor de IA e desliga a IA em todos os chats da conexão. */
  async deleteAiSettings(key: string) {
    await WhatsappAiSetting.query().where('session_key', key).delete()
    await WhatsappChat.forSession(key).where('ai_enabled', true).update({ ai_enabled: false })
    realtime.chatsChanged(key)
  }

  /** Manda uma mensagem de teste para a IA configurada e devolve a resposta. */
  async testAi(key: string) {
    const settings = await WhatsappAiSetting.findForSession(key)
    if (!settings) throw WhatsappError.invalid('Configure o provedor de IA primeiro')
    try {
      return await generateAiReply(settings, [
        { role: 'user', content: 'Olá! Responda só "ok" para testar a conexão.' },
      ])
    } catch (error) {
      if (error instanceof AiError) throw WhatsappError.invalid(error.message)
      throw error
    }
  }

  /** Job da fila `whatsapp-ai`: responde a última mensagem recebida do chat. */
  private async answerWithAi({ sessionKey, chatJid, messageId }: AiJob) {
    const [settings, chat] = await Promise.all([
      WhatsappAiSetting.findForSession(sessionKey),
      WhatsappChat.findByJid(sessionKey, chatJid),
    ])
    if (!settings || !chat?.aiEnabled) return

    const recent = await WhatsappMessage.forChat(sessionKey, chatJid)
      .whereNull('deleted_at')
      .whereNotNull('text')
      .whereNot('type', 'system')
      .orderByRaw('sent_at DESC NULLS LAST, id DESC')
      .limit(settings.contextMessages)
    // Chegou outra mensagem depois desta (ou já respondemos): o job dela responde.
    const last = recent[0]
    if (!last || last.fromMe || last.messageId !== messageId) return

    const isGroup = chatJid.endsWith('@g.us')
    const history: AiTurn[] = recent.reverse().map((m) => ({
      role: m.fromMe ? 'assistant' : 'user',
      content: isGroup && !m.fromMe ? `${m.pushName || m.senderJid}: ${m.text}` : m.text!,
    }))

    if (!this.sockets.has(sessionKey)) throw new Error('conexão fechada, tentando de novo')
    await this.sendPresence(sessionKey, 'composing', chatJid).catch(() => {})

    let reply: string
    try {
      reply = await generateAiReply(settings, history)
    } catch (error) {
      await this.sendPresence(sessionKey, 'paused', chatJid).catch(() => {})
      if (error instanceof AiError) {
        logger.warn({ key: sessionKey, chatJid, err: error.message }, 'whatsapp ia: sem resposta')
        return
      }
      throw error
    }

    await this.sendPresence(sessionKey, 'paused', chatJid).catch(() => {})
    if (reply) await this.sendText(sessionKey, chatJid, reply)
  }

  /** Store da sessão (um por key, reaproveitado entre reconexões). */
  storeFor(key: string): WhatsappStore {
    let store = this.stores.get(key)
    if (!store) {
      store = new WhatsappStore(key)
      this.stores.set(key, store)
    }
    return store
  }

  /**
   * Cria uma nova conexão, persiste no banco e começa o pareamento.
   * Escute o evento `qr` (ou use `getQr`) para obter o QR code.
   */
  async createConnection(settings: Partial<WhatsappSessionSettings> = {}): Promise<string> {
    const key = this.generateKey()

    await WhatsappSession.create({ key, status: 'connecting', ...settings })

    await this.connect(key)
    realtime.connectionsChanged()
    return key
  }

  /**
   * Reabre as conexões que já estavam pareadas (conectaram ao menos uma vez
   * e não foram deslogadas). Chamado ao subir o servidor; abre poucas por
   * vez, com um intervalo entre elas, para não disparar tudo junto no
   * WhatsApp. Depois liga o vigia, que reabre o que tiver ficado para trás.
   */
  async restoreSessions(): Promise<void> {
    this.startSupervisor()
    // Dá um tempo para o Redis conectar: a trava depende dele.
    await waitForRedis(5_000)

    const sessions = await WhatsappSession.restorable().whereNotNull('jid').select('key')
    const queue = sessions.map((session) => session.key)
    const { restoreConcurrency } = whatsappConfig.reconnect

    const worker = async () => {
      for (let key = queue.shift(); key; key = queue.shift()) {
        await this.tryConnect(key)
        await sleep(750)
      }
    }
    await Promise.all(Array.from({ length: Math.min(restoreConcurrency, queue.length) }, worker))

    const opened = sessions.filter((s) => this.sockets.has(s.key)).length
    logger.info(`whatsapp: ${opened}/${sessions.length} sessão(ões) restaurada(s)`)
  }

  /* ----------------------------- Supervisor ------------------------------ */

  /**
   * Liga o vigia (reabre sessões pareadas que não estão rodando nem
   * agendadas) e a renovação das travas no Redis.
   */
  private startSupervisor() {
    if (this.watchdog) return
    const { watchdogIntervalMs, lockTtlMs } = whatsappConfig.reconnect

    this.watchdog = setInterval(() => {
      this.watch().catch((error) => logger.warn({ err: error }, 'whatsapp: erro no vigia'))
    }, watchdogIntervalMs)
    this.watchdog.unref()

    this.lockRenewer = setInterval(
      () => {
        this.renewLocks().catch(() => {})
      },
      Math.floor(lockTtlMs / 3)
    )
    this.lockRenewer.unref()
  }

  private async watch() {
    if (this.shuttingDown) return
    const sessions = await WhatsappSession.restorable().whereNotNull('jid').select('key')
    for (const { key } of sessions) {
      if (
        this.sockets.has(key) ||
        this.starting.has(key) ||
        this.stopped.has(key) ||
        this.retries.get(key)?.timer
      ) {
        continue
      }
      logger.info({ key }, 'whatsapp: vigia reabrindo sessão')
      await this.tryConnect(key)
    }
  }

  /** Renova as travas das sessões deste processo; solta as que outro tomou. */
  private async renewLocks() {
    const lost = await sessionLocks.renew([...new Set([...this.connections, ...this.starting])])
    for (const key of lost) {
      logger.warn({ key }, 'whatsapp: trava tomada por outra instância, fechando aqui')
      this.cancelRetry(key)
      this.closing.add(key)
      whatsappCalls.detach(key)
      this.sockets.get(key)?.end(undefined)
      this.sockets.delete(key)
      this.qrCodes.delete(key)
      this.connections.delete(key)
    }
    if (lost.length) realtime.connectionsChanged()
  }

  /** Espera da tentativa `attempt`: 2s, 4s, 8s... até 5min, com ±20% de variação. */
  private backoff(attempt: number) {
    const { baseDelayMs, maxDelayMs } = whatsappConfig.reconnect
    const delay = Math.min(maxDelayMs, baseDelayMs * 2 ** Math.min(attempt, 20))
    return Math.round(delay * (0.8 + Math.random() * 0.4))
  }

  /** Agenda a próxima tentativa de reconexão da key. */
  private scheduleReconnect(key: string, reason?: number) {
    if (this.shuttingDown || this.stopped.has(key)) return

    const state = this.retries.get(key) ?? { attempt: 0 }
    clearTimeout(state.timer)

    // Reinício pedido pelo próprio WhatsApp (ex.: logo após parear): na hora.
    const immediate = reason === DisconnectReason.restartRequired
    const delay = immediate ? 0 : this.backoff(state.attempt)
    if (!immediate) state.attempt++

    state.nextAt = Date.now() + delay
    state.timer = setTimeout(() => {
      state.timer = undefined
      state.nextAt = undefined
      this.tryConnect(key).catch(() => {})
    }, delay)
    this.retries.set(key, state)

    logger.info({ key, reason, attempt: state.attempt, delay }, 'whatsapp: reconexão agendada')
    if (!immediate) {
      pubsub.publish(key, 'connection.reconnecting', {
        attempt: state.attempt,
        delayMs: delay,
        nextAttemptAt: new Date(state.nextAt).toISOString(),
        reason: reason ?? null,
      })
      realtime.connectionsChanged()
    }
  }

  private cancelRetry(key: string) {
    clearTimeout(this.retries.get(key)?.timer)
    this.retries.delete(key)
  }

  /**
   * Tenta abrir a conexão; se falhar, agenda outra tentativa. Se outra
   * instância tem a trava, desiste por ora (o vigia tenta de novo depois).
   */
  private async tryConnect(key: string) {
    if (this.shuttingDown || this.stopped.has(key)) return
    if (this.sockets.has(key) || this.starting.has(key)) return

    try {
      await this.connect(key, { automatic: true })
    } catch (error) {
      if (error instanceof WhatsappError && error.code === 'connection_locked') {
        logger.debug({ key }, 'whatsapp: sessão aberta em outra instância')
        return
      }
      if (error instanceof WhatsappError && error.code === 'connection_not_found') {
        this.cancelRetry(key)
        return
      }
      logger.warn({ err: error, key }, 'whatsapp: falha ao abrir conexão')
      this.scheduleReconnect(key)
    }
  }

  /**
   * Situação da reconexão automática: tentativas seguidas e quando é a
   * próxima (`null` se a conexão não está se recuperando de uma queda).
   */
  reconnectInfo(key: string): { attempt: number; nextAttemptAt: string | null } | null {
    const state = this.retries.get(key)
    if (!state || state.attempt === 0) return null
    return {
      attempt: state.attempt,
      nextAttemptAt: state.nextAt ? new Date(state.nextAt).toISOString() : null,
    }
  }

  /** Workers da fila (histórico e mídias). */
  startQueueWorkers() {
    startWorkers({
      history: async (job) => {
        const session = await WhatsappSession.findByKey(job.data.sessionKey)
        if (!session) return
        const batch = JSON.parse(job.data.payload, BufferJSON.reviver)
        await this.storeFor(job.data.sessionKey).applyHistory(batch)
      },
      media: async (job) => {
        const { sessionKey, messageRowId } = job.data
        let row: WhatsappMessage | undefined
        try {
          row = await downloadMessageMedia(messageRowId, this.sockets.get(sessionKey))
        } catch (error) {
          // Só avisa a falha na última tentativa da fila.
          if (job.attemptsMade + 1 >= (job.opts.attempts ?? 1)) {
            const failed = await WhatsappMessage.find(messageRowId)
            if (failed) {
              realtime.messagesChanged(sessionKey, failed.chatJid)
              pubsub.publish(sessionKey, 'media.failed', mediaEvent(failed))
            }
          }
          throw error
        }
        if (!row) return
        realtime.messagesChanged(sessionKey, row.chatJid)
        pubsub.publish(
          sessionKey,
          row.mediaStatus === 'downloaded' ? 'media.downloaded' : 'media.failed',
          mediaEvent(row)
        )
      },
      ai: (job) => this.answerWithAi(job.data),
      // Import tardio: a análise usa as consultas, que dependem deste serviço.
      callAnalysis: async (job) => {
        const { runCallAnalysis } = await import('./call_analysis.js')
        await runCallAnalysis(job)
      },
    })
  }

  /**
   * Abre (ou reabre) o socket de uma key existente no banco.
   *
   * Antes de abrir, pega a trava da sessão no Redis: se outra instância do
   * servidor já está com ela, falha com `connection_locked`. Chamadas
   * manuais (API, tela) tiram a key da lista de paradas; as automáticas
   * (`automatic`) respeitam essa lista.
   */
  async connect(key: string, { automatic = false } = {}): Promise<WASocket> {
    const existing = this.sockets.get(key)
    if (existing) return existing
    if (this.starting.has(key)) {
      throw new Error(`whatsapp: conexão ${key} já está sendo iniciada`)
    }

    this.starting.add(key)
    this.closing.delete(key)
    if (!automatic) this.stopped.delete(key)

    try {
      const session = await WhatsappSession.findByKey(key)
      if (!session) throw WhatsappError.connectionNotFound(key)

      const lock = await sessionLocks.acquire(key)
      if (lock === 'held') throw WhatsappError.lockedElsewhere()

      const { state, saveCreds } = await usePostgresAuthState(key)
      const version = await cachedBaileysVersion()
      const baileysLogger = logger.child({ module: 'baileys', key }) as unknown as BaileysLogger
      baileysLogger.level = 'warn'

      const caches = this.cachesFor(key)
      let socket: WASocket | undefined

      socket = makeWASocket({
        version,
        logger: baileysLogger,
        auth: {
          creds: state.creds,
          keys: makeCacheableSignalKeyStore(state.keys, baileysLogger),
        },
        printQRInTerminal: false,
        // [nome, plataforma, versão]: com a plataforma "Desktop" o WhatsApp mostra
        // o nome em "Aparelhos conectados" em vez de "Google Chrome".
        browser: [whatsappConfig.deviceName, 'Desktop', '1.0.0'],
        markOnlineOnConnect: false,
        // Pede ao celular o histórico completo na primeira conexão (se a
        // conexão foi criada para importar o histórico antigo).
        syncFullHistory: session.importHistory,
        // Mensagens salvas: usadas para reenvio e para descriptografar votos de enquete.
        getMessage: (msgKey) => loadStoredMessage(key, msgKey),
        // Caches no Redis: menos consultas ao WhatsApp e sobrevivem a reinícios.
        mediaCache: caches.mediaCache,
        userDevicesCache: caches.userDevicesCache,
        msgRetryCounterCache: caches.msgRetryCounterCache,
        cachedGroupMetadata: groupMetadataCache(caches.groups, (jid) => {
          if (!socket) throw new Error('socket ainda não criado')
          return socket.groupMetadata(jid)
        }),
      })

      this.connections.add(key)
      this.sockets.set(key, socket)

      socket.ev.on('creds.update', saveCreds)
      // Ligações de voz/vídeo pela interface (um gerenciador por socket).
      whatsappCalls.attach(key, socket)
      // Salva contatos, chats, mensagens, grupos, comunidades, canais etc.
      this.storeFor(key).attach(socket)
      // Grupo mudou: o próximo envio busca os metadados atualizados.
      socket.ev.on('groups.update', (updates) => {
        for (const update of updates) if (update.id) caches.groups.del(update.id)
      })
      socket.ev.on('group-participants.update', ({ id }) => caches.groups.del(id))
      socket.ev.on('groups.upsert', (groups) => {
        for (const group of groups) caches.groups.set(group.id, group)
      })

      const opened = socket
      socket.ev.on('connection.update', (update) => {
        this.handleConnectionUpdate(key, opened, update).catch((error) =>
          logger.error({ err: error, key }, 'whatsapp: erro em connection.update')
        )
      })

      return socket
    } finally {
      this.starting.delete(key)
    }
  }

  private cachesFor(key: string) {
    let caches = this.caches.get(key)
    if (!caches) {
      caches = baileysCaches(key)
      this.caches.set(key, caches)
    }
    return caches
  }

  private async handleConnectionUpdate(
    key: string,
    socket: WASocket,
    update: Partial<ConnectionState>
  ) {
    const { connection, qr, lastDisconnect } = update

    if (qr) {
      this.qrCodes.set(key, qr)
      await this.setStatus(key, 'qr')
      realtime.qr(key, qr)
      pubsub.publish(key, 'connection.qr', { qr })
      this.emit('qr', key, qr)
    }

    if (connection === 'open') {
      this.qrCodes.delete(key)
      this.cancelRetry(key)
      const jid = socket.user?.id
      await this.setStatus(key, 'open', {
        jid: jid ?? null,
        pushName: socket.user?.name ?? null,
        loggedOutAt: null,
      })
      logger.info({ key, jid }, 'whatsapp: conectado')
      this.emit('open', key, jid)
    }

    if (connection === 'close') {
      // Ignora o close de um socket antigo que já foi substituído.
      if (this.sockets.get(key) !== socket) return

      this.sockets.delete(key)
      this.qrCodes.delete(key)
      whatsappCalls.detach(key)

      const statusCode = (lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)
        ?.output?.statusCode
      this.emit('close', key, statusCode)

      if (this.closing.has(key)) {
        this.closing.delete(key)
        this.connections.delete(key)
        return
      }

      if (statusCode === DisconnectReason.loggedOut) {
        logger.warn({ key }, 'whatsapp: sessão deslogada (histórico mantido)')
        this.stop(key)
        await this.markLoggedOut(key)
        this.emit('logged_out', key)
        return
      }

      if (statusCode === DisconnectReason.connectionReplaced) {
        logger.warn({ key }, 'whatsapp: sessão aberta em outro lugar, não reconectando')
        this.stop(key)
        await this.setStatus(key, 'replaced')
        return
      }

      // Pareamento nunca concluído (os QR codes expiraram): não fica gerando
      // QR para sempre. Reabra pela tela ou pela API para tentar de novo.
      if (!socket.authState.creds.me && statusCode !== DisconnectReason.restartRequired) {
        logger.info({ key }, 'whatsapp: QR code expirou sem pareamento')
        this.stop(key)
        await this.setStatus(key, 'closed')
        return
      }

      await this.setStatus(key, 'closed')
      this.scheduleReconnect(key, statusCode)
    }
  }

  /** Para a key nesta execução: sem socket, sem reconexão e sem trava. */
  private stop(key: string) {
    this.cancelRetry(key)
    this.stopped.add(key)
    this.connections.delete(key)
    this.sockets.delete(key)
    this.qrCodes.delete(key)
    whatsappCalls.detach(key)
    sessionLocks.release(key).catch(() => {})
  }

  /**
   * Fecha uma conexão.
   *  - sem opções: só fecha o socket (a sessão volta no próximo boot);
   *  - `logout`: desconecta o aparelho do WhatsApp, mas mantém o histórico;
   *  - `purge`: desloga e apaga tudo (banco e mídias em disco).
   */
  async disconnect(key: string, { logout = false, purge = false } = {}): Promise<void> {
    const socket = this.sockets.get(key)
    this.closing.add(key)
    this.cancelRetry(key)
    this.stopped.add(key)

    if (logout || purge) {
      await socket?.logout().catch(() => {})
      if (purge) {
        await this.purgeSession(key)
      } else {
        await this.markLoggedOut(key)
      }
    } else {
      socket?.end(undefined)
      await this.setStatus(key, 'closed')
    }

    this.stop(key)
    realtime.connectionsChanged()
  }

  /** Fecha todos os sockets sem deslogar (usado no shutdown do app). */
  async shutdown(): Promise<void> {
    this.shuttingDown = true
    clearInterval(this.watchdog)
    clearInterval(this.lockRenewer)
    for (const state of this.retries.values()) clearTimeout(state.timer)
    this.retries.clear()

    const keys = [...this.connections]
    await whatsappCalls.shutdown()
    for (const [key, socket] of this.sockets) {
      this.closing.add(key)
      socket.end(undefined)
    }
    this.sockets.clear()
    this.qrCodes.clear()
    this.connections.clear()
    // Solta as travas para outra instância (ou o próximo boot) assumir na hora.
    await Promise.all(keys.map((key) => sessionLocks.release(key)))
    await closeQueues()
  }

  /* --------------------------------- Envio ---------------------------------- */

  private requireSocket(key: string) {
    const socket = this.sockets.get(key)
    if (!socket?.user) throw WhatsappError.connectionNotOpen()
    return socket
  }

  /** Mensagem salva no formato completo do Baileys (para responder/citar). */
  private async loadFullMessage(key: string, chatJid: string, messageId: string) {
    const message = await WhatsappMessage.findByMessageId(key, chatJid, messageId)
    return message?.toWAMessage()
  }

  /**
   * Envia qualquer conteúdo suportado pelo Baileys (texto, mídia, enquete,
   * localização...). A mensagem enviada volta pelo `messages.upsert` e é
   * salva pelo store como as demais.
   */
  async send(
    key: string,
    chatJid: string,
    content: AnyMessageContent,
    { quotedId }: { quotedId?: string } = {}
  ) {
    const socket = this.requireSocket(key)
    const quoted = quotedId ? await this.loadFullMessage(key, chatJid, quotedId) : undefined
    return socket.sendMessage(chatJid, content, { quoted })
  }

  async sendText(key: string, chatJid: string, text: string, options?: { quotedId?: string }) {
    return this.send(key, chatJid, { text }, options)
  }

  async sendReaction(key: string, chatJid: string, messageId: string, emoji: string) {
    const target = await WhatsappMessage.findByMessageId(key, chatJid, messageId)
    if (!target) throw WhatsappError.messageNotFound()

    return this.send(key, chatJid, { react: { text: emoji, key: target.waKey } })
  }

  /** Marca as mensagens não lidas de um chat como lidas. */
  async markChatRead(key: string, chatJid: string) {
    const socket = this.requireSocket(key)
    const unread = await WhatsappMessage.forChat(key, chatJid)
      .where('from_me', false)
      .where((q) => q.whereNull('status').orWhere('status', '<', 4))
      .orderBy('sent_at', 'desc')
      .limit(100)
      .select('chat_jid', 'message_id', 'from_me', 'sender_jid')

    if (unread.length) await socket.readMessages(unread.map((m) => m.waKey))

    const chat = await WhatsappChat.findByJid(key, chatJid)
    await chat?.clearUnread()
    realtime.chatsChanged(key)
  }

  /**
   * Pede ao celular mensagens mais antigas de um chat. Elas chegam depois
   * pelo evento de histórico e são salvas normalmente.
   */
  async fetchOlderMessages(key: string, chatJid: string, count = 50) {
    const socket = this.requireSocket(key)
    const oldest = await WhatsappMessage.forChat(key, chatJid)
      .whereNotNull('sent_at')
      .orderBy('sent_at', 'asc')
      .select('chat_jid', 'message_id', 'from_me', 'sender_jid', 'sent_at')
      .first()
    if (!oldest?.sentAt) {
      throw WhatsappError.invalid('Nenhuma mensagem salva neste chat para usar como referência')
    }

    return socket.fetchMessageHistory(
      Math.min(count, 50),
      oldest.waKey,
      Math.floor(oldest.sentAt.toSeconds())
    )
  }

  /** Edita o texto (ou legenda) de uma mensagem enviada pela conta. */
  async editMessage(key: string, chatJid: string, messageId: string, text: string) {
    const target = await WhatsappMessage.findByMessageId(key, chatJid, messageId)
    if (!target?.fromMe) throw WhatsappError.messageNotFound()
    return this.send(key, chatJid, { text, edit: target.waKey })
  }

  /** Apaga para todos uma mensagem enviada pela conta (ou, em grupos, como admin). */
  async deleteMessage(key: string, chatJid: string, messageId: string) {
    const target = await WhatsappMessage.findByMessageId(key, chatJid, messageId)
    if (!target) throw WhatsappError.messageNotFound()
    return this.send(key, chatJid, { delete: target.waKey })
  }

  /** Encaminha uma mensagem salva para outro chat. */
  async forwardMessage(key: string, fromChatJid: string, messageId: string, toJid: string) {
    const original = await this.loadFullMessage(key, fromChatJid, messageId)
    if (!original) throw WhatsappError.messageNotFound()
    return this.send(key, toJid, { forward: original })
  }

  /**
   * Álbum: envia a mensagem-pai (quantas fotos/vídeos virão) e depois cada
   * mídia associada a ela. Devolve a mensagem-pai.
   */
  async sendAlbum(
    key: string,
    chatJid: string,
    items: {
      type: 'image' | 'video'
      upload: { upload: WAMediaUpload; mimetype?: string }
      caption?: string
    }[],
    { quotedId }: { quotedId?: string } = {}
  ) {
    const parent = await this.send(
      key,
      chatJid,
      {
        album: {
          expectedImageCount: items.filter((i) => i.type === 'image').length,
          expectedVideoCount: items.filter((i) => i.type === 'video').length,
        },
      },
      { quotedId }
    )
    if (!parent) throw WhatsappError.invalid('O WhatsApp não aceitou o álbum')

    const association = { type: 'MEDIA_ALBUM' as const, parent: parent.key }
    for (const item of items) {
      const { upload, mimetype } = item.upload
      await this.send(
        key,
        chatJid,
        item.type === 'image'
          ? { image: upload, mimetype, caption: item.caption, association }
          : { video: upload, mimetype, caption: item.caption, association }
      )
    }
    return parent
  }

  /** Fixa (ou desafixa) uma mensagem no chat. */
  async pinMessage(
    key: string,
    chatJid: string,
    messageId: string,
    {
      unpin = false,
      duration = 604_800,
    }: { unpin?: boolean; duration?: 86400 | 604800 | 2592000 } = {}
  ) {
    const target = await WhatsappMessage.findByMessageId(key, chatJid, messageId)
    if (!target) throw WhatsappError.messageNotFound()
    return this.send(key, chatJid, {
      pin: target.waKey,
      type: unpin ? proto.PinInChat.Type.UNPIN_FOR_ALL : proto.PinInChat.Type.PIN_FOR_ALL,
      time: unpin ? undefined : duration,
    })
  }

  /** "Digitando…", "gravando áudio…", online/offline. */
  async sendPresence(key: string, presence: WAPresence, chatJid?: string) {
    const socket = this.requireSocket(key)
    if (chatJid) await socket.presenceSubscribe(chatJid).catch(() => {})
    await socket.sendPresenceUpdate(presence, chatJid)
  }

  /**
   * Converte o destino em JID. Aceita JID pronto (`...@g.us`,
   * `...@s.whatsapp.net`, `...@newsletter`, `...@lid`) ou um número com DDI.
   * Números são confirmados no WhatsApp, o que também resolve o nono dígito.
   */
  async resolveRecipient(key: string, to: string): Promise<string> {
    const value = to.trim()
    if (value.includes('@')) return jidNormalizedUser(value)

    const [found] = await this.checkNumbers(key, [value])
    if (!found?.exists || !found.jid) throw WhatsappError.notOnWhatsapp(value)
    return found.jid
  }

  /** Verifica se cada número tem WhatsApp e devolve o JID correto. */
  async checkNumbers(key: string, numbers: string[]) {
    const socket = this.requireSocket(key)
    return Promise.all(
      numbers.map(async (number) => {
        const digits = number.replace(/\D/g, '')
        if (digits.length < 8 || digits.length > 15) {
          return { number, exists: false, jid: null as string | null }
        }
        const [result] = (await socket.onWhatsApp(digits)) ?? []
        return {
          number,
          exists: Boolean(result?.exists),
          jid: result?.exists ? jidNormalizedUser(result.jid) : null,
        }
      })
    )
  }

  /* ------------------------------- Pareamento ------------------------------- */

  /**
   * Espera o primeiro QR code da conexão (ou ela abrir, se já estava
   * pareada). Devolve o QR, ou `null` se a conexão abriu sem precisar dele.
   */
  waitForQr(key: string, timeoutMs = 20_000): Promise<string | null> {
    const current = this.qrCodes.get(key)
    if (current) return Promise.resolve(current)

    return new Promise((resolve, reject) => {
      const cleanup = () => {
        clearTimeout(timer)
        this.off('qr', onQr)
        this.off('open', onOpen)
        this.off('close', onClose)
      }
      const onQr = (k: string, qr: string) => k === key && (cleanup(), resolve(qr))
      const onOpen = (k: string) => k === key && (cleanup(), resolve(null))
      const onClose = (k: string, reason: number | undefined) =>
        k === key &&
        reason === DisconnectReason.loggedOut &&
        (cleanup(), reject(WhatsappError.invalid('A conexão foi encerrada antes do QR code')))
      const timer = setTimeout(() => {
        cleanup()
        reject(WhatsappError.timeout('O WhatsApp não respondeu a tempo. Tente de novo.'))
      }, timeoutMs)

      this.on('qr', onQr)
      this.on('open', onOpen)
      this.on('close', onClose)
    })
  }

  /**
   * Gera o código de 8 caracteres para parear digitando no celular
   * (Dispositivos conectados → Conectar com número de telefone).
   */
  async requestPairingCode(key: string, phone: string) {
    const digits = phone.replace(/\D/g, '')
    if (digits.length < 8 || digits.length > 15) {
      throw WhatsappError.invalid('Informe o número com DDI, só dígitos (ex.: 5511999998888)')
    }
    if (!this.sockets.has(key)) await this.connect(key)
    if (this.sockets.get(key)?.authState.creds.registered) throw WhatsappError.alreadyPaired()

    // O pedido só é aceito depois que o socket recebeu o primeiro QR.
    const qr = await this.waitForQr(key)
    if (qr === null) throw WhatsappError.alreadyPaired()
    const code = await this.sockets.get(key)!.requestPairingCode(digits)
    return code.match(/.{1,4}/g)?.join('-') ?? code
  }

  /* -------------------------------- Consulta -------------------------------- */

  getSocket(key: string): WASocket | undefined {
    return this.sockets.get(key)
  }

  getQr(key: string): string | undefined {
    return this.qrCodes.get(key)
  }

  has(key: string): boolean {
    return this.connections.has(key)
  }

  list(): string[] {
    return [...this.connections]
  }

  private async setStatus(
    key: string,
    status: WhatsappStatus,
    extra: Partial<Pick<WhatsappSession, 'jid' | 'pushName' | 'creds' | 'loggedOutAt'>> = {}
  ) {
    const session = await WhatsappSession.findByKey(key)
    if (!session) return
    const previous = session.status
    await session.merge({ status, ...extra }).save()
    realtime.status(key, status)
    if (previous !== status) {
      pubsub.publish(key, 'connection.update', {
        status,
        previous,
        jid: session.jid,
        phone: session.phone,
        pushName: session.pushName,
        reconnect: this.reconnectInfo(key),
      })
    }
  }

  /** Apaga os caches do Baileys da sessão no Redis. */
  private async flushCaches(key: string) {
    const caches = this.cachesFor(key)
    await Promise.all(Object.values(caches).map((cache) => cache.flushAll().catch(() => {})))
    this.caches.delete(key)
  }

  /**
   * Deslogado: as credenciais deixam de valer e são apagadas, mas contatos,
   * chats, mensagens e mídias continuam salvos.
   */
  private async markLoggedOut(key: string) {
    await WhatsappAuthKey.forSession(key).delete()
    await this.setStatus(key, 'logged_out', { creds: null, loggedOutAt: DateTime.now() })
    this.stores.delete(key)
    await this.flushCaches(key)

    // Flag "Manter dados ao deslogar" desligada: a conexão continua listada
    // (pode ser pareada de novo), mas sem nenhum dado da conta anterior.
    const session = await WhatsappSession.findByKey(key)
    if (session && !session.keepDataOnLogout) {
      await this.wipeSessionData(key)
      logger.info({ key }, 'whatsapp: dados da sessão apagados ao deslogar')
    }
  }

  /** Apaga contatos, chats, mensagens, mídias etc., mas mantém a conexão. */
  private async wipeSessionData(key: string) {
    await db.transaction(async (trx) => {
      for (const table of SESSION_DATA_TABLES) {
        await trx.from(table).where('session_key', key).delete()
      }
    })
    await rm(sessionMediaDir(key), { recursive: true, force: true })
    realtime.chatsChanged(key)
  }

  /** Apaga a sessão e todos os dados dela (banco em cascata + mídias). */
  private async purgeSession(key: string) {
    await WhatsappSession.query().where('key', key).delete()
    await rm(sessionMediaDir(key), { recursive: true, force: true })
    this.stores.delete(key)
    await this.flushCaches(key)
  }
}

const whatsappService = new WhatsappService()
export default whatsappService
