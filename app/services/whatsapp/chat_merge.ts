import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import {
  MESSAGE_FIELD_COLUMNS,
  openOrNull,
  refOfRow,
  seal,
  type MessageField,
} from './message_cipher.js'

/**
 * Junta conversas duplicadas pelo LID.
 *
 * O WhatsApp identifica a mesma pessoa pelo número (`...@s.whatsapp.net`) ou
 * pelo LID (`...@lid`, identificador anônimo), e cada evento pode vir de um
 * jeito. O store grava as conversas individuais sempre pelo número quando o
 * vínculo LID ↔ número é conhecido; o que foi gravado pelo LID antes de o
 * vínculo chegar é trazido para o chat do número aqui:
 *
 *  - mensagens (o conteúdo é recriptografado, porque o AAD inclui o chat) e
 *    o que depende delas: reações, confirmações, votos, etiquetas;
 *  - ligações;
 *  - o próprio chat: se os dois existem, os estados (fixado, arquivado,
 *    silenciado) vêm do registro atualizado por último, e o chat do LID some.
 *
 * Mensagens que existem nos dois chats ficam com a cópia do número.
 */

export interface LidPair {
  lid: string
  pn: string
}

const BATCH_SIZE = 500
const FIELDS = Object.entries(MESSAGE_FIELD_COLUMNS) as [MessageField, string][]

/** Tabelas ligadas a mensagens: colunas que, com o chat, formam a chave única. */
const CHILD_TABLES: { table: string; unique: string[] }[] = [
  { table: 'whatsapp_message_reactions', unique: ['message_id', 'sender_jid'] },
  { table: 'whatsapp_message_receipts', unique: ['message_id', 'user_jid'] },
  { table: 'whatsapp_poll_votes', unique: ['message_id', 'voter_jid'] },
  { table: 'whatsapp_label_associations', unique: ['label_id', 'message_id'] },
]

/**
 * Vínculos cujo LID ainda tem chat, mensagens ou etiquetas gravados (ou seja,
 * o que falta juntar). Sem `lids`, procura em toda a sessão.
 */
export async function pendingLidPairs(sessionKey: string, lids?: string[]): Promise<LidPair[]> {
  if (lids && !lids.length) return []
  const rows = await db
    .from('whatsapp_lid_mappings as m')
    .where('m.session_key', sessionKey)
    .if(lids, (q) => q.whereIn('m.lid', lids!))
    .where((w) =>
      w
        .whereExists((e) =>
          e.from('whatsapp_chats as c').whereRaw('c.session_key = m.session_key AND c.jid = m.lid')
        )
        .orWhereExists((e) =>
          e
            .from('whatsapp_messages as msg')
            .whereRaw('msg.session_key = m.session_key AND msg.chat_jid = m.lid')
        )
    )
    .select('m.lid', 'm.pn')
  return rows.filter((r) => r.lid && r.pn && r.lid !== r.pn)
}

/** Junta cada chat do LID no chat do número. Devolve os pares juntados. */
export async function mergeLidChats(sessionKey: string, pairs: LidPair[]) {
  const merged: LidPair[] = []
  for (const pair of pairs) {
    try {
      await db.transaction((trx) => mergePair(trx, sessionKey, pair))
      merged.push(pair)
    } catch (error) {
      logger.error(
        { err: error, key: sessionKey, ...pair },
        'whatsapp: falha ao juntar o chat do LID no chat do número'
      )
    }
  }
  if (merged.length) {
    logger.info({ key: sessionKey, chats: merged.length }, 'whatsapp: chats do LID juntados')
  }
  return merged
}

