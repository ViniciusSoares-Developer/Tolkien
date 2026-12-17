import { createHash } from 'node:crypto'
import { rm } from 'node:fs/promises'
import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import {
  BufferJSON,
  getContentType,
  isJidBroadcast,
  isJidGroup,
  isJidNewsletter,
  isJidStatusBroadcast,
  jidNormalizedUser,
  normalizeMessageContent,
  toNumber,
  WAMessageStubType,
  type BaileysEventMap,
  type Chat,
  type Contact,
  type GroupMetadata,
  type GroupParticipant,
  type LIDMapping,
  type NewsletterMetadata,
  type WAMessage,
  type WAMessageKey,
  type WASocket,
  proto,
} from 'baileys'
import whatsappConfig from '#config/whatsapp'
import { interactiveReply, REPLY_TYPES } from './interactive_reply.js'
import { openOrNull, refOfRow, sealedContent } from './message_cipher.js'
import { mergeLidChats, pendingLidPairs } from './chat_merge.js'
import WhatsappSession, { type WhatsappSessionSettings } from '#models/whatsapp_session'
import { getMediaInfo, mediaAbsolutePath } from './media_downloader.js'
import { publish } from './whatsapp_pubsub.js'
import { enqueueAi, enqueueHistory, enqueueMedia } from './whatsapp_queue.js'
import { realtime } from './whatsapp_realtime.js'

type Row = Record<string, unknown>
type HistoryBatch = Pick<
  BaileysEventMap['messaging-history.set'],
  'chats' | 'contacts' | 'messages' | 'lidPnMappings'
>

const CHUNK_SIZE = 500

/** Tipos de mensagem que são "controle" e não conteúdo para salvar. */
const IGNORED_MESSAGE_TYPES = new Set([
  'protocolMessage',
  'reactionMessage',
  'encReactionMessage',
  'senderKeyDistributionMessage',
  'messageContextInfo',
  'pollUpdateMessage',
  'keepInChatMessage',
])

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

/** Timestamp do WhatsApp (segundos ou ms, number ou Long) para Date. */
function toDate(value: unknown): Date | null {
  if (value === null || value === undefined) return null
  const n = toNumber(value as number)
  if (!n || n < 0) return null
  return new Date(n > 1e12 ? n : n * 1000)
}

/** Strings vazias/nulas viram `undefined` (não sobrescrevem o banco). */
const str = (value: unknown) =>
  typeof value === 'string' && value.trim() !== '' ? value : undefined

/** O campo veio no objeto? (para updates parciais) */
function has<T extends object>(obj: T, field: keyof T) {
  return field in obj
}

const normalize = (jid: string | null | undefined) => (jid ? jidNormalizedUser(jid) : '')

const isLid = (jid: string) => jid.endsWith('@lid')
const isPn = (jid: string) => jid.endsWith('@s.whatsapp.net')

/** Par LID ↔ número válido a partir de dois JIDs em qualquer ordem. */
function lidPair(a: string | null | undefined, b: string | null | undefined) {
  const [x, y] = [normalize(a), normalize(b)]
  if (isLid(x) && isPn(y)) return { lid: x, pn: y }
  if (isPn(x) && isLid(y)) return { lid: y, pn: x }
  return null
}

/** proto.WebMessageInfo.Status — o histórico às vezes traz o nome do enum ("PLAYED"). */
const MESSAGE_STATUS: Record<string, number> = {
  ERROR: 0,
  PENDING: 1,
  SERVER_ACK: 2,
  DELIVERY_ACK: 3,
  READ: 4,
  PLAYED: 5,
}

/** Status da mensagem como número (coluna smallint); desconhecido vira `null`. */
function toMessageStatus(value: unknown): number | null {
  if (typeof value === 'number') return Number.isInteger(value) ? value : null
  if (typeof value === 'string') {
    if (value in MESSAGE_STATUS) return MESSAGE_STATUS[value]
    const n = Number(value)
    return value.trim() !== '' && Number.isInteger(n) ? n : null
  }
  return null
}

function chatType(jid: string) {
  if (isJidGroup(jid)) return 'group'
  if (isJidNewsletter(jid)) return 'newsletter'
  if (isJidStatusBroadcast(jid)) return 'status'
  if (isJidBroadcast(jid)) return 'broadcast'
  return 'individual'
}

/**
 * Merge do tipo do chat: um grupo vira "community" quando descobrimos que é
 * comunidade, mas um update genérico ("group") não rebaixa uma comunidade.
 */
const chatTypeMerge = () =>
  db.knexRawQuery(
    `CASE WHEN excluded.type = 'community' OR whatsapp_chats.type <> 'community'
      THEN excluded.type ELSE whatsapp_chats.type END`
  )

/** Mídia já baixada não volta para "pending" quando a mensagem é regravada. */
const keepDownloaded = (column: string) =>
  db.knexRawQuery(
    `CASE WHEN whatsapp_messages.media_status = 'downloaded'
      THEN whatsapp_messages.?? ELSE excluded.?? END`,
    [column, column]
  )

/** O Postgres não aceita o caractere \u0000 em text/varchar. */
const stripNul = (value: string) => value.replaceAll('\u0000', '')

/** JSON seguro para jsonb: Buffers em base64 e sem \u0000. */
function toJsonb(value: unknown): string {
  return JSON.stringify(value, BufferJSON.replacer).replace(/\\u0000/g, '')
}

/**
 * Linha de mensagem pronta para o banco: troca `text` e `raw` (abertos) pelas
 * colunas criptografadas e pelo blind index do texto.
 */
function sealMessageRow({ text, raw, ...row }: Row): Row {
  return {
    ...row,
    ...sealedContent(
      refOfRow(row),
      (text as string | null) ?? null,
      (raw as string | null) ?? null
    ),
  }
}

/**
 * Upsert em lote. Linhas com conjuntos de colunas diferentes vão em lotes
 * separados para que um update parcial nunca apague colunas que não vieram.
 */
async function upsertMany(
  table: string,
  rows: Row[],
  conflict: string[],
  customMerge: Record<string, unknown> = {}
) {
  if (!rows.length) return
  const now = new Date()

  // Junta linhas repetidas (mesma chave): o Postgres não aceita a mesma
  // linha duas vezes no mesmo INSERT ... ON CONFLICT.
  const unique = new Map<string, Row>()
  for (const raw of rows) {
    const row = Object.fromEntries(
      Object.entries(raw)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, typeof v === 'string' ? stripNul(v) : v])
    )
    const id = conflict.map((c) => String(row[c])).join('|')
    unique.set(id, { ...unique.get(id), ...row })
  }

  const bySignature = new Map<string, Row[]>()
  for (const row of unique.values()) {
    const signature = Object.keys(row).sort().join(',')
    // push, não spread: copiar a lista a cada linha é O(n²) e travava o event
    // loop por dezenas de segundos em lotes grandes de histórico.
    let group = bySignature.get(signature)
    if (!group) bySignature.set(signature, (group = []))
    group.push(row)
  }

  for (const group of bySignature.values()) {
    const columns = Object.keys(group[0]).filter((c) => !conflict.includes(c))
    const merge: Record<string, unknown> = { updated_at: now }
    for (const column of columns) {
      merge[column] = customMerge[column] ?? db.knexRawQuery('excluded.??', [column])
    }

    for (let i = 0; i < group.length; i += CHUNK_SIZE) {
      const chunk = group
        .slice(i, i + CHUNK_SIZE)
        .map((row) => ({ ...row, created_at: now, updated_at: now }))
      await db.knexQuery().table(table).insert(chunk).onConflict(conflict).merge(merge)
    }
  }
}

