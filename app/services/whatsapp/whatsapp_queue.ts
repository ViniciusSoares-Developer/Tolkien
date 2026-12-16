import env from '#start/env'
import logger from '@adonisjs/core/services/logger'
import { Queue, Worker, type ConnectionOptions, type Job } from 'bullmq'
import whatsappConfig from '#config/whatsapp'

/**
 * Filas no Redis (BullMQ) para o trabalho pesado do WhatsApp:
 *  - history: gravação dos lotes de histórico (podem ter milhares de mensagens);
 *  - media: download das mídias para o disco, com novas tentativas;
 *  - ai: respostas automáticas da IA nos chats com "Utilização de IA";
 *  - call-analysis: transcrição e análise das ligações gravadas.
 *
 * Os jobs sobrevivem a reinícios do servidor e falhas são tentadas de novo.
 */
export interface HistoryJob {
  sessionKey: string
  /** Lote do evento `messaging-history.set`, serializado com BufferJSON */
  payload: string
}

export interface MediaJob {
  sessionKey: string
  messageRowId: string
}

export interface AiJob {
  sessionKey: string
  chatJid: string
  /** Mensagem recebida que disparou a resposta */
  messageId: string
}

export interface CallAnalysisJob {
  sessionKey: string
  callId: string
}

const HISTORY_QUEUE = 'whatsapp-history'
const MEDIA_QUEUE = 'whatsapp-media'
const AI_QUEUE = 'whatsapp-ai'
const CALL_ANALYSIS_QUEUE = 'whatsapp-call-analysis'

/** Espera antes de responder: várias mensagens seguidas geram uma resposta só. */
const AI_DEBOUNCE_MS = 4_000

const connection = (): ConnectionOptions => ({
  host: env.get('REDIS_HOST'),
  port: env.get('REDIS_PORT'),
  password: env.get('REDIS_PASSWORD')?.release() || undefined,
  // Exigido pelo BullMQ para workers
  maxRetriesPerRequest: null,
})

let historyQueue: Queue<HistoryJob> | undefined
let mediaQueue: Queue<MediaJob> | undefined
let aiQueue: Queue<AiJob> | undefined
let callAnalysisQueue: Queue<CallAnalysisJob> | undefined
const workers: Worker[] = []

function queues() {
  historyQueue ??= new Queue<HistoryJob>(HISTORY_QUEUE, { connection: connection() })
  mediaQueue ??= new Queue<MediaJob>(MEDIA_QUEUE, { connection: connection() })
  aiQueue ??= new Queue<AiJob>(AI_QUEUE, { connection: connection() })
  callAnalysisQueue ??= new Queue<CallAnalysisJob>(CALL_ANALYSIS_QUEUE, {
    connection: connection(),
  })
  return { historyQueue, mediaQueue, aiQueue, callAnalysisQueue }
}

/** Jobs por estado em cada fila (para o painel). */
export async function queueStats() {
  const all = queues()
  const entries = [
    ['history', all.historyQueue],
    ['media', all.mediaQueue],
    ['ai', all.aiQueue],
    ['callAnalysis', all.callAnalysisQueue],
  ] as const
  return Promise.all(
    entries.map(async ([name, queue]) => {
      const counts = await queue.getJobCounts('waiting', 'active', 'delayed', 'failed')
      return {
        name,
        waiting: counts.waiting ?? 0,
        active: counts.active ?? 0,
        delayed: counts.delayed ?? 0,
        failed: counts.failed ?? 0,
      }
    })
  )
}

export async function enqueueHistory(data: HistoryJob) {
  await queues().historyQueue.add('history', data, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5_000 },
    removeOnComplete: true,
    removeOnFail: 100,
  })
}

export async function enqueueMedia(jobs: MediaJob[]) {
  if (!jobs.length) return
  await queues().mediaQueue.addBulk(
    jobs.map((data) => ({
      name: 'media',
      data,
      opts: {
        // Mesmo id = mesmo job: a mesma mídia nunca é baixada duas vezes em paralelo
        jobId: `${data.sessionKey}-${data.messageRowId}`,
        attempts: 4,
        backoff: { type: 'exponential', delay: 10_000 },
        removeOnComplete: true,
        removeOnFail: 500,
      },
    }))
  )
}

export async function enqueueAi(jobs: AiJob[]) {
  if (!jobs.length) return
  await queues().aiQueue.addBulk(
    jobs.map((data) => ({
      name: 'ai',
      data,
      opts: {
        jobId: `${data.sessionKey}-${data.chatJid}-${data.messageId}`,
        delay: AI_DEBOUNCE_MS,
        attempts: 2,
        backoff: { type: 'fixed', delay: 15_000 },
        removeOnComplete: true,
        removeOnFail: 200,
      },
    }))
  )
}

/** Transcrição + análise de uma gravação (um job por ligação). */
export async function enqueueCallAnalysis(data: CallAnalysisJob) {
  const jobId = `${data.sessionKey}-${data.callId}`
  // Pedido de nova análise: tira o job antigo (concluído ou falho) com o mesmo id.
  await queues()
    .callAnalysisQueue.remove(jobId)
    .catch(() => {})
  await queues().callAnalysisQueue.add('call-analysis', data, {
    jobId,
    attempts: 3,
    backoff: { type: 'exponential', delay: 30_000 },
    removeOnComplete: true,
    removeOnFail: 200,
  })
}

export function startWorkers(handlers: {
  history: (job: Job<HistoryJob>) => Promise<void>
  media: (job: Job<MediaJob>) => Promise<void>
  ai: (job: Job<AiJob>) => Promise<void>
  callAnalysis: (job: Job<CallAnalysisJob>) => Promise<void>
}) {
  if (workers.length) return

  // Histórico em ordem, um lote por vez.
  workers.push(
    new Worker<HistoryJob>(HISTORY_QUEUE, handlers.history, {
      connection: connection(),
      concurrency: 1,
    }),
    new Worker<MediaJob>(MEDIA_QUEUE, handlers.media, {
      connection: connection(),
      concurrency: whatsappConfig.mediaConcurrency,
    }),
    new Worker<AiJob>(AI_QUEUE, handlers.ai, { connection: connection(), concurrency: 4 }),
    // Transcrever é lento e pesado (arquivos grandes): duas ligações por vez.
    new Worker<CallAnalysisJob>(CALL_ANALYSIS_QUEUE, handlers.callAnalysis, {
      connection: connection(),
      concurrency: 2,
      lockDuration: 10 * 60_000,
    })
  )

  for (const worker of workers) {
    worker.on('failed', (job, error) =>
      logger.warn({ err: error, job: job?.id, queue: worker.name }, 'whatsapp queue: job falhou')
    )
    worker.on('error', (error) => logger.error({ err: error }, 'whatsapp queue: erro no worker'))
  }
}

export async function closeQueues() {
  await Promise.all(workers.map((w) => w.close()))
  workers.length = 0
  await Promise.all([
    historyQueue?.close(),
    mediaQueue?.close(),
    aiQueue?.close(),
    callAnalysisQueue?.close(),
  ])
  historyQueue = undefined
  mediaQueue = undefined
  aiQueue = undefined
  callAnalysisQueue = undefined
}