async function mergePair(trx: TransactionClientContract, sessionKey: string, { lid, pn }: LidPair) {
  const params = { sessionKey, lid, pn }

  // Mensagens repetidas: fica a do número.
  await trx.rawQuery(
    `DELETE FROM whatsapp_messages l USING whatsapp_messages p
     WHERE l.session_key = :sessionKey AND l.chat_jid = :lid
       AND p.session_key = :sessionKey AND p.chat_jid = :pn
       AND p.message_id = l.message_id AND p.from_me = l.from_me`,
    params
  )
  await moveMessages(trx, sessionKey, lid, pn)
  // Em conversa individual, quem mandou é o próprio chat.
  await trx
    .from('whatsapp_messages')
    .where({ session_key: sessionKey, chat_jid: pn, sender_jid: lid })
    .update({ sender_jid: pn })

  for (const { table, unique } of CHILD_TABLES) {
    const same = unique.map((c) => `p.${c} = l.${c}`).join(' AND ')
    await trx.rawQuery(
      `DELETE FROM ${table} l USING ${table} p
       WHERE l.session_key = :sessionKey AND l.chat_jid = :lid
         AND p.session_key = :sessionKey AND p.chat_jid = :pn AND ${same}`,
      params
    )
    await trx.from(table).where({ session_key: sessionKey, chat_jid: lid }).update({ chat_jid: pn })
  }
  await trx
    .from('whatsapp_calls')
    .where({ session_key: sessionKey, chat_jid: lid })
    .update({ chat_jid: pn })

  await mergeChatRow(trx, params)
}

/** Move as mensagens do LID para o número, recriptografando o conteúdo. */
async function moveMessages(
  trx: TransactionClientContract,
  sessionKey: string,
  lid: string,
  pn: string
) {
  const columns = FIELDS.map(([, column]) => column)
  while (true) {
    const rows = await trx
      .from('whatsapp_messages')
      .where({ session_key: sessionKey, chat_jid: lid })
      .select('id', 'session_key', 'chat_jid', 'message_id', 'from_me', ...columns)
      .orderBy('id')
      .limit(BATCH_SIZE)
    if (!rows.length) return

    const values = rows.map((row) => {
      const from = refOfRow(row)
      const to = { ...from, chatJid: pn }
      return [
        row.id,
        ...FIELDS.map(([field, column]) => {
          const payload = row[column] as string | null
          if (payload === null) return null
          const plain = openOrNull(field, from, payload)
          // Ilegível: não há como recriptografar para o chat novo.
          return plain === null ? null : seal(field, to, plain)
        }),
      ]
    })

    await trx.rawQuery(
      `UPDATE whatsapp_messages AS t SET chat_jid = ?,
         ${columns.map((c) => `${c} = v.${c}`).join(', ')}
       FROM (VALUES ${values.map(() => `(?::uuid, ${columns.map(() => '?::text').join(', ')})`).join(', ')})
         AS v(id, ${columns.join(', ')})
       WHERE t.id = v.id`,
      // null é aceito pelo pg; o tipo do knex é que não o lista.
      [pn, ...values.flat()] as string[]
    )
  }
}

/** Junta (ou renomeia) o registro do chat. */
async function mergeChatRow(
  trx: TransactionClientContract,
  params: { sessionKey: string; lid: string; pn: string }
) {
  const chats = await trx
    .from('whatsapp_chats')
    .where('session_key', params.sessionKey)
    .whereIn('jid', [params.lid, params.pn])
    .select('jid')
    .forUpdate()
  const hasLid = chats.some((c) => c.jid === params.lid)
  const hasPn = chats.some((c) => c.jid === params.pn)
  if (!hasLid) return

  if (!hasPn) {
    await trx
      .from('whatsapp_chats')
      .where({ session_key: params.sessionKey, jid: params.lid })
      .update({ jid: params.pn, updated_at: new Date() })
    return
  }

  // Estados do registro atualizado por último; contadores e datas, o maior.
  const newer = (column: string) =>
    `${column} = CASE WHEN COALESCE(l.updated_at, l.created_at) > COALESCE(p.updated_at, p.created_at)
      THEN l.${column} ELSE p.${column} END`
  await trx.rawQuery(
    `UPDATE whatsapp_chats p SET
       ${['pinned_at', 'archived', 'muted_until', 'read_only'].map(newer).join(',\n       ')},
       ephemeral_expiration = COALESCE(p.ephemeral_expiration, l.ephemeral_expiration),
       name = COALESCE(p.name, l.name),
       unread_count = GREATEST(p.unread_count, l.unread_count),
       last_message_at = GREATEST(p.last_message_at, l.last_message_at),
       ai_enabled = p.ai_enabled OR l.ai_enabled,
       updated_at = now()
     FROM whatsapp_chats l
     WHERE p.session_key = :sessionKey AND p.jid = :pn
       AND l.session_key = :sessionKey AND l.jid = :lid`,
    params
  )
  await trx
    .from('whatsapp_chats')
    .where({ session_key: params.sessionKey, jid: params.lid })
    .delete()
}
