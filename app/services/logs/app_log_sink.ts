/**
 * Ponte entre o logger da aplicação (pino) e o log geral no MongoDB.
 *
 * `config/logger.ts` chama `forwardAppLog` em todo log (hook `logMethod`);
 * o serviço de log registra o destino com `setAppLogSink` ao iniciar. Este
 * módulo não importa nada da aplicação para poder ser usado pela config.
 */
export interface AppLogEntry {
  /** Nível numérico do pino (20 debug, 30 info, 40 warn, 50 error, 60 fatal). */
  level: number
  message: string
  object?: Record<string, unknown>
  bindings: Record<string, unknown>
}

type Sink = (entry: AppLogEntry) => void

let sink: Sink | undefined
/** Evita laço se o próprio destino logar algo. */
let forwarding = false

export function setAppLogSink(next: Sink | undefined) {
  sink = next
}

export function forwardAppLog(level: number, args: unknown[], bindings: Record<string, unknown>) {
  if (!sink || forwarding) return
  forwarding = true
  try {
    const [first, ...rest] = args
    let object: Record<string, unknown> | undefined
    let message = ''
    if (first instanceof Error) {
      object = { err: first }
      message = typeof rest[0] === 'string' ? rest[0] : first.message
    } else if (first && typeof first === 'object') {
      object = first as Record<string, unknown>
      message = typeof rest[0] === 'string' ? rest[0] : String(object.msg ?? '')
    } else {
      message = String(first ?? '')
    }
    sink({ level, message, object, bindings })
  } catch {
    // nunca atrapalha o log normal
  } finally {
    forwarding = false
  }
}