/** Texto principal de qualquer tipo de mensagem. */
function extractText(body: any): string | undefined {
  if (!body) return undefined
  if (typeof body === 'string') return body
  return (
    str(body.text) ??
    str(body.caption) ??
    str(body.selectedDisplayText) ??
    str(body.title) ??
    str(body.name) ??
    str(body.displayName) ??
    str(body.fileName) ??
    str(body.contentText) ??
    // interactiveMessage / interactiveResponseMessage: { body: { text } }
    str(body.body?.text) ??
    // listMessage
    str(body.description) ??
    str(body.hydratedTemplate?.hydratedContentText) ??
    str(body.hydratedContentText)
  )
}

/** Opções de uma enquete (pollCreationMessage, V2, V3...). */
function pollOptions(body: any): string[] | undefined {
  const options = body?.options
  if (!Array.isArray(options)) return undefined
  return options.map((o: { optionName?: string }) => o.optionName ?? '')
}

/** Contato no formato publicado no Pub/Sub. */
function publicContact(contact: Partial<Contact>) {
  return {
    jid: normalize(contact.id),
    lid: contact.lid ? normalize(contact.lid) : null,
    phoneNumber: contact.phoneNumber ?? null,
    name: contact.name ?? null,
    notify: contact.notify ?? null,
    verifiedName: contact.verifiedName ?? null,
    imgUrl: contact.imgUrl ?? null,
  }
}

/** Chat no formato publicado no Pub/Sub (só os campos que vieram no evento). */
function publicChat(chat: Partial<Chat>, jid = normalize(chat.id)) {
  const pick = <K extends keyof Chat>(field: K) =>
    has(chat, field) ? (chat[field] ?? null) : undefined
  const num = <K extends keyof Chat>(field: K) => {
    const value = pick(field)
    return value === null || value === undefined ? value : toNumber(value as number)
  }
  return {
    jid,
    type: jid ? chatType(jid) : null,
    name: pick('name'),
    unreadCount: pick('unreadCount'),
    archived: pick('archived'),
    pinned: num('pinned'),
    muteEndTime: num('muteEndTime'),
    readOnly: pick('readOnly'),
    conversationTimestamp: num('conversationTimestamp'),
  }
}

export type MessageChange = {
  chatJid: string
  messageId: string
  fromMe: boolean
  status?: number
  deleted?: true
  editedText?: string | null
  pollVotes?: { voterJid: string; options: string[]; votedAt: string }[]
}

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')

/**
 * Busca uma mensagem salva no formato do Baileys. Usado como `getMessage`
 * do socket: reenvio de mensagens e descriptografia de votos de enquete.
 */
export async function loadStoredMessage(
  sessionKey: string,
  key: WAMessageKey
): Promise<proto.IMessage | undefined> {
  if (!key.remoteJid || !key.id) return undefined
  // O chat pode estar gravado pelo número enquanto a chave vem pelo LID (ou o contrário).
  const jids = [normalize(key.remoteJid), normalize(key.remoteJidAlt)].filter(Boolean)
  const lids = jids.filter(isLid)
  if (lids.length) {
    const mapped = await db
      .from('whatsapp_lid_mappings')
      .where('session_key', sessionKey)
      .whereIn('lid', lids)
      .select('pn')
    jids.push(...mapped.map((m) => m.pn as string))
  }
  const row = await db
    .from('whatsapp_messages')
    .where('session_key', sessionKey)
    .whereIn('chat_jid', jids)
    .where('message_id', key.id)
    .select('session_key', 'chat_jid', 'message_id', 'from_me', 'encrypted_raw')
    .first()
  const raw = row ? openOrNull('raw', refOfRow(row), row.encrypted_raw) : null
  if (!raw) return undefined
  const message: WAMessage = JSON.parse(raw, BufferJSON.reviver)
  return message.message ?? undefined
}

/* -------------------------------------------------------------------------- */
/* Store                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * Persiste no PostgreSQL tudo o que uma conexão do WhatsApp sincroniza.
 *
 * Existe um store por sessão (não por socket): a cada reconexão o socket
 * novo é ligado com `attach`. As gravações rodam em fila, uma de cada vez,
 * para que um update nunca chegue antes do insert.
 */
export class WhatsappStore {
  private queue: Promise<void> = Promise.resolve()
  private knownGroups = new Set<string>()
  private knownNewsletters = new Set<string>()
  private socket?: WASocket
  private meJid: string | null = null
  /** LID → número, para gravar as conversas individuais sempre pelo número. */
  private lidToPn = new Map<string, string>()
  private lidMapReady?: Promise<void>

  private settings?: WhatsappSessionSettings

  constructor(readonly sessionKey: string) {}

  /** Atualiza as flags em memória (chamado quando a conexão é editada). */
  setSettings(settings: WhatsappSessionSettings) {
    this.settings = settings
  }

  /** Flags da conexão, lidas do banco na primeira vez. */
  private async getSettings(): Promise<WhatsappSessionSettings> {
    if (!this.settings) {
      const session = await WhatsappSession.findBy('key', this.sessionKey)
      this.settings = session?.settings ?? {
        keepDeletedMessages: true,
        keepDataOnLogout: true,
        skipMediaTypes: [],
        importHistory: true,
        recordCalls: false,
        analyzeCallRecordings: false,
      }
    }
    return this.settings
  }

  private get me() {
    return this.socket?.user?.id ? normalize(this.socket.user.id) : this.meJid
  }

  /**
   * JID com que a conversa é gravada: o número, quando o vínculo com o LID é
   * conhecido. Sem isso, a mesma pessoa vira dois chats (um pelo LID, outro
   * pelo número), cada um com parte das mensagens e dos estados (fixado...).
   */
  private chatJid(jid: string | null | undefined) {
    const normalized = normalize(jid)
    return isLid(normalized) ? (this.lidToPn.get(normalized) ?? normalized) : normalized
  }

  /**
   * Carrega os vínculos LID ↔ número na primeira gravação e junta os chats
   * que ficaram duplicados antes (veja `chat_merge.ts`).
   */
  private loadLidMap() {
    this.lidMapReady ??= (async () => {
      const rows = await db
        .from('whatsapp_lid_mappings')
        .where('session_key', this.sessionKey)
        .select('lid', 'pn')
      for (const row of rows) if (isPn(row.pn)) this.lidToPn.set(row.lid, row.pn)
      await this.mergeDuplicates()
    })().catch((error) => {
      this.lidMapReady = undefined
      throw error
    })
    return this.lidMapReady
  }

  /** Junta no chat do número o que estiver gravado pelo LID (só vínculos `lids`, se informados). */
  private async mergeDuplicates(lids?: string[]) {
    const merged = await mergeLidChats(
      this.sessionKey,
      await pendingLidPairs(this.sessionKey, lids)
    )
    if (!merged.length) return
    realtime.chatsChanged(this.sessionKey)
    for (const { lid, pn } of merged) {
      realtime.messagesChanged(this.sessionKey, lid)
      realtime.messagesChanged(this.sessionKey, pn)
    }
  }

  /** Enfileira uma gravação; erros são logados e não travam a fila. */
  private enqueue(label: string, work: () => Promise<void>) {
    this.queue = this.queue
      .then(() => this.loadLidMap())
      .then(work)
      .catch((error) => {
        logger.error({ err: error, key: this.sessionKey }, `whatsapp store: falha em ${label}`)
      })
    return this.queue
  }

