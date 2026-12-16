import vine from '@vinejs/vine'
import { LOG_CATEGORIES, LOG_LEVELS } from '#services/logs/activity_log'

export const LOG_PERIODS = ['1h', '24h', '7d', '30d', 'all', 'custom'] as const
export type LogPeriod = (typeof LOG_PERIODS)[number]

/** Filtros da tela de logs (query string). Listas vêm separadas por vírgula. */
export const logsQueryValidator = vine.create({
  category: vine.string().trim().maxLength(200).optional(),
  level: vine.string().trim().maxLength(100).optional(),
  session: vine.string().trim().maxLength(64).optional(),
  q: vine.string().trim().maxLength(200).optional(),
  period: vine.enum(LOG_PERIODS).optional(),
  from: vine.date({ formats: { utc: true } }).optional(),
  to: vine.date({ formats: { utc: true } }).optional(),
  before: vine.string().trim().fixedLength(24).optional(),
})

/** "a,b,c" → só os valores conhecidos. */
export function parseList<T extends string>(raw: string | undefined, allowed: readonly T[]) {
  if (!raw) return []
  const known = new Set<string>(allowed)
  return [...new Set(raw.split(','))].filter((v): v is T => known.has(v))
}

export { LOG_CATEGORIES, LOG_LEVELS }
