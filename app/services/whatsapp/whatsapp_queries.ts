import db from '@adonisjs/lucid/services/db'
import type { DateTime } from 'luxon'
import QRCode from 'qrcode'
import WhatsappBlocklist from '#models/whatsapp_blocklist'
import WhatsappCall from '#models/whatsapp_call'
import WhatsappContact from '#models/whatsapp_contact'
import WhatsappGroup from '#models/whatsapp_group'
import WhatsappGroupJoinRequest from '#models/whatsapp_group_join_request'
import WhatsappLabel from '#models/whatsapp_label'
import WhatsappLidMapping from '#models/whatsapp_lid_mapping'
import WhatsappMessage from '#models/whatsapp_message'
import WhatsappMessageReaction from '#models/whatsapp_message_reaction'
import WhatsappMessageReceipt from '#models/whatsapp_message_receipt'
import WhatsappNewsletter from '#models/whatsapp_newsletter'
import WhatsappPollVote from '#models/whatsapp_poll_vote'
import WhatsappSession from '#models/whatsapp_session'
import cache, { waCache } from '#services/cache_service'
import { interactiveReply, REPLY_TYPES, type InteractiveReply } from './interactive_reply.js'
import { BLIND_INDEX_COLUMN, openOrNull, termHash } from './message_cipher.js'
import { matchesSearch, parseSearch, rankText, snippetOf } from './message_search.js'
import whatsapp from './whatsapp_service.js'
import { currentLocale, t } from '#i18n/index'

/**
 * Consultas de leitura usadas pelas telas e pela API do WhatsApp. Nunca
 * devolvem credenciais nem o `raw` das mensagens.
 *
 * Os resultados ficam em cache no Redis (veja `cache_service`) e são
 * invalidados pelo `realtime` sempre que o store grava algo do escopo.
 * O que vem da memória do processo (socket ativo, QR) nunca é cacheado.
 */

const iso = (value: Date | string | null | undefined) =>
  value ? new Date(value).toISOString() : null

/** ISO de uma data dos models (Luxon). */
const isoOf = (value: DateTime | null | undefined) => value?.toISO() ?? null

const phoneOf = (jid: string | null | undefined) =>
  jid && jid.endsWith('@s.whatsapp.net') ? jid.split('@')[0] : null

export const mediaUrl = (messageRowId: string) => `/whatsapp/media/${messageRowId}`

/**
 * Nome de exibição de cada JID: agenda > nome do perfil > nome verificado >
 * número. JIDs no formato LID são resolvidos pelo número vinculado.
 */
export async function resolveNames(sessionKey: string, jids: (string | null | undefined)[]) {
  const unique = [...new Set(jids.filter((jid): jid is string => Boolean(jid)))]
  const names = new Map<string, string>()
  if (!unique.length) return names

  const alias = await WhatsappLidMapping.aliases(sessionKey, unique)

  const [contacts, groups, newsletters] = await Promise.all([
    WhatsappContact.forSession(sessionKey)
      .whereIn('jid', [...unique, ...alias.values()])
      .select('jid', 'name', 'notify', 'verified_name', 'phone_number'),
    WhatsappGroup.forSession(sessionKey).whereIn('jid', unique).select('jid', 'subject'),
    WhatsappNewsletter.forSession(sessionKey).whereIn('jid', unique).select('jid', 'name'),
  ])
  const byJid = new Map(contacts.map((c) => [c.jid, c]))

  // Grupos, comunidades e canais pelo nome
  const titles = new Map<string, string>()
  for (const g of groups) if (g.subject) titles.set(g.jid, g.subject)
  for (const n of newsletters) if (n.name) titles.set(n.jid, n.name)

  for (const jid of unique) {
    const title = titles.get(jid)
    if (title) {
      names.set(jid, title)
      continue
    }
    // A mesma pessoa pode estar salva pelo LID e pelo número: o nome da
    // agenda vale mais que o nome do perfil, venha de qual registro vier.
    const both = [byJid.get(jid), byJid.get(alias.get(jid) ?? '')].filter(
      (c): c is WhatsappContact => Boolean(c)
    )
    const pick = (field: 'name' | 'notify' | 'verifiedName' | 'phoneNumber') =>
      both.map((c) => c[field]).find(Boolean) ?? undefined
    const phone = phoneOf(jid) ?? phoneOf(alias.get(jid)) ?? phoneOf(pick('phoneNumber'))
    names.set(
      jid,
      pick('name') || pick('notify') || pick('verifiedName') || (phone ? `+${phone}` : jid)
    )
  }
  return names
}

