import { WhatsappCallSchema } from '#database/schema'
import { column } from '@adonisjs/lucid/orm'
import { compose } from '@adonisjs/core/helpers'
import { withSession } from '#models/mixins/with_session'
import type { RecordingVideo } from '#services/whatsapp/call_recorder'

export type WhatsappCallStatus =
  | 'offer'
  | 'ringing'
  | 'preaccept'
  | 'accept'
  | 'reject'
  | 'timeout'
  | 'terminate'
  | 'transport'
  | 'relaylatency'

export type WhatsappCallDirection = 'incoming' | 'outgoing'
export type CallRecordingStatus = 'recording' | 'saved' | 'failed'
export type CallAnalysisStatus = 'pending' | 'processing' | 'done' | 'failed'

/** Chamada de voz ou vídeo recebida/feita. */
export default class WhatsappCall extends compose(WhatsappCallSchema, withSession) {
  static table = 'whatsapp_calls'

  declare status: WhatsappCallStatus
  declare direction: WhatsappCallDirection
  declare recordingStatus: CallRecordingStatus | null
  declare analysisStatus: CallAnalysisStatus | null

  /** bigint: o driver devolve string. */
  @column({ consume: (value: unknown) => (value === null ? null : Number(value)) })
  declare recordingSize: number | null

  /** jsonb: MP4 de cada lado em ligações com vídeo. */
  @column({
    prepare: (value: RecordingVideo | null) => (value ? JSON.stringify(value) : null),
    consume: (value: unknown) =>
      (typeof value === 'string' ? JSON.parse(value) : (value ?? null)) as RecordingVideo | null,
  })
  declare recordingVideo: RecordingVideo | null

  get isMissed() {
    return this.status === 'timeout' || this.status === 'reject'
  }

  /** Duração em segundos, quando a chamada foi atendida e encerrada. */
  get durationSeconds() {
    if (!this.acceptedAt || !this.endedAt) return null
    return Math.max(0, Math.round(this.endedAt.diff(this.acceptedAt, 'seconds').seconds))
  }
}
