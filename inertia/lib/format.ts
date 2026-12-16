/** Number, percentage and duration formatting in the interface language. */
import { locale } from '~/i18n'

const cache = new Map<string, Intl.NumberFormat>()
function numberFormat(key: string, options: Intl.NumberFormatOptions) {
  const id = `${locale.value}:${key}`
  let format = cache.get(id)
  if (!format) {
    format = new Intl.NumberFormat(locale.value, options)
    cache.set(id, format)
  }
  return format
}

/** Counts: in full under 10,000, compact above (12.9K / 1.2M). */
export function formatCount(value: number | null | undefined) {
  if (value === null || value === undefined) return '—'
  return Math.abs(value) < 10_000
    ? numberFormat('int', { maximumFractionDigits: 0 }).format(value)
    : numberFormat('compact', { notation: 'compact', maximumFractionDigits: 1 }).format(value)
}

/** A percentage already in 0–100 (e.g. 42.5 → "42.5%"). */
export function formatPercent(value: number) {
  return numberFormat('percent', { style: 'percent', maximumFractionDigits: 1 }).format(value / 100)
}

/** Milliseconds with one decimal under 10 ms ("3.2 ms", "48 ms"). */
export function formatMs(value: number) {
  return `${numberFormat(value < 10 ? 'ms1' : 'ms0', { maximumFractionDigits: value < 10 ? 1 : 0 }).format(value)} ms`
}

const hourFormats = new Map<string, Intl.DateTimeFormat>()

/** Hour of the day without seconds ("19:00"). */
export function formatHour(iso: string) {
  let format = hourFormats.get(locale.value)
  if (!format) {
    format = new Intl.DateTimeFormat(locale.value, { hour: '2-digit', minute: '2-digit' })
    hourFormats.set(locale.value, format)
  }
  return format.format(new Date(iso))
}

/** Duration in its two largest units ("3d 4h", "12min"). */
export function formatDuration(totalSeconds: number) {
  const parts: [number, 'day' | 'hour' | 'minute' | 'second'][] = [
    [Math.floor(totalSeconds / 86_400), 'day'],
    [Math.floor((totalSeconds % 86_400) / 3_600), 'hour'],
    [Math.floor((totalSeconds % 3_600) / 60), 'minute'],
    [Math.floor(totalSeconds % 60), 'second'],
  ]
  const first = parts.findIndex(([n]) => n > 0)
  if (first === -1) return formatUnit(0, 'second')
  return parts
    .slice(first, first + 2)
    .filter(([n], index) => index === 0 || n > 0)
    .map(([n, unit]) => formatUnit(n, unit))
    .join(' ')
}

function formatUnit(value: number, unit: 'day' | 'hour' | 'minute' | 'second') {
  return numberFormat(`unit:${unit}`, { style: 'unit', unit, unitDisplay: 'narrow' }).format(value)
}
