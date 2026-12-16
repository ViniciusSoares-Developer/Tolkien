import { open, stat } from 'node:fs/promises'
import logger from '@adonisjs/core/services/logger'
import type { Job } from 'bullmq'
import { DateTime } from 'luxon'
import WhatsappAiSetting from '#models/whatsapp_ai_setting'
import WhatsappCall from '#models/whatsapp_call'
import WhatsappSession from '#models/whatsapp_session'
import {
  AiError,
  analyzeCallTranscript,
  transcribeAudio,
  type TranscriptSegment,
} from './ai_client.js'
import { RECORDING_SAMPLE_RATE, recordingAbsolutePath } from './call_recorder.js'
import WhatsappError from './whatsapp_error.js'
import { pubsub } from './whatsapp_pubsub.js'
import { resolveNames } from './whatsapp_queries.js'
import { enqueueCallAnalysis, type CallAnalysisJob } from './whatsapp_queue.js'
import { realtime } from './whatsapp_realtime.js'

/**
 * Análise das ligações gravadas, rodando na fila `whatsapp-call-analysis`:
 *  1. separa os dois canais do WAV (esquerdo = você, direito = contato);
 *  2. transcreve cada canal em trechos de até 10 min (limite de 25 MB das APIs);
 *  3. junta as falas por horário num diálogo ("Você:" / "Contato:");
 *  4. pede à IA configurada o resumo e a análise.
 */

const HEADER_BYTES = 44
const STEREO_FRAME = 4
/** Trechos de 10 min: um WAV mono de 16 kHz dá ~19 MB, abaixo dos 25 MB das APIs. */
const CHUNK_SECONDS = 600
/** Pico abaixo disso = trecho em silêncio (não manda: o Whisper inventa texto no silêncio). */
const SILENCE_PEAK = 400

type Speaker = 'Você' | 'Contato'

interface Line extends TranscriptSegment {
  speaker: Speaker
}

function monoWav(pcm: Buffer) {
  const header = Buffer.alloc(HEADER_BYTES)
  header.write('RIFF', 0, 'ascii')
  header.writeUInt32LE(36 + pcm.length, 4)
  header.write('WAVE', 8, 'ascii')
  header.write('fmt ', 12, 'ascii')
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(RECORDING_SAMPLE_RATE, 24)
  header.writeUInt32LE(RECORDING_SAMPLE_RATE * 2, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36, 'ascii')
  header.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([header, pcm])
}

/** Separa um trecho estéreo nos dois canais e mede o pico de cada um. */
function splitChannels(stereo: Buffer) {
  const samples = Math.floor(stereo.length / STEREO_FRAME)
  const left = Buffer.alloc(samples * 2)
  const right = Buffer.alloc(samples * 2)
  let leftPeak = 0
  let rightPeak = 0
  for (let i = 0; i < samples; i++) {
    const l = stereo.readInt16LE(i * STEREO_FRAME)
    const r = stereo.readInt16LE(i * STEREO_FRAME + 2)
    left.writeInt16LE(l, i * 2)
    right.writeInt16LE(r, i * 2)
    leftPeak = Math.max(leftPeak, Math.abs(l))
    rightPeak = Math.max(rightPeak, Math.abs(r))
  }
  return { left, right, leftPeak, rightPeak }
}

