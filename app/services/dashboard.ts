import db from '@adonisjs/lucid/services/db'
import redis from '@adonisjs/redis/services/main'
import logsConfig from '#config/logs'
import whatsappConfig from '#config/whatsapp'
import WhatsappAiSetting from '#models/whatsapp_ai_setting'
import cache from '#services/cache_service'
import activityLog from '#services/logs/activity_log'
import systemMetrics from '#services/system_metrics'
import whatsapp from '#services/whatsapp/whatsapp_service'
import calls from '#services/whatsapp/whatsapp_calls'
import { queueStats } from '#services/whatsapp/whatsapp_queue'
import { listConnections } from '#services/whatsapp/whatsapp_queries'

/**
 * Dados do painel inicial: servidor, conexões, volume de mensagens, filas e
 * saúde dos serviços. As contagens pesadas ficam 2 minutos em cache; o resto
 * é lido da memória a cada pedido.
 */

const CACHE_NS = 'dashboard'
const TOTALS_TTL_SECONDS = 120
const DAY_MS = 86_400_000

const STATUSES = ['open', 'connecting', 'qr', 'closed', 'logged_out', 'replaced'] as const

type Health = { ok: boolean; latencyMs: number | null; error: string | null }

/** Mede quanto um serviço leva para responder (sem lançar). */
async function check(run: () => Promise<unknown>): Promise<Health> {
  const started = performance.now()
  try {
    await run()
    return { ok: true, latencyMs: Math.round(performance.now() - started), error: null }
  } catch (error) {
    return { ok: false, latencyMs: null, error: (error as Error).message }
  }
}

/** Totais de todas as conexões e as mensagens por hora das últimas 24 h. */
async function computeTotals() {
  const [{ rows: totals }, { rows: hourly }] = await Promise.all([
    db.rawQuery(`SELECT
      (SELECT count(*) FROM whatsapp_messages) AS messages,
      (SELECT count(*) FROM whatsapp_messages WHERE media_status = 'pending') AS pending_media,
      (SELECT count(*) FROM whatsapp_chats) AS chats,
      (SELECT count(*) FROM whatsapp_chats WHERE type IN ('group', 'community')) AS groups,
      (SELECT count(*) FROM whatsapp_contacts) AS contacts,
      (SELECT count(*) FROM whatsapp_calls) AS calls,
      (SELECT count(*) FROM whatsapp_chats WHERE ai_enabled) AS ai_chats`),
    db.rawQuery(
      `SELECT date_trunc('hour', sent_at) AS hour,
              count(*) FILTER (WHERE from_me) AS sent,
              count(*) FILTER (WHERE NOT from_me) AS received
         FROM whatsapp_messages
        WHERE sent_at >= date_trunc('hour', now()) - interval '23 hours'
          AND sent_at <= now()
        GROUP BY 1`
    ),
  ])
  const row = totals[0]

  // As 24 horas em ordem, inclusive as sem mensagens.
  const byHour = new Map<number, { sent: number; received: number }>(
    hourly.map((h: { hour: Date | string; sent: string; received: string }) => [
      new Date(h.hour).getTime(),
      { sent: Number(h.sent), received: Number(h.received) },
    ])
  )
  const currentHour = new Date()
  currentHour.setMinutes(0, 0, 0)
  const hours = Array.from({ length: 24 }, (_, index) => {
    const at = currentHour.getTime() - (23 - index) * 3_600_000
    const counts = byHour.get(at) ?? { sent: 0, received: 0 }
    return { at: new Date(at).toISOString(), ...counts }
  })

  return {
    messages: Number(row.messages),
    pendingMedia: Number(row.pending_media),
    chats: Number(row.chats),
    groups: Number(row.groups),
    contacts: Number(row.contacts),
    calls: Number(row.calls),
    aiChats: Number(row.ai_chats),
    last24h: {
      sent: hours.reduce((sum, h) => sum + h.sent, 0),
      received: hours.reduce((sum, h) => sum + h.received, 0),
    },
    hours,
    computedAt: new Date().toISOString(),
  }
}

async function connectionsSummary() {
  const connections = await listConnections()
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<
    (typeof STATUSES)[number],
    number
  >
  for (const c of connections) {
    if (c.status in byStatus) byStatus[c.status as keyof typeof byStatus]++
  }
  const active = connections.filter((c) => c.active).length
  return {
    total: connections.length,
    active,
    inactive: connections.length - active,
    reconnecting: connections.filter((c) => c.reconnect).length,
    byStatus,
    list: connections.slice(0, 8).map((c) => ({
      key: c.key,
      name: c.pushName ?? (c.phone ? `+${c.phone}` : null),
      phone: c.phone,
      status: c.status,
      active: c.active,
    })),
  }
}

async function logsSummary() {
  if (!logsConfig.enabled) return { enabled: false, errors: 0, warnings: 0 }
  try {
    const { levels } = await activityLog.counts({ from: new Date(Date.now() - DAY_MS) })
    return { enabled: true, errors: levels.error ?? 0, warnings: levels.warn ?? 0 }
  } catch {
    return { enabled: true, errors: null, warnings: null }
  }
}

export async function dashboardData() {
  const [system, connections, totals, queues, aiConnections, logs, postgres, redisHealth, mongo] =
    await Promise.all([
      systemMetrics.snapshot(whatsappConfig.mediaPath),
      connectionsSummary(),
      cache.remember(CACHE_NS, 'totals', TOTALS_TTL_SECONDS, computeTotals),
      queueStats().catch(() => null),
      WhatsappAiSetting.query()
        .count('* as total')
        .first()
        .then((r) => Number(r?.$extras.total ?? 0)),
      logsSummary(),
      check(() => db.rawQuery('SELECT 1')),
      check(() => redis.ping()),
      logsConfig.enabled ? check(() => activityLog.ping()) : Promise.resolve(null),
    ])

  const liveCalls = calls.enabled ? calls.list() : null
  return {
    system,
    connections,
    totals,
    queues,
    calls: {
      enabled: calls.enabled,
      ringing: liveCalls?.ringing.length ?? 0,
      active: liveCalls?.active.length ?? 0,
    },
    ai: { connections: aiConnections, chats: totals.aiChats },
    logs,
    services: { postgres, redis: redisHealth, mongo, openSockets: whatsapp.list().length },
  }
}

export type DashboardData = Awaited<ReturnType<typeof dashboardData>>
