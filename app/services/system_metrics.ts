import os from 'node:os'
import { statfs } from 'node:fs/promises'
import { monitorEventLoopDelay } from 'node:perf_hooks'

/**
 * Métricas do servidor para o painel: CPU, memória e event loop, amostrados
 * a cada 5 s, com os últimos 5 minutos em memória (para as sparklines).
 *
 * - CPU do processo: tempo de CPU do Node dividido pela capacidade da
 *   máquina (todos os núcleos), em %.
 * - CPU do sistema: fração de tempo não ociosa de todos os núcleos, em %.
 * - Event loop: maior atraso e p99 da janela (ms) — travadas aparecem aqui.
 */

const SAMPLE_MS = 5_000
const HISTORY_SIZE = 60

export interface MetricsSample {
  at: string
  processCpu: number
  systemCpu: number
  rss: number
  heapUsed: number
  systemMemoryUsed: number
  loopP99Ms: number
  loopMaxMs: number
}

function cpuTimes() {
  let idle = 0
  let total = 0
  for (const cpu of os.cpus()) {
    const times = cpu.times
    idle += times.idle
    total += times.user + times.nice + times.sys + times.idle + times.irq
  }
  return { idle, total }
}

const round = (value: number, digits = 1) => Number(value.toFixed(digits))
const clampPercent = (value: number) => round(Math.min(Math.max(value, 0), 100))

class SystemMetrics {
  private history: MetricsSample[] = []
  private timer?: NodeJS.Timeout
  private loop = monitorEventLoopDelay({ resolution: 20 })
  private lastProcessCpu = process.cpuUsage()
  private lastAt = performance.now()
  private lastSystem = cpuTimes()

  get running() {
    return this.timer !== undefined
  }

  start() {
    if (this.timer) return
    this.loop.enable()
    this.lastProcessCpu = process.cpuUsage()
    this.lastAt = performance.now()
    this.lastSystem = cpuTimes()
    this.timer = setInterval(() => this.sample(), SAMPLE_MS)
    this.timer.unref()
  }

  stop() {
    clearInterval(this.timer)
    this.timer = undefined
    this.loop.disable()
  }

  private sample() {
    const now = performance.now()
    const elapsedMicros = (now - this.lastAt) * 1000
    const cpu = process.cpuUsage(this.lastProcessCpu)
    const system = cpuTimes()
    const cores = os.availableParallelism()

    const systemTotal = system.total - this.lastSystem.total
    const systemIdle = system.idle - this.lastSystem.idle
    const memory = process.memoryUsage()

    this.history.push({
      at: new Date().toISOString(),
      processCpu: clampPercent(((cpu.user + cpu.system) / (elapsedMicros * cores)) * 100),
      systemCpu: clampPercent(systemTotal > 0 ? (1 - systemIdle / systemTotal) * 100 : 0),
      rss: memory.rss,
      heapUsed: memory.heapUsed,
      systemMemoryUsed: os.totalmem() - os.freemem(),
      loopP99Ms: round(this.loop.percentile(99) / 1e6),
      loopMaxMs: round(this.loop.max / 1e6),
    })
    if (this.history.length > HISTORY_SIZE) this.history.shift()

    this.loop.reset()
    this.lastProcessCpu = process.cpuUsage()
    this.lastAt = now
    this.lastSystem = system
  }

  /** Espaço livre e total do disco onde fica `path` (null se o sistema não informar). */
  private async disk(path: string) {
    try {
      const info = await statfs(path)
      const total = info.blocks * info.bsize
      return total > 0 ? { total, free: info.bavail * info.bsize } : null
    } catch {
      return null
    }
  }

  /** Estado atual, histórico e dados fixos da máquina. */
  async snapshot(diskPath: string) {
    if (!this.history.length) this.sample()
    const memory = process.memoryUsage()
    return {
      current: this.history.at(-1)!,
      history: this.history,
      sampleMs: SAMPLE_MS,
      memory: {
        rss: memory.rss,
        heapUsed: memory.heapUsed,
        heapTotal: memory.heapTotal,
        systemTotal: os.totalmem(),
        systemFree: os.freemem(),
      },
      disk: await this.disk(diskPath),
      cores: os.availableParallelism(),
      cpuModel: os.cpus()[0]?.model?.trim() ?? null,
      platform: `${os.type()} ${os.release()}`,
      node: process.version,
      pid: process.pid,
      processUptimeSeconds: Math.round(process.uptime()),
      systemUptimeSeconds: Math.round(os.uptime()),
    }
  }
}

const systemMetrics = new SystemMetrics()
export default systemMetrics
