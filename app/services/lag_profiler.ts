import { mkdir, writeFile } from 'node:fs/promises'
import { Session } from 'node:inspector/promises'
import { join } from 'node:path'
import { monitorEventLoopDelay } from 'node:perf_hooks'

type Logger = {
  warn: (obj: object, msg: string) => void
  error: (obj: object, msg: string) => void
}

interface ProfileNode {
  id: number
  callFrame: { functionName: string; url: string; lineNumber: number }
  hitCount?: number
  children?: number[]
}
interface Profile {
  nodes: ProfileNode[]
  samples?: number[]
  timeDeltas?: number[]
  startTime: number
  endTime: number
}

/**
 * Vigia do event loop. Mede a maior travada a cada janela; com `profile`
 * ligado, grava um perfil de CPU por janela e, se ela teve travada, salva o
 * `.cpuprofile` (abre no DevTools do Chrome → Performance) e loga as
 * funções que mais gastaram CPU.
 */
export function watchEventLoop(
  logger: Logger,
  { warnMs = 1_000, windowMs = 5_000, profile = false, dir = 'tmp/profiles' } = {}
) {
  const histogram = monitorEventLoopDelay({ resolution: 50 })
  histogram.enable()

  let session: Session | undefined
  let stopped = false

  const start = async () => {
    if (!profile) return
    session = new Session()
    session.connect()
    await session.post('Profiler.enable')
    await session.post('Profiler.setSamplingInterval', { interval: 1_000 })
    await session.post('Profiler.start')
  }

  const tick = async () => {
    const maxMs = Math.round(histogram.max / 1e6)
    histogram.reset()
    const blocked = maxMs >= warnMs

    if (!session) {
      if (blocked) logger.warn({ maxMs }, 'event loop travado')
      return
    }

    const { profile: cpu } = (await session.post('Profiler.stop')) as { profile: Profile }
    if (!stopped) await session.post('Profiler.start')
    if (!blocked) return

    const file = join(dir, `lag-${new Date().toISOString().replace(/[:.]/g, '-')}.cpuprofile`)
    await mkdir(dir, { recursive: true })
    await writeFile(file, JSON.stringify(cpu))
    logger.warn({ maxMs, file, top: summarize(cpu) }, 'event loop travado: perfil de CPU salvo')
  }

  let timer: NodeJS.Timeout | undefined
  start()
    .catch((error) => logger.error({ err: error }, 'lag profiler: falha ao iniciar'))
    .finally(() => {
      timer = setInterval(() => {
        tick().catch((error) => logger.error({ err: error }, 'lag profiler: falha'))
      }, windowMs)
      timer.unref()
    })

  return () => {
    stopped = true
    clearInterval(timer)
    histogram.disable()
    session?.disconnect()
  }
}

/** Funções com mais tempo próprio e trechos do app com mais tempo total (ms). */
function summarize(cpu: Profile) {
  const byId = new Map(cpu.nodes.map((n) => [n.id, n]))
  const parent = new Map<number, number>()
  for (const n of cpu.nodes) for (const c of n.children ?? []) parent.set(c, n.id)

  // Tempo de cada amostra atribuído ao nó amostrado.
  const selfMs = new Map<number, number>()
  const samples = cpu.samples ?? []
  const deltas = cpu.timeDeltas ?? []
  for (const [i, sample] of samples.entries()) {
    const ms = (deltas[i + 1] ?? deltas[i] ?? 0) / 1000
    selfMs.set(sample, (selfMs.get(sample) ?? 0) + ms)
  }

  const label = (n: ProfileNode) => {
    const url = n.callFrame.url.replace(/^file:\/\/\/?/, '').replace(/.*Tolkien[\\/]/, '')
    return `${n.callFrame.functionName || '(anônima)'} ${url}:${n.callFrame.lineNumber + 1}`
  }

  const self = new Map<string, number>()
  const appTotal = new Map<string, number>()
  for (const [id, ms] of selfMs) {
    const node = byId.get(id)!
    self.set(label(node), (self.get(label(node)) ?? 0) + ms)
    // Soma no total de cada frame do app na pilha (uma vez por frame).
    const seen = new Set<string>()
    for (let cur: number | undefined = id; cur !== undefined; cur = parent.get(cur)) {
      const n = byId.get(cur)!
      if (!/[\\/](app|providers|start|config)[\\/]/.test(n.callFrame.url)) continue
      const key = label(n)
      if (seen.has(key)) continue
      seen.add(key)
      appTotal.set(key, (appTotal.get(key) ?? 0) + ms)
    }
  }

  const top = (m: Map<string, number>, n: number) =>
    [...m]
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([k, ms]) => `${Math.round(ms)}ms ${k}`)

  return { self: top(self, 12), app: top(appTotal, 10) }
}