  attach(socket: WASocket) {
    this.socket = socket
    const ev = socket.ev
    /**
     * Liga um evento do Baileys a uma gravação. `after` roda depois que a
     * gravação terminou (usado para publicar no Redis Pub/Sub): quem recebe
     * o evento já encontra o dado no banco/API.
     */
    const on = <E extends keyof BaileysEventMap, R = void>(
      event: E,
      handler: (data: BaileysEventMap[E]) => Promise<R>,
      after?: (data: BaileysEventMap[E], result: R) => void
    ) =>
      ev.on(event, (data) => {
        // Eventos de um socket antigo (já substituído) são ignorados.
        if (this.socket !== socket) return
        void this.enqueue(event, async () => {
          const result = await handler(data)
          after?.(data, result)
        })
      })
    const send = publish.bind(null, this.sessionKey)

    on('connection.update', async ({ connection }) => {
      if (connection === 'open') await this.onOpen()
    })

    // Histórico vai para a fila do Redis (pode ter milhares de mensagens).
    on(
      'messaging-history.set',
      async ({ chats, contacts, messages: all, lidPnMappings, syncType, progress, isLatest }) => {
        // "Apenas novas mensagens": descarta as mensagens antigas do histórico,
        // mas guarda chats e contatos. O histórico pedido sob demanda
        // (fetchMessageHistory) é sempre gravado.
        const { importHistory } = await this.getSettings()
        const messages =
          importHistory || syncType === proto.HistorySync.HistorySyncType.ON_DEMAND ? all : []
        send('history.sync', {
          chats: chats.length,
          contacts: contacts.length,
          messages: messages.length,
          syncType: syncType ?? null,
          progress: progress ?? null,
          isLatest: isLatest ?? null,
        })
        const payload = JSON.stringify(
          { chats, contacts, messages, lidPnMappings },
          BufferJSON.replacer
        )
        try {
          await enqueueHistory({ sessionKey: this.sessionKey, payload })
        } catch (error) {
          logger.warn(
            { err: error },
            'whatsapp store: Redis indisponível, gravando histórico direto'
          )
          await this.applyHistory({ chats, contacts, messages, lidPnMappings })
        }
      }
    )

    on('lid-mapping.update', (mapping) => this.saveLidMappings([mapping]))

    on(
      'contacts.upsert',
      (contacts) => this.saveContacts(contacts),
      (contacts) => send('contacts.upsert', contacts.map(publicContact))
    )
    on(
      'contacts.update',
      (contacts) => this.saveContacts(contacts),
      (contacts) => send('contacts.update', contacts.map(publicContact))
    )

    on(
      'chats.upsert',
      (chats) => this.saveChats(chats),
      (chats) =>
        send(
          'chats.upsert',
          chats.map((c) => publicChat(c, this.chatJid(c.id)))
        )
    )
    on(
      'chats.update',
      (chats) => this.saveChats(chats),
      (chats) =>
        send(
          'chats.update',
          chats.map((c) => publicChat(c, this.chatJid(c.id)))
        )
    )
    on(
      'chats.delete',
      (jids) => this.deleteChats(jids),
      (jids) => send('chats.delete', [...new Set(jids.map((jid) => this.chatJid(jid)))])
    )

    on(
      'messages.upsert',
      async ({ messages, type }) => {
        const rows = await this.saveMessages(messages)
        // Só mensagens novas (não as reenviadas na sincronização).
        if (type === 'notify') await this.queueAiReplies(rows)
        return rows
      },
      ({ messages, type }, rows) =>
        send('messages.upsert', this.publicMessages(rows, messages, type))
    )
    on(
      'messages.update',
      (updates) => this.updateMessages(updates),
      (_, changes) => send('messages.update', changes)
    )
    on(
      'messages.delete',
      (data) => this.deleteMessages(data),
      (data) =>
        send(
          'messages.delete',
          'all' in data
            ? { all: true, chatJid: this.chatJid(data.jid) }
            : {
                all: false,
                keys: data.keys.map((k) => ({
                  chatJid: this.chatJid(k.remoteJid),
                  messageId: k.id,
                  fromMe: !!k.fromMe,
                })),
              }
        )
    )
    on(
      'messages.reaction',
      (reactions) => this.saveReactions(reactions),
      (_, reactions) => send('messages.reaction', reactions)
    )
    on(
      'message-receipt.update',
      (receipts) => this.saveReceipts(receipts),
      (_, receipts) => send('messages.receipt', receipts)
    )

    on(
      'groups.upsert',
      (groups) => this.saveGroups(groups, { replaceParticipants: true }),
      (groups) => send('groups.upsert', groups)
    )
    on(
      'groups.update',
      (groups) => this.saveGroups(groups),
      (groups) => send('groups.update', groups)
    )
    on(
      'group-participants.update',
      (data) => this.updateParticipants(data),
      (data) =>
        send('groups.participants', {
          groupJid: data.id,
          action: data.action,
          author: data.author ?? null,
          participants: data.participants.map((p) => ({
            jid: normalize(p.id),
            phoneNumber: p.phoneNumber ?? null,
            admin: p.admin ?? null,
          })),
        })
    )
    on(
      'group.join-request',
      (data) => this.saveJoinRequest(data),
      (data) =>
        send('groups.join_request', {
          groupJid: data.id,
          participantJid: normalize(data.participant),
          participantPn: data.participantPn ?? null,
          action: data.action,
          method: data.method ?? null,
          author: data.author ?? null,
        })
    )

    // Presença ("digitando…", online) não é gravada: só vai para o Pub/Sub.
    ev.on('presence.update', ({ id, presences }) => {
      if (this.socket !== socket) return
      send('presence.update', {
        chatJid: this.chatJid(id),
        presences: Object.entries(presences).map(([jid, p]) => ({
          jid: normalize(jid),
          presence: p.lastKnownPresence,
          lastSeen: p.lastSeen ?? null,
        })),
      })
    })

    on('newsletter-settings.update', async ({ id }) => {
      this.knownNewsletters.delete(id)
      this.ensureNewsletter(id)
    })
    on('newsletter-participants.update', (data) => this.updateNewsletterRole(data))
    on(
      'newsletter.view',
      (data) => this.updateNewsletterViews(data),
      (data) => send('newsletter.view', data)
    )
    on(
      'newsletter.reaction',
      (data) => this.updateNewsletterReaction(data),
      (data) => send('newsletter.reaction', data)
    )

    on(
      'labels.edit',
      (label) => this.saveLabel(label),
      (label) => send('labels.edit', label)
    )
    on(
      'labels.association',
      (data) => this.saveLabelAssociation(data),
      ({ association, type }) => send('labels.association', { action: type, ...association })
    )

    on(
      'call',
      (calls) => this.saveCalls(calls),
      (calls) =>
        send(
          'call',
          calls.map((c) => ({
            id: c.id,
            chatJid: this.chatJid(c.chatId),
            from: normalize(c.from),
            groupJid: c.groupJid ?? null,
            isVideo: !!c.isVideo,
            isGroup: !!c.isGroup,
            status: c.status,
            offline: !!c.offline,
            date: c.date instanceof Date ? c.date.toISOString() : null,
          }))
        )
    )

    on(
      'blocklist.set',
      ({ blocklist }) => this.setBlocklist(blocklist),
      ({ blocklist }) => send('blocklist.update', { type: 'set', jids: blocklist.map(normalize) })
    )
    on(
      'blocklist.update',
      ({ blocklist, type }) => this.updateBlocklist(blocklist, type),
      ({ blocklist, type }) => send('blocklist.update', { type, jids: blocklist.map(normalize) })
    )
  }

  /* ------------------------------ Conexão aberta ------------------------------ */