function clock(seconds: number) {
  const total = Math.max(0, Math.floor(seconds))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/** Junta falas seguidas do mesmo lado e formata "[mm:ss] Quem: texto". */
function formatDialogue(lines: Line[]) {
  lines.sort((a, b) => a.start - b.start)
  const merged: Line[] = []
  for (const line of lines) {
    const last = merged.at(-1)
    if (last && last.speaker === line.speaker && line.start - last.end < 2) {
      last.text = `${last.text} ${line.text}`
      last.end = line.end
    } else {
      merged.push({ ...line })
    }
  }
  return merged.map((l) => `[${clock(l.start)}] ${l.speaker}: ${l.text}`).join('\n')
}

/** Transcreve a gravação inteira, canal por canal, em trechos. */
export async function transcribeRecording(
  settings: WhatsappAiSetting,
  path: string,
  callId: string
) {
  const { size } = await stat(path)
  const dataBytes = Math.max(0, size - HEADER_BYTES)
  const chunkBytes = CHUNK_SECONDS * RECORDING_SAMPLE_RATE * STEREO_FRAME
  const file = await open(path, 'r')
  const lines: Line[] = []

  try {
    for (let offset = 0, index = 0; offset < dataBytes; offset += chunkBytes, index++) {
      const length = Math.min(chunkBytes, dataBytes - offset)
      const stereo = Buffer.alloc(length)
      await file.read(stereo, 0, length, HEADER_BYTES + offset)
      const { left, right, leftPeak, rightPeak } = splitChannels(stereo)
      const startSeconds = offset / (RECORDING_SAMPLE_RATE * STEREO_FRAME)

      const sides: [Speaker, Buffer, number][] = [
        ['Você', left, leftPeak],
        ['Contato', right, rightPeak],
      ]
      for (const [speaker, pcm, peak] of sides) {
        if (peak < SILENCE_PEAK) continue
        const name = `${callId}-${speaker === 'Você' ? 'local' : 'remoto'}-${index}.wav`
        const segments = await transcribeAudio(settings, monoWav(pcm), name)
        for (const segment of segments) {
          lines.push({
            speaker,
            text: segment.text,
            start: startSeconds + segment.start,
            end: startSeconds + segment.end,
          })
        }
      }
    }
  } finally {
    await file.close()
  }
  return formatDialogue(lines)
}

async function updateCall(call: WhatsappCall, patch: Partial<WhatsappCall>) {
  await call.merge(patch).save()
  realtime.chatsChanged(call.sessionKey)
}

/**
 * Marca a ligação como "na fila" e cria o job de análise. Usado ao salvar a
 * gravação (flag ligada) e pelo botão "Analisar" da tela (`fresh` refaz a transcrição).
 */
export async function requestCallAnalysis(
  sessionKey: string,
  callId: string,
  options: { fresh?: boolean } = {}
) {
  const call = await WhatsappCall.query()
    .where('session_key', sessionKey)
    .where('call_id', callId)
    .first()
  if (!call) {
    throw new WhatsappError('Ligação não encontrada', { status: 404, code: 'call_not_found' })
  }
  if (call.recordingStatus !== 'saved' || !call.recordingPath) {
    throw WhatsappError.invalid('Esta ligação não tem gravação salva')
  }
  if (!(await WhatsappAiSetting.findForSession(sessionKey))) {
    throw WhatsappError.invalid('Configure o provedor de IA da conexão antes de analisar')
  }
  await updateCall(call, {
    analysisStatus: 'pending',
    analysisError: null,
    // Nova análise do zero: a transcrição é refeita (o modelo pode ter mudado).
    ...(options.fresh ? { transcript: null, analysis: null, analyzedAt: null } : {}),
  })
  await enqueueCallAnalysis({ sessionKey, callId })
}

/** Job da fila `whatsapp-call-analysis`. */
export async function runCallAnalysis(job: Job<CallAnalysisJob>) {
  const { sessionKey, callId } = job.data
  const call = await WhatsappCall.query()
    .where('session_key', sessionKey)
    .where('call_id', callId)
    .first()
  if (!call || call.recordingStatus !== 'saved' || !call.recordingPath) return
  if (!(await WhatsappSession.findByKey(sessionKey))) return

  const lastAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1)
  try {
    const settings = await WhatsappAiSetting.findForSession(sessionKey)
    if (!settings) throw new AiError('Configure o provedor de IA da conexão')

    await updateCall(call, { analysisStatus: 'processing', analysisError: null })

    // Numa nova tentativa a transcrição já salva é reaproveitada.
    let transcript = call.transcript
    if (!transcript) {
      transcript = await transcribeRecording(
        settings,
        recordingAbsolutePath(call.recordingPath),
        callId
      )
      await updateCall(call, { transcript: transcript || '' })
    }

    const peerJid = call.direction === 'outgoing' ? call.chatJid : call.fromJid
    const names = await resolveNames(sessionKey, [peerJid])
    const analysis = transcript
      ? await analyzeCallTranscript(settings, transcript, {
          peer: names.get(peerJid) ?? peerJid,
          direction: call.direction,
          durationSeconds: call.recordingDurationSeconds,
        })
      : 'Nenhuma fala reconhecida na gravação.'

    await updateCall(call, {
      analysis,
      analysisStatus: 'done',
      analysisError: null,
      analyzedAt: DateTime.now(),
    })
    pubsub.publish(sessionKey, 'call.analyzed', {
      id: callId,
      peer: peerJid,
      transcript,
      analysis,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    // Erro de configuração não melhora tentando de novo; rede e 5xx, sim.
    const retry = !lastAttempt && !(error instanceof AiError && !error.retryable)
    logger.warn({ err: error, sessionKey, callId, retry }, 'whatsapp ligações: análise falhou')
    await updateCall(call, {
      analysisStatus: retry ? 'pending' : 'failed',
      analysisError: message.slice(0, 2000),
    })
    if (retry) throw error
  }
}