/* ------------------------------- Conexões -------------------------------- */

function serializeConnection(session: WhatsappSession) {
  return {
    key: session.key,
    status: session.status as string,
    phone: session.phone,
    pushName: session.pushName,
    active: whatsapp.has(session.key),
    createdAt: session.createdAt.toISO()!,
    updatedAt: isoOf(session.updatedAt),
    loggedOutAt: isoOf(session.loggedOutAt),
    keepDeletedMessages: session.keepDeletedMessages,
    keepDataOnLogout: session.keepDataOnLogout,
    skipMediaTypes: session.skipMediaTypes ?? [],
    importHistory: session.importHistory,
    recordCalls: session.recordCalls,
    analyzeCallRecordings: session.analyzeCallRecordings,
    reconnect: whatsapp.reconnectInfo(session.key),
  }
}

export async function listConnections() {
  const connections = await cache.remember(
    waCache.connections(),
    'list',
    waCache.ttl.connections,
    async () => {
      const sessions = await WhatsappSession.query().orderBy('created_at', 'desc')
      return sessions.map(serializeConnection)
    }
  )
  // `active` e `reconnect` vêm da memória: sempre atuais.
  return connections.map((c) => ({
    ...c,
    active: whatsapp.has(c.key),
    reconnect: whatsapp.reconnectInfo(c.key),
  }))
}

export async function getConnection(sessionKey: string) {
  const session = await WhatsappSession.findByKey(sessionKey)
  if (!session) return null

  const qr = whatsapp.getQr(sessionKey)
  return {
    ...serializeConnection(session),
    qr: qr ? await QRCode.toDataURL(qr, { margin: 1, width: 280 }) : null,
  }
}

export function connectionStats(sessionKey: string) {
  return cache.remember(waCache.session(sessionKey), 'stats', waCache.ttl.session, () =>
    computeStats(sessionKey)
  )
}

/**
 * Uma consulta só (uma conexão do pool): antes eram 8 consultas, 7 delas em
 * paralelo, e durante a importação do histórico as recargas da tela
 * esgotavam o pool.
 */
async function computeStats(sessionKey: string) {
  const { rows } = await db.rawQuery(
    `SELECT
      (SELECT json_object_agg(type, total) FROM (
         SELECT type, count(*) AS total FROM whatsapp_chats WHERE session_key = :key GROUP BY type
       ) t) AS by_type,
      (SELECT count(*) FROM whatsapp_messages WHERE session_key = :key) AS messages,
      (SELECT count(*) FROM whatsapp_messages WHERE session_key = :key AND media_status = 'pending') AS pending_media,
      (SELECT count(*) FROM whatsapp_contacts WHERE session_key = :key) AS contacts,
      (SELECT count(*) FROM whatsapp_calls WHERE session_key = :key) AS calls,
      (SELECT count(*) FROM whatsapp_labels WHERE session_key = :key AND deleted = false) AS labels,
      (SELECT count(*) FROM whatsapp_blocklist WHERE session_key = :key) AS blocked,
      (SELECT count(*) FROM whatsapp_group_join_requests WHERE session_key = :key AND status = 'created') AS requests`,
    { key: sessionKey }
  )
  const row = rows[0]
  const byType: Record<string, number> = Object.fromEntries(
    Object.entries((row.by_type ?? {}) as Record<string, unknown>).map(([k, v]) => [k, Number(v)])
  )
  const messages = Number(row.messages)
  const pendingMedia = Number(row.pending_media)
  const contacts = Number(row.contacts)
  const calls = Number(row.calls)
  const labels = Number(row.labels)
  const blocked = Number(row.blocked)
  const requests = Number(row.requests)

  return {
    individual: byType.individual ?? 0,
    group: byType.group ?? 0,
    community: byType.community ?? 0,
    newsletter: byType.newsletter ?? 0,
    status: (byType.status ?? 0) + (byType.broadcast ?? 0),
    messages,
    contacts,
    calls,
    labels,
    blocked,
    requests,
    pendingMedia,
  }
}

/* --------------------------------- Chats --------------------------------- */