  private async onOpen() {
    this.meJid = this.me
    const [groups, newsletters] = await Promise.all([
      db.from('whatsapp_groups').where('session_key', this.sessionKey).select('jid'),
      db.from('whatsapp_newsletters').where('session_key', this.sessionKey).select('jid'),
    ])
    groups.forEach((g) => this.knownGroups.add(g.jid))
    newsletters.forEach((n) => this.knownNewsletters.add(n.jid))

    // Grupos/comunidades e bloqueados: buscamos a lista completa a cada conexão.
    const socket = this.socket!
    const [all, blocklist] = await Promise.all([
      socket.groupFetchAllParticipating(),
      socket.fetchBlocklist().catch(() => undefined),
    ])
    await this.saveGroups(Object.values(all), { replaceParticipants: true })
    if (blocklist) await this.setBlocklist(blocklist.filter((j): j is string => !!j))
    await this.resolveUnmappedLids(socket)
  }

  /**
   * Chats gravados só pelo LID: pergunta ao Baileys se ele já conhece o
   * número (os vínculos dele vêm também de consultas ao servidor). O que for
   * descoberto é gravado e o chat vai para o número.
   */
  private async resolveUnmappedLids(socket: WASocket) {
    const lidMapping = socket.signalRepository?.lidMapping
    if (!lidMapping) return
    const chats = await db
      .from('whatsapp_chats')
      .where('session_key', this.sessionKey)
      .whereLike('jid', '%@lid')
      .select('jid')
    const pairs: { lid: string; pn: string }[] = []
    for (const { jid } of chats) {
      if (this.lidToPn.has(jid)) continue
      const pn = await lidMapping.getPNForLID(jid).catch(() => null)
      const pair = lidPair(jid, pn)
      if (pair) pairs.push(pair)
    }
    await this.saveLidMappings(pairs)
  }

  /** Grava um lote de histórico (chamado pelo worker da fila). */
  async applyHistory(batch: HistoryBatch) {
    await this.enqueue('history', async () => {
      const { chats = [], contacts = [], messages = [], lidPnMappings = [] } = batch
      // Contatos antes do LID: o vínculo completa contatos já gravados.
      await this.saveContacts(contacts)
      await this.saveLidMappings(lidPnMappings)
      await this.saveChats(chats)
      await this.saveMessages(messages, { fromHistory: true })
      logger.info(
        {
          key: this.sessionKey,
          chats: chats.length,
          contacts: contacts.length,
          messages: messages.length,
        },
        'whatsapp store: histórico sincronizado'
      )
    })
  }

  /* -------------------------------- LID <-> PN -------------------------------- */

  private async saveLidMappings(mappings: LIDMapping[]) {
    const valid = mappings
      .map((m) => lidPair(m?.lid, m?.pn))
      .filter((m): m is NonNullable<typeof m> => !!m)
    // Só o que é novo (o mesmo vínculo chega em quase toda mensagem).
    const fresh = valid.filter(({ lid, pn }) => this.lidToPn.get(lid) !== pn)
    if (!fresh.length) return
    await this.persistLidMappings(fresh)
  }

  private async persistLidMappings(valid: { lid: string; pn: string }[]) {
    await upsertMany(
      'whatsapp_lid_mappings',
      valid.map((m) => ({
        session_key: this.sessionKey,
        lid: normalize(m.lid),
        pn: normalize(m.pn),
      })),
      ['session_key', 'lid']
    )

    // Completa os contatos: quem está salvo pelo número ganha o LID e vice-versa.
    for (const { lid, pn } of valid) {
      const base = () => db.from('whatsapp_contacts').where('session_key', this.sessionKey)
      await base()
        .where('jid', normalize(pn))
        .update({ lid: normalize(lid), updated_at: new Date() })
      await base()
        .where('jid', normalize(lid))
        .update({ phone_number: normalize(pn), updated_at: new Date() })
    }
    for (const { lid, pn } of valid) this.lidToPn.set(lid, pn)
    await this.mergeDuplicates(valid.map((m) => m.lid))
    realtime.chatsChanged(this.sessionKey)
  }

  /* --------------------------------- Contatos --------------------------------- */

  private async saveContacts(contacts: Partial<Contact>[]) {
    const rows = contacts
      .filter((c) => c.id)
      .map((c) => ({
        session_key: this.sessionKey,
        jid: c.id,
        lid: str(c.lid),
        phone_number: str(c.phoneNumber),
        name: str(c.name),
        notify: str(c.notify),
        verified_name: str(c.verifiedName),
        username: str(c.username),
        // 'changed' = a foto mudou mas a URL nova ainda não é conhecida
        img_url: has(c, 'imgUrl')
          ? c.imgUrl === 'changed'
            ? null
            : (c.imgUrl ?? null)
          : undefined,
        status: str(c.status),
      }))

    await upsertMany('whatsapp_contacts', rows, ['session_key', 'jid'])
    if (rows.length) realtime.chatsChanged(this.sessionKey)

    // Contato salvo pelo LID com o número (ou o contrário) também é vínculo.
    await this.saveLidMappings(
      contacts.flatMap((c) => {
        const pair = lidPair(c.id, c.lid) ?? lidPair(c.id, c.phoneNumber)
        return pair ? [pair] : []
      })
    )
  }

  /* ----------------------------------- Chats ---------------------------------- */

  private async saveChats(chats: Partial<Chat>[]) {
    const rows = chats
      .filter((c) => c.id)
      .map((c) => {
        const jid = this.chatJid(c.id)
        const muteEnd = has(c, 'muteEndTime') ? toNumber(c.muteEndTime as number) : undefined
        const lastMessage = c.conversationTimestamp ?? c.lastMessageRecvTimestamp

        if (isJidGroup(jid)) this.ensureGroup(jid)
        if (isJidNewsletter(jid)) this.ensureNewsletter(jid)

        return {
          session_key: this.sessionKey,
          jid,
          type: chatType(jid),
          name: str(c.name) ?? str(c.displayName),
          unread_count: has(c, 'unreadCount') ? (c.unreadCount ?? 0) : undefined,
          archived: has(c, 'archived') ? !!c.archived : undefined,
          pinned_at: has(c, 'pinned') ? toDate(c.pinned) : undefined,
          // -1 = silenciado para sempre
          muted_until:
            muteEnd === undefined ? undefined : muteEnd < 0 ? 'infinity' : toDate(muteEnd),
          read_only: has(c, 'readOnly') ? !!c.readOnly : undefined,
          ephemeral_expiration: has(c, 'ephemeralExpiration')
            ? (c.ephemeralExpiration ?? null)
            : undefined,
          last_message_at: lastMessage ? toDate(lastMessage) : undefined,
        }
      })

    await upsertMany('whatsapp_chats', rows, ['session_key', 'jid'], {
      type: chatTypeMerge(),
      last_message_at: db.knexRawQuery(
        'GREATEST(whatsapp_chats.last_message_at, excluded.last_message_at)'
      ),
    })
    if (rows.length) realtime.chatsChanged(this.sessionKey)
  }

  private async deleteChats(deleted: string[]) {
    const jids = [...new Set(deleted.map((jid) => this.chatJid(jid)))]
    await db.transaction(async (trx) => {
      await trx
        .from('whatsapp_messages')
        .where('session_key', this.sessionKey)
        .whereIn('chat_jid', jids)
        .delete()
      await trx
        .from('whatsapp_chats')
        .where('session_key', this.sessionKey)
        .whereIn('jid', jids)
        .delete()
    })
    realtime.chatsChanged(this.sessionKey)
  }

