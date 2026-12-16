import { rm, stat } from 'node:fs/promises'
import type { HttpContext } from '@adonisjs/core/http'
import WhatsappCall from '#models/whatsapp_call'
import { requestCallAnalysis } from '#services/whatsapp/call_analysis'
import { recordingAbsolutePath } from '#services/whatsapp/call_recorder'
import WhatsappError from '#services/whatsapp/whatsapp_error'
import { realtime } from '#services/whatsapp/whatsapp_realtime'
import whatsapp from '#services/whatsapp/whatsapp_service'
import calls from '#services/whatsapp/whatsapp_calls'
import { t } from '#i18n/index'
import {
  answerCallValidator,
  callKeyValidator,
  placeCallValidator,
  recordingFileValidator,
} from '#validators/whatsapp'

async function findCallOrFail(key: string, callId: string) {
  const call = await WhatsappCall.query().where('session_key', key).where('call_id', callId).first()
  if (!call) {
    throw new WhatsappError(t('errors.callNotFound'), { status: 404, code: 'call_not_found' })
  }
  return call
}

/**
 * Ligações de voz e vídeo pela interface. Respostas em JSON: a tela chama
 * estas rotas com fetch e, com o token devolvido, abre o WebSocket da mídia.
 */
export default class WhatsappCallsController {
  /** GET /whatsapp-calls — chamadas tocando e em andamento (todas as conexões). */
  async index() {
    return { enabled: calls.enabled, ...calls.list() }
  }

  /** POST /whatsapp-calls — liga para um contato. */
  async store({ request, response }: HttpContext) {
    const { key, to, video } = await request.validateUsing(placeCallValidator)
    const jid = await whatsapp.resolveRecipient(key, to)
    const session = await calls.place(key, jid, { video })
    return response.created({ callId: session.call.id, token: calls.issueToken(session.call.id) })
  }

  /** POST /whatsapp-calls/:callId/answer */
  async answer({ params, request }: HttpContext) {
    const { key, video } = await request.validateUsing(answerCallValidator)
    const session = await calls.answer(key, String(params.callId), { video })
    return { callId: session.call.id, token: calls.issueToken(session.call.id) }
  }

  /** POST /whatsapp-calls/:callId/reject */
  async reject({ params, request }: HttpContext) {
    const { key } = await request.validateUsing(answerCallValidator)
    await calls.reject(key, String(params.callId))
    return { rejected: true }
  }

  /** POST /whatsapp-calls/:callId/hangup */
  async hangup({ params }: HttpContext) {
    await calls.hangup(String(params.callId))
    return { ended: true }
  }

  /** POST /whatsapp-calls/:callId/join — novo token para voltar a uma chamada em andamento. */
  async join({ params }: HttpContext) {
    const callId = String(params.callId)
    return { callId, token: calls.issueToken(callId) }
  }

  /* -------------------------- Gravação e análise -------------------------- */

  /**
   * GET /whatsapp-calls/:callId/recording?key=&track= — `audio` (WAV, padrão),
   * `peer` ou `local` (MP4 do vídeo de cada lado). `&download=1` baixa.
   */
  async recording({ params, request, response }: HttpContext) {
    const { key, track = 'audio' } = await request.validateUsing(recordingFileValidator, {
      data: request.qs(),
    })
    const call = await findCallOrFail(key, String(params.callId))
    const relative =
      track === 'audio' ? call.recordingPath : (call.recordingVideo?.[track]?.path ?? null)
    if (call.recordingStatus !== 'saved' || !relative) {
      throw new WhatsappError(
        track === 'audio' ? t('errors.recordingNotFound') : t('errors.recordingVideoNotFound'),
        { status: 404, code: 'recording_not_found' }
      )
    }
    const path = recordingAbsolutePath(relative)
    await stat(path).catch(() => {
      throw new WhatsappError(t('errors.recordingFileMissing'), {
        status: 404,
        code: 'recording_not_found',
      })
    })
    response.header('Cache-Control', 'private, no-store')
    const names = {
      audio: t('calls.fileAudio', { id: call.callId }),
      peer: t('calls.filePeer', { id: call.callId }),
      local: t('calls.fileLocal', { id: call.callId }),
    }
    if (request.input('download')) return response.attachment(path, names[track])
    response.header('Content-Type', track === 'audio' ? 'audio/wav' : 'video/mp4')
    return response.download(path)
  }

  /** GET /whatsapp-calls/:callId/analysis?key= — transcrição e análise da IA. */
  async analysis({ params, request }: HttpContext) {
    const { key } = await request.validateUsing(callKeyValidator, { data: request.qs() })
    const call = await findCallOrFail(key, String(params.callId))
    return {
      callId: call.callId,
      recordingStatus: call.recordingStatus,
      recordingDurationSeconds: call.recordingDurationSeconds,
      recordingSize: call.recordingSize,
      recordingVideo: call.recordingVideo,
      analysisStatus: call.analysisStatus,
      analysisError: call.analysisError,
      analyzedAt: call.analyzedAt?.toISO() ?? null,
      transcript: call.transcript,
      analysis: call.analysis,
    }
  }

  /** POST /whatsapp-calls/:callId/analyze — (re)analisa a gravação salva. */
  async analyze({ params, request, response }: HttpContext) {
    const { key } = await request.validateUsing(callKeyValidator)
    await requestCallAnalysis(key, String(params.callId), { fresh: true })
    return response.accepted({ queued: true })
  }

  /** DELETE /whatsapp-calls/:callId/recording — apaga o arquivo, a transcrição e a análise. */
  async destroyRecording({ params, request }: HttpContext) {
    const { key } = await request.validateUsing(callKeyValidator, { data: request.qs() })
    const call = await findCallOrFail(key, String(params.callId))
    if (call.recordingStatus === 'recording') {
      throw WhatsappError.invalid(t('errors.recordingInProgress'))
    }
    const files = [
      call.recordingPath,
      ...Object.values(call.recordingVideo ?? {}).map((video) => video.path),
    ].filter((path): path is string => !!path)
    await Promise.all(files.map((path) => rm(recordingAbsolutePath(path), { force: true })))
    await call
      .merge({
        recordingPath: null,
        recordingVideo: null,
        recordingStatus: null,
        recordingSize: null,
        recordingDurationSeconds: null,
        transcript: null,
        analysis: null,
        analysisStatus: null,
        analysisError: null,
        analyzedAt: null,
      })
      .save()
    realtime.chatsChanged(key)
    return { deleted: true }
  }
}