export function listChats(sessionKey: string, filters: { type?: string; search?: string }) {
  return cache.remember(
    waCache.session(sessionKey),
    `chats:${filters.type ?? 'all'}:${filters.search ?? ''}`,
    waCache.ttl.session,
    () => queryChats(sessionKey, filters)
  )
}

async function queryChats(
  sessionKey: string,
  { type, search }: { type?: string; search?: string }
) {
  const rows = await db
    .from('whatsapp_chats as ch')
    .leftJoin('whatsapp_contacts as c', (j) =>
      j.on('c.session_key', 'ch.session_key').andOn('c.jid', 'ch.jid')
    )
    .leftJoin('whatsapp_groups as g', (j) =>
      j.on('g.session_key', 'ch.session_key').andOn('g.jid', 'ch.jid')
    )
    .leftJoin('whatsapp_newsletters as n', (j) =>
      j.on('n.session_key', 'ch.session_key').andOn('n.jid', 'ch.jid')
    )
    // A mesma pessoa pode estar na agenda pelo LID: o nome vale para o chat do número.
    .joinRaw(
      `LEFT JOIN LATERAL (
        SELECT ac.name, ac.notify, ac.verified_name
        FROM whatsapp_lid_mappings mp
        JOIN whatsapp_contacts ac ON ac.session_key = mp.session_key AND ac.jid = mp.lid
        WHERE mp.session_key = ch.session_key AND mp.pn = ch.jid
        ORDER BY ac.name IS NULL, ac.notify IS NULL
        LIMIT 1
      ) ac ON true`
    )
    .joinRaw(
      `LEFT JOIN LATERAL (
        SELECT m.message_id, m.encrypted_text, m.type, m.from_me, m.media_type, m.deleted_at
        FROM whatsapp_messages m
        WHERE m.session_key = ch.session_key AND m.chat_jid = ch.jid
        ORDER BY m.sent_at DESC NULLS LAST, m.id DESC
        LIMIT 1
      ) lm ON true`
    )
    .where('ch.session_key', sessionKey)
    .if(type === 'status', (q) => q.whereIn('ch.type', ['status', 'broadcast']))
    .if(type && type !== 'status' && type !== 'all', (q) => q.where('ch.type', type!))
    .if(search, (q) =>
      q.where((w) =>
        w
          .whereILike('ch.name', `%${search}%`)
          .orWhereILike('c.name', `%${search}%`)
          .orWhereILike('c.notify', `%${search}%`)
          .orWhereILike('ac.name', `%${search}%`)
          .orWhereILike('ac.notify', `%${search}%`)
          .orWhereILike('g.subject', `%${search}%`)
          .orWhereILike('n.name', `%${search}%`)
          .orWhereILike('ch.jid', `%${search}%`)
      )
    )
    .orderByRaw('ch.pinned_at DESC NULLS LAST, ch.last_message_at DESC NULLS LAST')
    .limit(300)
    .select(
      'ch.jid',
      'ch.type',
      'ch.unread_count',
      'ch.archived',
      'ch.pinned_at',
      'ch.muted_until',
      'ch.last_message_at',
      'ch.ai_enabled',
      db.raw(
        `COALESCE(g.subject, n.name, c.name, ac.name, c.notify, ac.notify, ch.name,
          c.verified_name, ac.verified_name) as display_name`
      ),
      'g.community_jid',
      'lm.message_id as last_message_id',
      'lm.encrypted_text as last_encrypted_text',
      'lm.type as last_type',
      'lm.from_me as last_from_me',
      'lm.media_type as last_media_type',
      'lm.deleted_at as last_deleted_at'
    )

  return rows.map((r) => ({
    jid: r.jid as string,
    type: r.type as string,
    name: (r.display_name as string | null) ?? (phoneOf(r.jid) ? `+${phoneOf(r.jid)}` : r.jid),
    unreadCount: r.unread_count ?? 0,
    archived: !!r.archived,
    pinned: !!r.pinned_at,
    muted: !!r.muted_until && new Date(r.muted_until) > new Date(),
    lastMessageAt: iso(r.last_message_at),
    communityJid: r.community_jid as string | null,
    aiEnabled: !!r.ai_enabled,
    lastMessage: r.last_type
      ? {
          text: r.last_deleted_at
            ? t('chat.messageDeleted')
            : openOrNull(
                'text',
                {
                  sessionKey,
                  chatJid: r.jid,
                  messageId: r.last_message_id,
                  fromMe: !!r.last_from_me,
                },
                r.last_encrypted_text
              ),
          type: r.last_type as string,
          mediaType: r.last_media_type as string | null,
          fromMe: !!r.last_from_me,
        }
      : null,
  }))
}