  /* --------------------------------- Mensagens -------------------------------- */

  private mapMessage(msg: WAMessage, fromHistory: boolean, skipMedia: Set<string>): Row | null {
    const key = msg.key
    if (!key?.remoteJid || !key.id) return null

    const content = normalizeMessageContent(msg.message)
    const contentType = getContentType(content)
    const isSystem = !!msg.messageStubType && !contentType
    if (!isSystem && (!contentType || IGNORED_MESSAGE_TYPES.has(contentType))) return null

    const body = contentType ? (content?.[contentType] as any) : undefined
    const media = getMediaInfo(msg.message)
    const options = pollOptions(body)

    let mediaStatus: string | undefined
    if (media) {
      mediaStatus =
        skipMedia.has(media.media_type) || (fromHistory && !whatsappConfig.downloadHistoryMedia)
          ? 'skipped'
          : media.media_size && media.media_size > whatsappConfig.mediaMaxBytes
            ? 'skipped'
            : 'pending'
    }

    return {
      session_key: this.sessionKey,
      chat_jid: this.chatJid(key.remoteJid),
      message_id: key.id,
      from_me: !!key.fromMe,
      sender_jid: key.fromMe
        ? this.me
        : key.participant
          ? normalize(key.participant)
          : this.chatJid(key.remoteJid),
      push_name: str(msg.pushName),
      type: isSystem ? 'system' : contentType,
      text: extractText(body) ?? null,
      status: toMessageStatus(msg.status),
      quoted_message_id: body?.contextInfo?.stanzaId ?? null,
      sent_at: toDate(msg.messageTimestamp),
      server_id: str((key as WAMessageKey).server_id),
      ...media,
      media_status: mediaStatus,
      poll_options: options ? JSON.stringify(options) : undefined,
      raw: toJsonb(msg),
    }
  }

  private async saveMessages(messages: WAMessage[], { fromHistory = false } = {}): Promise<Row[]> {
    // Tipos de mídia desligados na conexão ("Não baixar mídias") ficam como "skipped".
    const { skipMediaTypes } = await this.getSettings()
    const skipMedia = new Set<string>(skipMediaTypes)
    // A chave traz o outro JID da conversa (LID ou número): aprende o vínculo antes de gravar.
    await this.saveLidMappings(
      messages.flatMap((m) => {
        const pair = lidPair(m.key?.remoteJid, m.key?.remoteJidAlt)
        return pair ? [pair] : []
      })
    )
    const rows = messages
      .map((m) => this.mapMessage(m, fromHistory, skipMedia))
      .filter((r): r is Row => !!r)
    if (!rows.length) return rows

    // `rows` mantém o texto aberto para o Pub/Sub e a IA; no banco vai criptografado.
    await upsertMany(
      'whatsapp_messages',
      rows.map(sealMessageRow),
      ['session_key', 'chat_jid', 'message_id', 'from_me'],
      {
        // Status só avança (ex.: "lida" não volta para "entregue").
        status: db.knexRawQuery('GREATEST(whatsapp_messages.status, excluded.status)'),
        media_status: keepDownloaded('media_status'),
        media_size: keepDownloaded('media_size'),
      }
    )

    // Garante o chat de cada mensagem e atualiza a data da última mensagem.
    const lastByChat = new Map<string, number>()
    for (const row of rows) {
      const jid = row.chat_jid as string
      const sentAt = (row.sent_at as Date | null)?.getTime() ?? 0
      lastByChat.set(jid, Math.max(lastByChat.get(jid) ?? 0, sentAt))
    }
    await this.saveChats(
      [...lastByChat].map(([id, last]) => ({ id, conversationTimestamp: last || undefined }))
    )
    for (const jid of lastByChat.keys()) realtime.messagesChanged(this.sessionKey, jid)

    await this.queueMediaDownloads(rows)
    return rows
  }

  /** Mensagens no formato publicado no Pub/Sub (`messages.upsert`). */
  private publicMessages(rows: Row[], messages: WAMessage[], upsertType: string) {
    const byId = new Map(messages.map((m) => [m.key?.id, m]))
    return rows.map((row) => {
      const original = byId.get(row.message_id as string)
      return {
        messageId: row.message_id as string,
        chatJid: row.chat_jid as string,
        chatType: chatType(row.chat_jid as string),
        fromMe: row.from_me as boolean,
        senderJid: (row.sender_jid as string | null) ?? null,
        pushName: (row.push_name as string | null) ?? null,
        type: row.type as string,
        text: (row.text as string | null) ?? null,
        status: (row.status as number | null) ?? null,
        quotedId: (row.quoted_message_id as string | null) ?? null,
        sentAt: (row.sent_at as Date | null)?.toISOString() ?? null,
        media: row.media_type
          ? {
              type: row.media_type,
              mimetype: row.media_mime ?? null,
              fileName: row.media_file_name ?? null,
              size: row.media_size ?? null,
              status: row.media_status ?? null,
            }
          : null,
        pollOptions: row.poll_options ? JSON.parse(row.poll_options as string) : null,
        reply: REPLY_TYPES.has(row.type as string) ? interactiveReply(original) : null,
        upsertType,
        raw: original ?? null,
      }
    })
  }

  /**
   * Agenda a resposta da IA para as mensagens recebidas em chats com
   * "Utilização de IA" ligada. A fila espera alguns segundos: se chegarem
   * outras mensagens no meio, só a última é respondida.
   */
  private async queueAiReplies(rows: Row[]) {
    const incoming = rows.filter(
      (r) =>
        !r.from_me &&
        r.type !== 'system' &&
        typeof r.text === 'string' &&
        r.text.trim() !== '' &&
        ['individual', 'group'].includes(chatType(r.chat_jid as string))
    )
    if (!incoming.length) return

    const chats = await db
      .from('whatsapp_chats')
      .where('session_key', this.sessionKey)
      .whereIn('jid', [...new Set(incoming.map((r) => r.chat_jid as string))])
      .where('ai_enabled', true)
      .select('jid')
    const enabled = new Set<string>(chats.map((c) => c.jid))
    const latestByChat = new Map<string, Row>()
    for (const row of incoming) {
      if (enabled.has(row.chat_jid as string)) latestByChat.set(row.chat_jid as string, row)
    }

    await enqueueAi(
      [...latestByChat.values()].map((r) => ({
        sessionKey: this.sessionKey,
        chatJid: r.chat_jid as string,
        messageId: r.message_id as string,
      }))
    ).catch((error) =>
      logger.warn({ err: error }, 'whatsapp store: Redis indisponível, resposta da IA ignorada')
    )
  }

  /** Coloca na fila o download das mídias "pending" recém-gravadas. */
  private async queueMediaDownloads(rows: Row[]) {
    const ids = rows.filter((r) => r.media_status === 'pending').map((r) => r.message_id as string)
    for (let i = 0; i < ids.length; i += CHUNK_SIZE) {
      const pending = await db
        .from('whatsapp_messages')
        .where('session_key', this.sessionKey)
        .whereIn('message_id', ids.slice(i, i + CHUNK_SIZE))
        .where('media_status', 'pending')
        .select('id')

      await enqueueMedia(
        pending.map((p) => ({ sessionKey: this.sessionKey, messageRowId: p.id }))
      ).catch((error) =>
        logger.warn({ err: error }, 'whatsapp store: Redis indisponível, mídia fica pendente')
      )
    }
  }

  private messageQuery(key: WAMessageKey) {
    return db
      .from('whatsapp_messages')
      .where('session_key', this.sessionKey)
      .where('chat_jid', this.chatJid(key.remoteJid))
      .where('message_id', key.id!)
  }