/* ------------------------- Abas extras da conexão ------------------------- */

export function listCalls(sessionKey: string) {
  return cache.remember(waCache.session(sessionKey), 'calls', waCache.ttl.session, () =>
    queryCalls(sessionKey)
  )
}

async function queryCalls(sessionKey: string) {
  const calls = await WhatsappCall.forSession(sessionKey)
    .orderByRaw('COALESCE(started_at, created_at) DESC')
    .limit(300)
  // A outra pessoa: quem ligou (recebidas) ou para quem ligamos (feitas).
  const peerOf = (c: WhatsappCall) => (c.direction === 'outgoing' ? c.chatJid : c.fromJid)
  const names = await resolveNames(
    sessionKey,
    calls.flatMap((c) => [peerOf(c), c.groupJid])
  )
  return calls.map((c) => ({
    id: c.callId,
    direction: c.direction,
    from: names.get(peerOf(c)) ?? peerOf(c),
    fromJid: c.fromJid,
    peerJid: peerOf(c),
    group: c.groupJid ? (names.get(c.groupJid) ?? c.groupJid) : null,
    isVideo: c.isVideo,
    isGroup: c.isGroup,
    status: c.status as string,
    startedAt: isoOf(c.startedAt ?? c.createdAt),
    acceptedAt: isoOf(c.acceptedAt),
    endedAt: isoOf(c.endedAt),
    durationSeconds: c.durationSeconds,
    endReason: c.endReason,
    recordingStatus: c.recordingStatus,
    recordingDurationSeconds: c.recordingDurationSeconds,
    recordingSize: c.recordingSize,
    recordingHasVideo: !!c.recordingVideo && Object.keys(c.recordingVideo).length > 0,
    analysisStatus: c.analysisStatus,
  }))
}

export function listLabels(sessionKey: string) {
  return cache.remember(waCache.session(sessionKey), 'labels', waCache.ttl.session, () =>
    queryLabels(sessionKey)
  )
}

async function queryLabels(sessionKey: string) {
  const labels = await db
    .from('whatsapp_labels as l')
    .where('l.session_key', sessionKey)
    .where('l.deleted', false)
    .leftJoin('whatsapp_label_associations as a', (j) =>
      j.on('a.session_key', 'l.session_key').andOn('a.label_id', 'l.label_id')
    )
    .groupBy('l.id')
    .orderBy('l.name')
    .select('l.label_id', 'l.name', 'l.color')
    .select(db.raw(`COUNT(a.id) FILTER (WHERE a.type = 'chat') as chats`))
    .select(db.raw(`COUNT(a.id) FILTER (WHERE a.type = 'message') as messages`))
  return labels.map((l) => ({
    id: l.label_id as string,
    name: l.name as string | null,
    color: l.color as number | null,
    chats: Number(l.chats),
    messages: Number(l.messages),
  }))
}

export function listBlocked(sessionKey: string) {
  return cache.remember(waCache.session(sessionKey), 'blocked', waCache.ttl.session, () =>
    queryBlocked(sessionKey)
  )
}

async function queryBlocked(sessionKey: string) {
  const blocked = await WhatsappBlocklist.forSession(sessionKey).orderBy('created_at', 'desc')
  const names = await resolveNames(
    sessionKey,
    blocked.map((b) => b.jid)
  )
  return blocked.map((b) => ({
    jid: b.jid,
    name: names.get(b.jid) ?? b.jid,
    since: isoOf(b.createdAt),
  }))
}

export function listJoinRequests(sessionKey: string) {
  return cache.remember(waCache.session(sessionKey), 'joinrequests', waCache.ttl.session, () =>
    queryJoinRequests(sessionKey)
  )
}

async function queryJoinRequests(sessionKey: string) {
  const requests = await WhatsappGroupJoinRequest.forSession(sessionKey)
    .orderBy('updated_at', 'desc')
    .limit(300)
  const names = await resolveNames(
    sessionKey,
    requests.flatMap((r) => [r.participantJid, r.participantPn, r.groupJid])
  )
  return requests.map((r) => ({
    groupJid: r.groupJid,
    group: names.get(r.groupJid) ?? r.groupJid,
    participantJid: r.participantJid,
    participant:
      names.get(r.participantPn ?? '') ?? names.get(r.participantJid) ?? r.participantJid,
    method: r.method,
    status: r.status as string,
    at: isoOf(r.updatedAt),
  }))
}