  private async updateMessages(updates: BaileysEventMap['messages.update']) {
    const changes: MessageChange[] = []
    for (const { key, update } of updates) {
      if (!key.remoteJid || !key.id) continue
      const query = () => this.messageQuery(key).where('from_me', !!key.fromMe)
      const chatJid = this.chatJid(key.remoteJid)
      const change: MessageChange = { chatJid, messageId: key.id, fromMe: !!key.fromMe }

      // Apagada para todos
      if (update.message === null && update.messageStubType === WAMessageStubType.REVOKE) {
        await this.markDeleted(query())
        change.deleted = true
      }

      // Editada
      const edited = update.message?.editedMessage?.message
      if (edited) {
        const content = normalizeMessageContent(edited)
        const type = getContentType(content)
        const text = stripNul(extractText(type ? content?.[type] : undefined) ?? '') || null
        await query().update({
          ...sealedContent(
            { sessionKey: this.sessionKey, chatJid, messageId: key.id, fromMe: !!key.fromMe },
            text
          ),
          edited_at: toDate(update.messageTimestamp) ?? new Date(),
          updated_at: new Date(),
        })
        change.editedText = text
      }

      const status = toMessageStatus(update.status)
      if (status !== null) {
        await query().update({
          status: db.knexRawQuery('GREATEST(status, ?)', [status]),
          updated_at: new Date(),
        })
        change.status = status
      }

      // Votos de enquete (já descriptografados pelo Baileys)
      if (update.pollUpdates?.length) {
        change.pollVotes = await this.savePollVotes(key, update.pollUpdates)
      }

      realtime.messagesChanged(this.sessionKey, chatJid)
      if (Object.keys(change).length > 3) changes.push(change)
    }
    return changes
  }

  private async deleteMessages(data: BaileysEventMap['messages.delete']) {
    const base = () => db.from('whatsapp_messages').where('session_key', this.sessionKey)

    // Conversa limpa
    if ('all' in data) {
      await base().where('chat_jid', this.chatJid(data.jid)).delete()
      realtime.messagesChanged(this.sessionKey, this.chatJid(data.jid))
      return
    }

    for (const key of data.keys) {
      if (!key.remoteJid || !key.id) continue
      await this.markDeleted(
        base()
          .where('chat_jid', this.chatJid(key.remoteJid))
          .where('message_id', key.id)
          .where('from_me', !!key.fromMe)
      )
      realtime.messagesChanged(this.sessionKey, this.chatJid(key.remoteJid))
    }
  }

  /**
   * Marca a mensagem como apagada para todos. Com "Manter mensagem deletada"
   * desligada, o conteúdo (texto, mídia, enquete, raw) também é descartado:
   * fica só o aviso "Mensagem apagada", como no celular.
   */
  private async markDeleted(query: ReturnType<WhatsappStore['messageQuery']>) {
    const now = new Date()
    const { keepDeletedMessages } = await this.getSettings()
    if (keepDeletedMessages) {
      await query.update({ deleted_at: now, updated_at: now })
      return
    }

    const withMedia = await query.clone().whereNotNull('media_path').select('media_path')
    const files: string[] = withMedia.map((r) => r.media_path)
    await query.update({
      deleted_at: now,
      updated_at: now,
      encrypted_text: null,
      encrypted_transcript: null,
      encrypted_raw: null,
      text_blind_index: null,
      poll_options: null,
      media_type: null,
      media_mime: null,
      media_file_name: null,
      media_size: null,
      media_path: null,
      media_status: null,
      media_error: null,
    })
    for (const file of files) {
      await rm(mediaAbsolutePath(file), { force: true }).catch((error) =>
        logger.warn({ err: error, file }, 'whatsapp store: falha ao apagar mídia deletada')
      )
    }
  }

  /* ------------------------------ Enquetes (votos) ----------------------------- */

  private async savePollVotes(
    key: WAMessageKey,
    pollUpdates: NonNullable<WAMessage['pollUpdates']>
  ) {
    const poll = await this.messageQuery(key).select('poll_options').first()
    const options: string[] = poll?.poll_options ?? []
    const byHash = new Map(options.map((name) => [sha256(name), name]))

    const rows = pollUpdates.map((pu) => {
      const voterKey = pu.pollUpdateMessageKey
      const voter = voterKey?.fromMe
        ? this.me
        : normalize(voterKey?.participant || voterKey?.remoteJid)
      const selected = (pu.vote?.selectedOptions ?? []).map((hash) => {
        const hex = Buffer.from(hash).toString('hex')
        return byHash.get(hex) ?? hex
      })
      return {
        session_key: this.sessionKey,
        chat_jid: this.chatJid(key.remoteJid),
        message_id: key.id,
        voter_jid: voter,
        options: JSON.stringify(selected),
        voted_at: toDate(pu.senderTimestampMs) ?? new Date(),
      }
    })

    // No mesmo lote, fica só o voto mais recente de cada pessoa.
    const newest = new Map<string, (typeof rows)[number]>()
    for (const row of rows) {
      if (!row.voter_jid) continue
      const current = newest.get(row.voter_jid)
      if (!current || row.voted_at.getTime() >= current.voted_at.getTime()) {
        newest.set(row.voter_jid, row)
      }
    }

    await upsertMany(
      'whatsapp_poll_votes',
      [...newest.values()],
      ['session_key', 'chat_jid', 'message_id', 'voter_jid'],
      {
        // Um voto antigo que chega atrasado não sobrescreve o mais novo.
        options: db.knexRawQuery(
          `CASE WHEN whatsapp_poll_votes.voted_at > excluded.voted_at
            THEN whatsapp_poll_votes.options ELSE excluded.options END`
        ),
        voted_at: db.knexRawQuery('GREATEST(whatsapp_poll_votes.voted_at, excluded.voted_at)'),
      }
    )
    return [...newest.values()].map((row) => ({
      voterJid: row.voter_jid!,
      options: JSON.parse(row.options) as string[],
      votedAt: row.voted_at.toISOString(),
    }))
  }

  /* ------------------------- Recibos (quem recebeu/leu) ------------------------ */

  private async saveReceipts(receipts: BaileysEventMap['message-receipt.update']) {
    const rows = receipts
      .filter((r) => r.key.remoteJid && r.key.id && r.receipt.userJid)
      .map(({ key, receipt }) => ({
        session_key: this.sessionKey,
        chat_jid: this.chatJid(key.remoteJid),
        message_id: key.id,
        user_jid: normalize(receipt.userJid),
        delivered_at: toDate(receipt.receiptTimestamp) ?? undefined,
        read_at: toDate(receipt.readTimestamp) ?? undefined,
        played_at: toDate(receipt.playedTimestamp) ?? undefined,
      }))

    // Guarda a primeira vez que cada coisa aconteceu.
    const keepFirst = (column: string) =>
      db.knexRawQuery('COALESCE(whatsapp_message_receipts.??, excluded.??)', [column, column])

    await upsertMany(
      'whatsapp_message_receipts',
      rows,
      ['session_key', 'chat_jid', 'message_id', 'user_jid'],
      {
        delivered_at: keepFirst('delivered_at'),
        read_at: keepFirst('read_at'),
        played_at: keepFirst('played_at'),
      }
    )
    for (const jid of new Set(rows.map((r) => r.chat_jid))) {
      realtime.messagesChanged(this.sessionKey, jid)
    }
    return rows.map((r) => ({
      chatJid: r.chat_jid,
      messageId: r.message_id!,
      userJid: r.user_jid,
      deliveredAt: r.delivered_at?.toISOString() ?? null,
      readAt: r.read_at?.toISOString() ?? null,
      playedAt: r.played_at?.toISOString() ?? null,
    }))
  }