/* ------------------------------- Um chat --------------------------------- */

const ROLE_ORDER: Record<string, number> = { superadmin: 0, admin: 1, member: 2 }

export function getChat(sessionKey: string, chatJid: string) {
  return cache.remember(waCache.session(sessionKey), `chat:${chatJid}`, waCache.ttl.session, () =>
    queryChat(sessionKey, chatJid)
  )
}

async function queryChat(sessionKey: string, chatJid: string) {
  const [chat] = await listChatsByJid(sessionKey, chatJid)
  if (!chat) return null

  const [group, newsletter] = await Promise.all([
    WhatsappGroup.findByJid(sessionKey, chatJid),
    WhatsappNewsletter.forSession(sessionKey).where('jid', chatJid).first(),
  ])

  let participants: { jid: string; name: string; role: string }[] = []
  let communityGroups: { jid: string; name: string; isAnnounce: boolean }[] = []
  let community: { jid: string; name: string } | null = null

  if (group) {
    const members = await group.participants()
    const names = await resolveNames(
      sessionKey,
      members.flatMap((m) => [m.participantJid, m.phoneNumber])
    )
    participants = members
      .map((m) => ({
        jid: m.participantJid,
        name: names.get(m.phoneNumber ?? '') ?? names.get(m.participantJid) ?? m.participantJid,
        role: m.role as string,
      }))
      .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.name.localeCompare(b.name))

    if (group.isCommunity) {
      const children = await group.communityGroups()
      communityGroups = children.map((c) => ({
        jid: c.jid,
        name: c.name,
        isAnnounce: c.isCommunityAnnounce,
      }))
    }
    if (group.communityJid) {
      const parent = await group.community()
      community = { jid: group.communityJid, name: parent?.name ?? group.communityJid }
    }
  }

  const labels = await WhatsappLabel.forChat(sessionKey, chatJid)

  return {
    ...chat,
    description: group?.description ?? newsletter?.description ?? null,
    group: group
      ? {
          isCommunity: group.isCommunity,
          adminsOnlySend: !!group.adminsOnlySend,
          adminsOnlyEdit: !!group.adminsOnlyEdit,
          size: group.size,
          createdAt: isoOf(group.groupCreatedAt),
        }
      : null,
    newsletter: newsletter
      ? {
          subscribers: newsletter.subscribers,
          verification: newsletter.verification,
          role: newsletter.role,
        }
      : null,
    participants,
    community,
    communityGroups,
    labels: labels.map((l) => ({ id: l.labelId, name: l.name, color: l.color })),
  }
}

async function listChatsByJid(sessionKey: string, chatJid: string) {
  const all = await listChats(sessionKey, { search: chatJid })
  return all.filter((c) => c.jid === chatJid)
}

/* ------------------------------ Busca textual ----------------------------- */

/** Marcadores do trecho encontrado em `snippet` (a tela destaca o que está entre eles). */
export const HIGHLIGHT = { start: '«', stop: '»' } as const

/** Candidatos lidos do banco por resultado pedido, quando há frase exata a conferir. */
const PHRASE_CANDIDATES_FACTOR = 4
const MAX_CANDIDATES = 1000

/**
 * Busca nas mensagens pelo blind index (`text_blind_index`, HMAC dos termos).
 * O texto é criptografado: o banco filtra pelos HMACs dos termos e a aplicação
 * descriptografa os candidatos para conferir frases exatas, montar o trecho e
 * ordenar. Aceita `"frase exata"`, `palavra -excluir` e `a or b`; o plural é
 * considerado (veja `message_search.ts`), mas não prefixos nem conjugações.
 */