  /* --------------------------------- Reações ---------------------------------- */

  private async saveReactions(reactions: BaileysEventMap['messages.reaction']) {
    const published: {
      chatJid: string
      messageId: string
      senderJid: string
      emoji: string | null
      removed: boolean
    }[] = []
    for (const { key, reaction } of reactions) {
      if (!key.remoteJid || !key.id) continue
      const reactor = reaction.key as WAMessageKey | undefined
      const sender = reactor?.fromMe
        ? this.me
        : normalize(reactor?.participant || reactor?.remoteJid)
      if (!sender) continue

      const chatJid = this.chatJid(key.remoteJid)

      if (!reaction.text) {
        // Reação removida
        await db
          .from('whatsapp_message_reactions')
          .where({
            session_key: this.sessionKey,
            chat_jid: chatJid,
            message_id: key.id,
            sender_jid: sender,
          })
          .delete()
      } else {
        await upsertMany(
          'whatsapp_message_reactions',
          [
            {
              session_key: this.sessionKey,
              chat_jid: chatJid,
              message_id: key.id,
              sender_jid: sender,
              emoji: reaction.text,
              reacted_at: toDate(reaction.senderTimestampMs) ?? new Date(),
            },
          ],
          ['session_key', 'chat_jid', 'message_id', 'sender_jid']
        )
      }
      realtime.messagesChanged(this.sessionKey, chatJid)
      published.push({
        chatJid,
        messageId: key.id,
        senderJid: sender,
        emoji: reaction.text || null,
        removed: !reaction.text,
      })
    }
    return published
  }

  /* ---------------------------- Grupos/comunidades ---------------------------- */

  /** Busca os dados de um grupo que ainda não está salvo (uma vez por grupo). */
  private ensureGroup(jid: string) {
    if (!this.socket || this.knownGroups.has(jid)) return
    this.knownGroups.add(jid)

    this.socket
      .groupMetadata(jid)
      .then((meta) =>
        this.enqueue('groupMetadata', () => this.saveGroups([meta], { replaceParticipants: true }))
      )
      .catch((error) => {
        this.knownGroups.delete(jid)
        logger.debug({ err: error, jid }, 'whatsapp store: sem acesso ao grupo')
      })
  }

  private async saveGroups(groups: Partial<GroupMetadata>[], { replaceParticipants = false } = {}) {
    const valid = groups.filter((g) => g.id)
    if (!valid.length) return
    valid.forEach((g) => this.knownGroups.add(g.id!))

    const rows = valid.map((g) => ({
      session_key: this.sessionKey,
      jid: g.id,
      subject: str(g.subject),
      description: has(g, 'desc') ? (g.desc ?? null) : undefined,
      owner_jid: str(g.owner),
      is_community: has(g, 'isCommunity') ? !!g.isCommunity : undefined,
      is_community_announce: has(g, 'isCommunityAnnounce') ? !!g.isCommunityAnnounce : undefined,
      community_jid: has(g, 'linkedParent') ? (g.linkedParent ?? null) : undefined,
      admins_only_send: has(g, 'announce') ? !!g.announce : undefined,
      admins_only_edit: has(g, 'restrict') ? !!g.restrict : undefined,
      join_approval: has(g, 'joinApprovalMode') ? !!g.joinApprovalMode : undefined,
      member_add_mode: has(g, 'memberAddMode') ? !!g.memberAddMode : undefined,
      size: g.size ?? (g.participants ? g.participants.length : undefined),
      ephemeral_duration: has(g, 'ephemeralDuration') ? (g.ephemeralDuration ?? null) : undefined,
      invite_code: str(g.inviteCode),
      addressing_mode: str(g.addressingMode),
      group_created_at: g.creation ? toDate(g.creation) : undefined,
    }))
    await upsertMany('whatsapp_groups', rows, ['session_key', 'jid'])

    // Chat correspondente (comunidade ou grupo), com o nome do grupo.
    await upsertMany(
      'whatsapp_chats',
      valid.map((g) => ({
        session_key: this.sessionKey,
        jid: g.id,
        type: g.isCommunity ? 'community' : 'group',
        name: str(g.subject),
      })),
      ['session_key', 'jid'],
      { type: chatTypeMerge() }
    )

    for (const group of valid) {
      if (!group.participants) continue
      if (replaceParticipants) {
        const ids = group.participants.map((p) => p.id)
        await db
          .from('whatsapp_group_participants')
          .where('session_key', this.sessionKey)
          .where('group_jid', group.id!)
          .if(ids.length > 0, (q) => q.whereNotIn('participant_jid', ids))
          .delete()
      }
      await this.saveParticipants(group.id!, group.participants)
    }
    realtime.chatsChanged(this.sessionKey)
  }

  private async saveParticipants(groupJid: string, participants: GroupParticipant[]) {
    await upsertMany(
      'whatsapp_group_participants',
      participants.map((p) => ({
        session_key: this.sessionKey,
        group_jid: groupJid,
        participant_jid: p.id,
        phone_number: str(p.phoneNumber),
        lid: str(p.lid),
        role: p.admin ?? (p.isSuperAdmin ? 'superadmin' : p.isAdmin ? 'admin' : 'member'),
      })),
      ['session_key', 'group_jid', 'participant_jid']
    )
  }

  private async updateParticipants(data: BaileysEventMap['group-participants.update']) {
    const { id: groupJid, participants, action } = data
    const ids = participants.map((p) => p.id)
    const base = () =>
      db
        .from('whatsapp_group_participants')
        .where('session_key', this.sessionKey)
        .where('group_jid', groupJid)
        .whereIn('participant_jid', ids)

    switch (action) {
      case 'add':
      case 'modify':
        await this.saveParticipants(groupJid, participants)
        break
      case 'remove':
        await base().delete()
        break
      case 'promote':
        await base().update({ role: 'admin', updated_at: new Date() })
        break
      case 'demote':
        await base().update({ role: 'member', updated_at: new Date() })
        break
    }

    // Quem entrou deixa de ter pedido pendente.
    if (action === 'add') {
      await db
        .from('whatsapp_group_join_requests')
        .where('session_key', this.sessionKey)
        .where('group_jid', groupJid)
        .whereIn('participant_jid', ids)
        .delete()
    }

    const [{ count }] = await db
      .from('whatsapp_group_participants')
      .where('session_key', this.sessionKey)
      .where('group_jid', groupJid)
      .count('* as count')
    await db
      .from('whatsapp_groups')
      .where('session_key', this.sessionKey)
      .where('jid', groupJid)
      .update({ size: Number(count), updated_at: new Date() })
    realtime.chatsChanged(this.sessionKey)
  }

  private async saveJoinRequest(data: BaileysEventMap['group.join-request']) {
    await upsertMany(
      'whatsapp_group_join_requests',
      [
        {
          session_key: this.sessionKey,
          group_jid: data.id,
          participant_jid: normalize(data.participant),
          participant_pn: str(data.participantPn),
          method: str(data.method),
          status: data.action,
          author_jid: str(data.author),
        },
      ],
      ['session_key', 'group_jid', 'participant_jid']
    )
    realtime.chatsChanged(this.sessionKey)
  }

  /* ---------------------------------- Canais ---------------------------------- */

  /** Busca os dados de um canal que ainda não está salvo (uma vez por canal). */
  private ensureNewsletter(jid: string) {
    if (!this.socket || this.knownNewsletters.has(jid)) return
    this.knownNewsletters.add(jid)

    this.socket
      .newsletterMetadata('jid', jid)
      .then((meta) => {
        void this.enqueue('newsletterMetadata', () => this.saveNewsletter(jid, meta))
      })
      .catch((error) => {
        this.knownNewsletters.delete(jid)
        logger.debug({ err: error, jid }, 'whatsapp store: falha ao buscar canal')
      })
  }

  private async saveNewsletter(jid: string, meta: NewsletterMetadata | null) {
    const viewer = (meta as { viewer_metadata?: { role?: string; mute?: string } } | null)
      ?.viewer_metadata
    const name = str(meta?.name) ?? str(meta?.thread_metadata?.name)

    await upsertMany(
      'whatsapp_newsletters',
      [
        {
          session_key: this.sessionKey,
          jid,
          name,
          description: str(meta?.description) ?? str(meta?.thread_metadata?.description),
          invite_code: str(meta?.invite),
          subscribers: meta?.subscribers,
          verification: str(meta?.verification),
          role: str(viewer?.role),
          muted: meta?.mute_state
            ? meta.mute_state === 'ON'
            : viewer?.mute
              ? viewer.mute === 'ON'
              : undefined,
          picture_url: str(meta?.picture?.url),
          newsletter_created_at: toDate(
            meta?.creation_time ?? meta?.thread_metadata?.creation_time
          ),
        },
      ],
      ['session_key', 'jid']
    )

    await upsertMany(
      'whatsapp_chats',
      [{ session_key: this.sessionKey, jid, type: 'newsletter', name }],
      ['session_key', 'jid'],
      { type: chatTypeMerge() }
    )
    realtime.chatsChanged(this.sessionKey)
  }

  private async updateNewsletterRole(data: BaileysEventMap['newsletter-participants.update']) {
    if (!this.me || normalize(data.user) !== this.me) return
    await db
      .from('whatsapp_newsletters')
      .where('session_key', this.sessionKey)
      .where('jid', data.id)
      .update({ role: data.new_role, updated_at: new Date() })
  }

  private newsletterMessage(jid: string, serverId: string) {
    return db
      .from('whatsapp_messages')
      .where('session_key', this.sessionKey)
      .where('chat_jid', jid)
      .where('server_id', serverId)
  }

  private async updateNewsletterViews({
    id,
    server_id: serverId,
    count,
  }: BaileysEventMap['newsletter.view']) {
    await this.newsletterMessage(id, serverId).update({ views: count, updated_at: new Date() })
    realtime.messagesChanged(this.sessionKey, id)
  }

  private async updateNewsletterReaction(data: BaileysEventMap['newsletter.reaction']) {
    const { id, server_id: serverId, reaction } = data
    if (!reaction.code) return

    const value = reaction.removed ? null : (reaction.count ?? 1)
    await this.newsletterMessage(id, serverId).update({
      reaction_counts:
        value === null
          ? db.knexRawQuery(`COALESCE(reaction_counts, '{}'::jsonb) - ?`, [reaction.code])
          : db.knexRawQuery(
              `COALESCE(reaction_counts, '{}'::jsonb) || jsonb_build_object(?::text, ?::int)`,
              [reaction.code, value]
            ),
      updated_at: new Date(),
    })
    realtime.messagesChanged(this.sessionKey, id)
  }

  /* --------------------------------- Etiquetas -------------------------------- */

  private async saveLabel(label: BaileysEventMap['labels.edit']) {
    await upsertMany(
      'whatsapp_labels',
      [
        {
          session_key: this.sessionKey,
          label_id: label.id,
          name: str(label.name),
          color: label.color,
          predefined_id: label.predefinedId ? String(label.predefinedId) : undefined,
          deleted: !!label.deleted,
        },
      ],
      ['session_key', 'label_id']
    )
    realtime.chatsChanged(this.sessionKey)
  }

  private async saveLabelAssociation({ association, type }: BaileysEventMap['labels.association']) {
    const row = {
      session_key: this.sessionKey,
      label_id: association.labelId,
      type: 'messageId' in association ? 'message' : 'chat',
      chat_jid: this.chatJid(association.chatId),
      message_id: 'messageId' in association ? association.messageId : '',
    }

    if (type === 'add') {
      await upsertMany(
        'whatsapp_label_associations',
        [row],
        ['session_key', 'label_id', 'chat_jid', 'message_id']
      )
    } else {
      await db
        .from('whatsapp_label_associations')
        .where({
          session_key: row.session_key,
          label_id: row.label_id,
          chat_jid: row.chat_jid,
          message_id: row.message_id,
        })
        .delete()
    }
    realtime.chatsChanged(this.sessionKey)
  }

  /* --------------------------------- Chamadas --------------------------------- */

  private async saveCalls(calls: BaileysEventMap['call']) {
    const rows = calls.map((call) => {
      const at = call.date instanceof Date ? call.date : new Date()
      const ended = ['reject', 'timeout', 'terminate'].includes(call.status)
      return {
        session_key: this.sessionKey,
        call_id: call.id,
        chat_jid: this.chatJid(call.chatId),
        from_jid: normalize(call.from),
        group_jid: str(call.groupJid),
        is_video: !!call.isVideo,
        is_group: !!call.isGroup,
        status: call.status,
        offline: !!call.offline,
        started_at: call.status === 'offer' ? at : undefined,
        accepted_at: call.status === 'accept' ? at : undefined,
        ended_at: ended ? at : undefined,
      }
    })

    const keepFirst = (column: string) =>
      db.knexRawQuery('COALESCE(whatsapp_calls.??, excluded.??)', [column, column])

    await upsertMany('whatsapp_calls', rows, ['session_key', 'call_id'], {
      started_at: keepFirst('started_at'),
      accepted_at: keepFirst('accepted_at'),
      ended_at: keepFirst('ended_at'),
      // Chamada feita pelo sistema: quem ligou somos nós, não quem respondeu.
      from_jid: db.knexRawQuery(
        `CASE WHEN whatsapp_calls.direction = 'outgoing' THEN whatsapp_calls.from_jid ELSE excluded.from_jid END`
      ),
      // "terminate" chega sem os dados da oferta: não desmarca o vídeo.
      is_video: db.knexRawQuery('whatsapp_calls.is_video OR excluded.is_video'),
      // "offer" que chega depois não apaga um status final
      status: db.knexRawQuery(
        `CASE WHEN whatsapp_calls.ended_at IS NOT NULL THEN whatsapp_calls.status ELSE excluded.status END`
      ),
    })
    realtime.chatsChanged(this.sessionKey)
  }

  /* -------------------------------- Bloqueados -------------------------------- */

  private async setBlocklist(jids: string[]) {
    const normalized = jids.map(normalize).filter(Boolean)
    await db
      .from('whatsapp_blocklist')
      .where('session_key', this.sessionKey)
      .if(normalized.length > 0, (q) => q.whereNotIn('jid', normalized))
      .delete()
    await this.updateBlocklist(normalized, 'add')
  }

  private async updateBlocklist(jids: string[], type: 'add' | 'remove') {
    const normalized = jids.map(normalize).filter(Boolean)
    if (!normalized.length) return
    if (type === 'add') {
      await upsertMany(
        'whatsapp_blocklist',
        normalized.map((jid) => ({ session_key: this.sessionKey, jid })),
        ['session_key', 'jid']
      )
    } else {
      await db
        .from('whatsapp_blocklist')
        .where('session_key', this.sessionKey)
        .whereIn('jid', normalized)
        .delete()
    }
    realtime.chatsChanged(this.sessionKey)
  }
}