export async function searchMessages(
  sessionKey: string,
  { q, chatJid, limit = 50 }: { q: string; chatJid?: string; limit?: number }
) {
  const search = parseSearch(q)
  if (!search.clauses.length) return []

  const hashes = (terms: string[]) => terms.map((term) => termHash(sessionKey, term))
  const hasPhrases = search.clauses.some((c) => c.phrases.length)
  const candidates = hasPhrases ? Math.min(limit * PHRASE_CANDIDATES_FACTOR, MAX_CANDIDATES) : limit

  const found = await db
    .from('whatsapp_messages as m')
    .where('m.session_key', sessionKey)
    .whereNull('m.deleted_at')
    .where((w) => {
      for (const clause of search.clauses) {
        w.orWhere((c) => {
          c.whereRaw(`m.${BLIND_INDEX_COLUMN} @> ?::text[]`, [hashes(clause.required)])
          if (clause.excluded.length) {
            c.whereRaw(`NOT (m.${BLIND_INDEX_COLUMN} && ?::text[])`, [hashes(clause.excluded)])
          }
        })
      }
    })
    .if(chatJid, (b) => b.where('m.chat_jid', chatJid!))
    .select(
      'm.id',
      'm.session_key',
      'm.message_id',
      'm.chat_jid',
      'm.from_me',
      'm.sender_jid',
      'm.push_name',
      'm.type',
      'm.sent_at',
      'm.encrypted_text'
    )
    .orderByRaw('m.sent_at DESC NULLS LAST, m.id DESC')
    .limit(candidates)

  const rows = found
    .map((r) => {
      const text = openOrNull(
        'text',
        { sessionKey, chatJid: r.chat_jid, messageId: r.message_id, fromMe: !!r.from_me },
        r.encrypted_text
      )
      return { ...r, text }
    })
    .filter((r): r is typeof r & { text: string } => !!r.text && matchesSearch(r.text, search))
    .map((r) => ({ ...r, rank: rankText(r.text, search) }))
    .sort((a, b) => b.rank - a.rank)
    .slice(0, limit)

  const names = await resolveNames(sessionKey, [
    ...rows.map((r) => r.chat_jid as string),
    ...rows.map((r) => r.sender_jid as string | null),
  ])
  const nameOf = (jid: string) => names.get(jid) ?? (phoneOf(jid) ? `+${phoneOf(jid)}` : jid)

  return rows.map((r) => ({
    id: r.id as string,
    messageId: r.message_id as string,
    chatJid: r.chat_jid as string,
    chatName: nameOf(r.chat_jid),
    fromMe: !!r.from_me,
    sender: r.from_me
      ? t('chat.you')
      : (r.push_name as string | null) || nameOf(r.sender_jid ?? ''),
    type: r.type as string,
    snippet: snippetOf(r.text, search, { start: HIGHLIGHT.start, stop: HIGHLIGHT.stop }),
    rank: r.rank,
    sentAt: iso(r.sent_at),
  }))
}

/**
 * Posição da mensagem (pelo id da linha) na lista do chat, contando da mais
 * recente (1 = a última). Usa a mesma ordem de `listMessages`; `null` se a
 * mensagem não é deste chat.
 */
export async function messagePosition(sessionKey: string, chatJid: string, rowId: string) {
  const result = await db.rawQuery(
    `SELECT count(*)::int AS position
     FROM whatsapp_messages m,
       (SELECT sent_at, id FROM whatsapp_messages
        WHERE id = :rowId AND session_key = :sessionKey AND chat_jid = :chatJid) t
     WHERE m.session_key = :sessionKey AND m.chat_jid = :chatJid
       AND CASE WHEN t.sent_at IS NULL
         THEN m.sent_at IS NOT NULL OR m.id >= t.id
         ELSE m.sent_at IS NOT NULL AND (m.sent_at, m.id) >= (t.sent_at, t.id)
       END`,
    { rowId, sessionKey, chatJid }
  )
  const position = Number(result.rows[0]?.position ?? 0)
  return position > 0 ? position : null
}

export function listMessages(sessionKey: string, chatJid: string, limit: number) {
  return cache.remember(
    waCache.chat(sessionKey, chatJid),
    // O idioma entra na chave: o remetente "Você"/"You" é traduzido.
    `messages:${limit}:${currentLocale()}`,
    waCache.ttl.chat,
    () => queryMessages(sessionKey, chatJid, limit)
  )
}

async function queryMessages(sessionKey: string, chatJid: string, limit: number) {
  const newestFirst = await WhatsappMessage.forChat(sessionKey, chatJid)
    .orderByRaw('sent_at DESC NULLS LAST, id DESC')
    .limit(limit + 1)
  const rows = newestFirst.reverse()

  const hasMore = rows.length > limit
  if (hasMore) rows.shift()
  const ids = rows.map((m) => m.messageId)
  const quotedIds = rows.map((m) => m.quotedMessageId).filter((id): id is string => Boolean(id))
  const isGroup = chatJid.endsWith('@g.us')
  const inChat = { chat_jid: chatJid }

  const [reactions, receipts, votes, quoted] = await Promise.all([
    WhatsappMessageReaction.forSession(sessionKey).where(inChat).whereIn('message_id', ids),
    WhatsappMessageReceipt.forSession(sessionKey).where(inChat).whereIn('message_id', ids),
    WhatsappPollVote.forSession(sessionKey).where(inChat).whereIn('message_id', ids),
    WhatsappMessage.forChat(sessionKey, chatJid)
      .whereIn('message_id', quotedIds)
      .select(
        'session_key',
        'chat_jid',
        'message_id',
        'encrypted_text',
        'type',
        'sender_jid',
        'from_me'
      ),
  ])

  // Respostas a botões/listas: qual opção foi escolhida (o `id` que o bot usa).
  const replyRows = rows.filter((m) => REPLY_TYPES.has(m.type ?? ''))
  const replies = new Map<string, InteractiveReply>()
  if (replyRows.length) {
    const withRaw = await WhatsappMessage.query()
      .whereIn(
        'id',
        replyRows.map((m) => m.id)
      )
      .select('id', 'session_key', 'chat_jid', 'message_id', 'from_me', 'encrypted_raw')
    for (const m of withRaw) {
      const reply = interactiveReply(m.toWAMessage())
      if (reply) replies.set(m.id, reply)
    }
  }

  const names = await resolveNames(sessionKey, [
    ...rows.map((m) => m.senderJid),
    ...reactions.map((r) => r.senderJid),
    ...receipts.map((r) => r.userJid),
    ...votes.map((v) => v.voterJid),
    ...quoted.map((q) => q.senderJid),
  ])
  const nameOf = (jid: string | null) => (jid ? (names.get(jid) ?? jid) : '')
  const quotedById = new Map(quoted.map((q) => [q.messageId, q]))

  return {
    hasMore,
    messages: rows.map((m) => {
      const messageReceipts = receipts.filter((x) => x.messageId === m.messageId)
      const messageVotes = votes.filter((v) => v.messageId === m.messageId)
      const q = m.quotedMessageId ? quotedById.get(m.quotedMessageId) : undefined

      return {
        id: m.id,
        messageId: m.messageId,
        fromMe: m.fromMe,
        sender: m.fromMe ? t('chat.you') : m.pushName || nameOf(m.senderJid),
        senderJid: m.senderJid,
        type: m.type ?? 'unknown',
        text: m.text,
        /** Transcrição do áudio (null = não transcrito; "" = sem fala). */
        transcript: m.transcript,
        status: m.status,
        sentAt: isoOf(m.sentAt),
        editedAt: isoOf(m.editedAt),
        deletedAt: isoOf(m.deletedAt),
        quoted: q
          ? {
              sender: q.fromMe ? t('chat.you') : nameOf(q.senderJid),
              text: q.text ?? `[${q.type}]`,
            }
          : null,
        media: m.mediaType
          ? {
              type: m.mediaType as string,
              mime: m.mediaMime,
              fileName: m.mediaFileName,
              size: m.mediaSize,
              status: m.mediaStatus as string | null,
              error: m.mediaError,
              url: m.mediaUrl,
            }
          : null,
        views: m.views,
        reply: replies.get(m.id) ?? null,
        reactionCounts: m.reactionCounts,
        reactions: reactions
          .filter((x) => x.messageId === m.messageId)
          .map((x) => ({ emoji: x.emoji, sender: nameOf(x.senderJid) })),
        // Em grupos: cada pessoa que recebeu/leu/ouviu a mensagem
        receipts:
          isGroup && m.fromMe
            ? messageReceipts.map((x) => ({
                name: nameOf(x.userJid),
                deliveredAt: isoOf(x.deliveredAt),
                readAt: isoOf(x.readAt),
                playedAt: isoOf(x.playedAt),
              }))
            : [],
        poll: m.pollOptions
          ? {
              options: m.pollOptions.map((option) => {
                const voters = messageVotes
                  .filter((v) => v.options.includes(option))
                  .map((v) => nameOf(v.voterJid))
                return { name: option, votes: voters.length, voters }
              }),
              totalVoters: messageVotes.filter((v) => v.options.length > 0).length,
            }
          : null,
      }
    }),
  }
}
