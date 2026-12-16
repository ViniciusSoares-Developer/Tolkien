import { randomBytes } from 'node:crypto'
import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import { jidNormalizedUser, type WASocket } from 'baileys'
import {
  AudioPlayer,
  CallStatus,
  FRAME_SAMPLES,
  NalUnitType,
  VideoPlayer,
  createCallManager,
  joinNalUnits,
  nalType,
  splitNalUnits,
  type Call,
  type CallManager,
  type CallState,
  type IncomingCall,
} from 'baileys-voip'
import { WebSocket } from 'ws'
import whatsappConfig from '#config/whatsapp'
import WhatsappSession from '#models/whatsapp_session'
import { CallRecorder } from './call_recorder.js'
import type { VideoSide } from './call_video_recorder.js'
import WhatsappError from './whatsapp_error.js'
import { pubsub } from './whatsapp_pubsub.js'
import { realtime } from './whatsapp_realtime.js'

/**
 * Ligações de voz e vídeo feitas e atendidas pela interface.
 *
 * O servidor é quem participa da chamada (baileys-voip, um `CallManager` por
 * socket do WhatsApp). O navegador só captura e reproduz a mídia, trocada
 * por um WebSocket próprio da chamada (`/whatsapp-calls/ws` na interface,
 * `/api/v1/calls/ws` na API; o protocolo é o mesmo):
 *
 *  - áudio: PCM s16le, mono, 16 kHz, um quadro de 60 ms (960 amostras) por
 *    mensagem, nos dois sentidos. Entra direto no motor da chamada, sem
 *    buffer nem relógio do servidor, então a latência não acumula;
 *  - vídeo: H.264 Constrained Baseline em Annex-B, uma imagem por mensagem.
 *    O navegador codifica e decodifica com WebCodecs, então não há FFmpeg.
 *
 * Formato das mensagens binárias:
 *   [0] tipo: 1 = áudio, 2 = vídeo
 *   áudio: [1..] 1920 bytes de PCM
 *   vídeo: [1] flags (bit 0 = keyframe), [2..5] timestamp 90 kHz (uint32 BE),
 *          [6] rotação em quartos de volta, [7..] Annex-B
 * Mensagens de texto são JSON de controle (mute, câmera, desligar...).
 *
 * As chamadas vivem na memória deste processo: a trava da sessão no Redis
 * já garante que só uma instância tem o socket de cada conexão.
 */

const AUDIO = 1
const VIDEO = 2
const PCM_FRAME_BYTES = FRAME_SAMPLES * 2
const VIDEO_HEADER = 7
const AUDIO_HEADER = Buffer.from([AUDIO])
/** Quadros por segundo do vídeo que o navegador envia. */
export const CALL_VIDEO_FPS = 15
/** Acima disso o navegador não está dando conta: descartamos em vez de acumular atraso. */
const MAX_AUDIO_BACKLOG = 256 * 1024
const MAX_VIDEO_BACKLOG = 2 * 1024 * 1024
const KEYFRAME_REQUEST_INTERVAL_MS = 1_000

type Direction = 'incoming' | 'outgoing'

/** Destino de quadros de áudio dentro de uma chamada (interno da baileys-voip). */
interface FrameSink {
  ready(): boolean
  writeFrame(frame: Int16Array): void
}

/** Destino de imagens de vídeo dentro de uma chamada (interno da baileys-voip). */
interface VideoFrameSink {
  ready(): boolean
  writeVideoFrame(frame: {
    data: Buffer
    keyframe: boolean
    timestamp: number
    duration: number
  }): void
}

/**
 * Player de áudio "ao vivo": em vez de tocar um arquivo no relógio de 60 ms
 * da biblioteca, entrega cada quadro que chega do navegador direto à chamada.
 */
class LiveAudioPlayer extends AudioPlayer {
  private targets = new Set<FrameSink>()

  override subscribe(sink: FrameSink) {
    this.targets.add(sink)
  }

  override unsubscribe(sink: FrameSink) {
    this.targets.delete(sink)
  }

  push(frame: Int16Array) {
    for (const sink of this.targets) if (sink.ready()) sink.writeFrame(frame)
  }
}

/**
 * Player de vídeo "ao vivo": repassa as imagens H.264 que o navegador já
 * codificou. Pedidos de keyframe do motor viram um aviso para o navegador.
 */
class LiveVideoPlayer extends VideoPlayer {
  private targets = new Set<VideoFrameSink>()
  /** Último SPS/PPS visto, repetido em keyframes que vierem sem eles. */
  private parameterSets: Buffer[] = []

  constructor(private onKeyframeRequest: () => void) {
    super()
  }

  override subscribe(sink: VideoFrameSink) {
    this.targets.add(sink)
  }

  override unsubscribe(sink: VideoFrameSink) {
    this.targets.delete(sink)
  }

  override requestKeyframe() {
    this.onKeyframeRequest()
    return true
  }

  push(annexB: Uint8Array, timestamp: number) {
    const nals = splitNalUnits(annexB).filter(
      (nal) => nalType(nal) !== NalUnitType.AccessUnitDelimiter
    )
    if (!nals.length) return
    const types = nals.map(nalType)
    const keyframe = types.includes(NalUnitType.Idr)

    if (types.includes(NalUnitType.Sps)) {
      this.parameterSets = nals.filter((nal) =>
        [NalUnitType.Sps, NalUnitType.Pps].includes(nalType(nal))
      )
    }
    const units =
      keyframe && !types.includes(NalUnitType.Sps) && this.parameterSets.length
        ? [...this.parameterSets, ...nals]
        : nals

    const frame = {
      // A chamada exige start codes de 4 bytes; o navegador pode mandar de 3.
      data: joinNalUnits(units),
      keyframe,
      timestamp: timestamp >>> 0,
      duration: Math.round(90_000 / CALL_VIDEO_FPS),
    }
    for (const sink of this.targets) if (sink.ready()) sink.writeVideoFrame(frame)
  }
}

interface CallSession {
  key: string
  call: Call
  direction: Direction
  peerJid: string
  peerName: string
  callerPn: string | null
  isVideo: boolean
  isGroup: boolean
  startedAt: Date
  activeAt: Date | null
  audio: LiveAudioPlayer
  video: LiveVideoPlayer
  muted: boolean
  /** Já ligamos o vídeo alguma vez (a próxima vez é "retomar"). */
  videoUsed: boolean
  socket?: WebSocket
  /** O navegador já recebeu um keyframe do vídeo do outro lado. */
  remoteVideoStarted: boolean
  lastKeyframeRequest: number
  orphanTimer?: NodeJS.Timeout
  ended: boolean
  /** Gravação em disco (flag "Gravar ligações" da conexão). */
  recorder?: CallRecorder
  /** Abertura do arquivo em andamento. */
  recorderOpening?: Promise<void>
  /** Último pedido de keyframe para começar o MP4 de cada lado. */
  recordKeyframeAt: Record<VideoSide, number>
}

interface RingingCall {
  key: string
  offer: IncomingCall
  peerJid: string
  peerName: string
  callerPn: string | null
  at: Date
  timer: NodeJS.Timeout
}

/** Chamada no formato das telas. */
export interface CallInfo {
  id: string
  key: string
  direction: Direction
  peerJid: string
  peerName: string
  isVideo: boolean
  isGroup: boolean
  status: CallStatus
  sendingVideo: boolean
  /** A ligação está sendo gravada em disco. */
  recording: boolean
  muted: boolean
  startedAt: string
  activeAt: string | null
  /** Há um navegador ligado à chamada agora. */
  attached: boolean
}

export interface RingingInfo {
  id: string
  key: string
  peerJid: string
  peerName: string
  isVideo: boolean
  isGroup: boolean
  at: string
}

type ControlMessage =
  | { type: 'mute'; muted: boolean }
  | { type: 'camera'; on: boolean }
  | { type: 'accept-video' }
  | { type: 'keyframe' }
  | { type: 'hangup' }

const phoneOf = (jid: string | null | undefined) => (jid ? jid.split('@')[0].split(':')[0] : '')

async function displayName(key: string, jids: (string | null | undefined)[], fallback?: string) {
  // Import tardio: as consultas importam o serviço do WhatsApp, que importa este arquivo.
  const { resolveNames } = await import('./whatsapp_queries.js')
  const names = await resolveNames(key, jids)
  const first = jids.find(Boolean)
  return (first && names.get(first)) || fallback || `+${phoneOf(first)}`
}

function callNotFound() {
  return new WhatsappError('Chamada não encontrada ou já encerrada', {
    status: 404,
    code: 'call_not_found',
  })
}

export class WhatsappCalls {
  private managers = new Map<string, { manager: CallManager; socket: WASocket }>()
  private sessions = new Map<string, CallSession>()
  /** Gravações sendo fechadas (o shutdown espera). */
  private finalizing = new Set<Promise<void>>()
  private ringing = new Map<string, RingingCall>()
  private tokens = new Map<string, { callId: string; expiresAt: number }>()

  get enabled() {
    return whatsappConfig.calls.enabled
  }

  /* ------------------------------ Por conexão ------------------------------ */

  /** Liga o gerenciador de chamadas a um socket novo (um por socket). */
  attach(key: string, socket: WASocket) {
    if (!this.enabled) return
    this.detach(key)

    let manager: CallManager
    try {
      manager = createCallManager(socket)
    } catch (error) {
      logger.warn({ err: error, key }, 'whatsapp ligações: não foi possível iniciar o motor')
      return
    }

    // A biblioteca não espera estes listeners: todo erro precisa ser tratado aqui.
    manager.on('incoming', (offer: IncomingCall) => {
      this.onIncoming(key, offer).catch((error) =>
        logger.warn({ err: error, key }, 'whatsapp ligações: falha ao receber chamada')
      )
    })
    manager.on('missed', (callId: string) => this.dropRinging(callId))
    manager.on('endedElsewhere', (callId: string) => this.dropRinging(callId))
    manager.on('error', (error: Error) =>
      logger.warn({ err: error, key }, 'whatsapp ligações: erro no motor')
    )
    this.managers.set(key, { manager, socket })
  }

  /** Desliga as chamadas da conexão e solta o gerenciador (socket fechado). */
  detach(key: string) {
    const entry = this.managers.get(key)
    if (!entry) return
    this.managers.delete(key)
    for (const [id, ringing] of this.ringing) if (ringing.key === key) this.dropRinging(id)
    entry.manager.destroy().catch(() => {})
  }

  async shutdown() {
    await Promise.allSettled([...this.managers.values()].map(({ manager }) => manager.destroy()))
    this.managers.clear()
    // Chamadas que ainda estavam no ar: encerra e fecha as gravações.
    for (const session of [...this.sessions.values()]) {
      this.finish(session, { status: CallStatus.Ended } as CallState)
    }
    await Promise.allSettled([...this.finalizing])
  }

  private requireManager(key: string) {
    if (!this.enabled) {
      throw new WhatsappError('Ligações desligadas (WHATSAPP_CALLS_ENABLED=false)', {
        status: 503,
        code: 'calls_disabled',
      })
    }
    const entry = this.managers.get(key)
    if (!entry?.socket.user) throw WhatsappError.connectionNotOpen()
    return entry
  }

  /* ------------------------------- Consulta ------------------------------- */

  list(): { ringing: RingingInfo[]; active: CallInfo[] } {
    return {
      ringing: [...this.ringing.values()].map((r) => ({
        id: r.offer.id,
        key: r.key,
        peerJid: r.peerJid,
        peerName: r.peerName,
        isVideo: r.offer.isVideo,
        isGroup: r.offer.isGroup,
        at: r.at.toISOString(),
      })),
      active: [...this.sessions.values()].map((s) => this.info(s)),
    }
  }

  private info(session: CallSession): CallInfo {
    return {
      id: session.call.id,
      key: session.key,
      direction: session.direction,
      peerJid: session.peerJid,
      peerName: session.peerName,
      isVideo: session.isVideo,
      isGroup: session.isGroup,
      status: session.call.status,
      sendingVideo: session.call.videoEnabled,
      recording: !!session.recorder,
      muted: session.muted,
      startedAt: session.startedAt.toISOString(),
      activeAt: session.activeAt?.toISOString() ?? null,
      attached: session.socket?.readyState === WebSocket.OPEN,
    }
  }

  /* -------------------------------- Ações -------------------------------- */

  /** Liga para `peerJid` (JID de usuário já resolvido). */
  async place(key: string, peerJid: string, { video = false } = {}) {
    const { manager, socket } = this.requireManager(key)
    if (peerJid.endsWith('@g.us')) {
      throw WhatsappError.invalid('Ligações em grupo ainda não são suportadas pela interface')
    }
    const peerName = await displayName(key, [peerJid])
    const call = await manager.place(peerJid, { video, fps: CALL_VIDEO_FPS })
    const session = this.track(key, call, {
      direction: 'outgoing',
      peerJid,
      peerName,
      callerPn: null,
      isVideo: video,
      isGroup: false,
    })

    const now = new Date()
    await db
      .table('whatsapp_calls')
      .insert({
        session_key: key,
        call_id: call.id,
        chat_jid: peerJid,
        from_jid: socket.user?.id ? jidNormalizedUser(socket.user.id) : peerJid,
        is_video: video,
        is_group: false,
        status: 'offer',
        offline: false,
        direction: 'outgoing',
        started_at: now,
        created_at: now,
        updated_at: now,
      })
      .onConflict(['session_key', 'call_id'])
      .merge(['direction', 'from_jid', 'is_video'])
      .catch((error) => logger.warn({ err: error, key }, 'whatsapp ligações: falha ao registrar'))
    realtime.chatsChanged(key)
    return session
  }

  /** Atende uma chamada que está tocando. Vídeo só se a chamada for de vídeo. */
  async answer(key: string, callId: string, { video = false } = {}) {
    this.requireManager(key)
    const ringing = this.ringing.get(callId)
    if (!ringing || ringing.key !== key) throw callNotFound()

    const { offer } = ringing
    const withVideo = video && offer.isVideo && !offer.isGroup
    const call = await offer.accept({ video: withVideo, fps: CALL_VIDEO_FPS })
    this.dropRinging(callId, { silent: true })
    return this.track(key, call, {
      direction: 'incoming',
      peerJid: ringing.peerJid,
      peerName: ringing.peerName,
      callerPn: ringing.callerPn,
      isVideo: offer.isVideo,
      isGroup: offer.isGroup,
    })
  }

  /** Recusa (em todos os aparelhos da conta) uma chamada que está tocando. */
  async reject(key: string, callId: string) {
    this.requireManager(key)
    const ringing = this.ringing.get(callId)
    if (!ringing || ringing.key !== key) throw callNotFound()
    await ringing.offer.reject()
    this.dropRinging(callId)
  }

  /** Chamada em andamento; com `key`, só se for dessa conexão. */
  private requireSession(callId: string, key?: string) {
    const session = this.sessions.get(callId)
    if (!session || (key !== undefined && session.key !== key)) throw callNotFound()
    return session
  }

  /** Chamada em andamento no formato das telas e da API. */
  get(callId: string, key?: string): CallInfo {
    return this.info(this.requireSession(callId, key))
  }

  async hangup(callId: string, key?: string) {
    await this.requireSession(callId, key).call.hangup()
  }

  /** Token de uso único para o navegador (ou cliente da API) abrir o WebSocket da chamada. */
  issueToken(callId: string, key?: string) {
    this.requireSession(callId, key)
    const now = Date.now()
    for (const [token, entry] of this.tokens) if (entry.expiresAt < now) this.tokens.delete(token)
    const token = randomBytes(24).toString('base64url')
    this.tokens.set(token, { callId, expiresAt: now + whatsappConfig.calls.tokenTtlMs })
    return token
  }

  /* ------------------------------ Recebidas ------------------------------ */

  private async onIncoming(key: string, offer: IncomingCall) {
    const peerJid = jidNormalizedUser(offer.caller)
    const callerPn = offer.callerPn ? jidNormalizedUser(offer.callerPn) : null
    const peerName = await displayName(key, [peerJid, callerPn], offer.name)

    const timer = setTimeout(
      () => this.dropRinging(offer.id),
      whatsappConfig.calls.ringingTimeoutMs
    )
    timer.unref()
    this.ringing.set(offer.id, { key, offer, peerJid, peerName, callerPn, at: new Date(), timer })

    realtime.callsChanged()
    pubsub.publish(key, 'call.incoming', {
      id: offer.id,
      from: peerJid,
      callerPn,
      name: peerName,
      isVideo: offer.isVideo,
      isGroup: offer.isGroup,
      groupJid: offer.groupJid ?? null,
    })
  }

  private dropRinging(callId: string, { silent = false } = {}) {
    const ringing = this.ringing.get(callId)
    if (!ringing) return
    clearTimeout(ringing.timer)
    this.ringing.delete(callId)
    if (ringing.callerPn) {
      void this.updateRow(ringing.key, callId, { caller_pn: ringing.callerPn })
    }
    if (!silent) realtime.callsChanged()
  }

  /* --------------------------- Chamada em curso --------------------------- */

  private track(
    key: string,
    call: Call,
    meta: Pick<
      CallSession,
      'direction' | 'peerJid' | 'peerName' | 'callerPn' | 'isVideo' | 'isGroup'
    >
  ) {
    const session: CallSession = {
      key,
      call,
      ...meta,
      startedAt: new Date(),
      activeAt: null,
      audio: new LiveAudioPlayer(),
      video: new LiveVideoPlayer(() => this.sendJson(session, { type: 'keyframe' })),
      muted: false,
      videoUsed: meta.isVideo,
      remoteVideoStarted: false,
      lastKeyframeRequest: 0,
      ended: false,
      recordKeyframeAt: { peer: 0, local: 0 },
    }
    this.sessions.set(call.id, session)

    call.subscribe(session.audio)
    call.subscribe(session.video)

    call.receiver.subscribe().on('data', (chunk: Buffer) => {
      session.recorder?.pushRemote(chunk)
      this.sendAudio(session, chunk)
    })
    call.videoReceiver.on('frame', (frame) => {
      this.recordVideo(session, 'peer', frame.data, frame.orientation)
      this.sendVideo(session, frame)
    })

    call.on('stateChange', (_previous: CallState, next: CallState) => this.onState(session, next))
    call.on('videoUpgradeRequest', () => this.sendJson(session, { type: 'video-upgrade-request' }))
    call.on('peerVideo', (state: string) => {
      if (state !== 'enabled') session.remoteVideoStarted = false
      this.sendJson(session, { type: 'peer-video', state })
    })
    call.on('error', (error: Error) =>
      logger.warn({ err: error, key, callId: call.id }, 'whatsapp ligações: erro na chamada')
    )

    // Dá tempo para o navegador conectar; sem ele a chamada é encerrada.
    this.scheduleOrphan(session)
    realtime.callsChanged()
    return session
  }

  private onState(session: CallSession, state: CallState) {
    if (state.status === CallStatus.Active && !session.activeAt) {
      session.activeAt = new Date()
      void this.updateRow(session.key, session.call.id, {
        status: 'accept',
        accepted_at: db.raw('COALESCE(accepted_at, ?)', [session.activeAt]),
      })
      // O vídeo do outro lado começa num keyframe.
      if (session.socket) session.call.requestKeyframe()
      session.recorderOpening = this.startRecording(session)
    }

    if (state.status === CallStatus.Ended) {
      this.finish(session, state)
      return
    }

    this.sendJson(session, { type: 'call', call: this.info(session) })
    pubsub.publish(session.key, 'call.state', {
      id: session.call.id,
      status: state.status,
      direction: session.direction,
      peer: session.peerJid,
    })
    realtime.callsChanged()
  }

  private finish(session: CallSession, state: CallState) {
    if (session.ended) return
    session.ended = true
    clearTimeout(session.orphanTimer)
    this.sessions.delete(session.call.id)

    const reason = state.endReason?.by ?? 'local'
    const detail =
      state.endReason && 'reason' in state.endReason ? (state.endReason.reason ?? null) : null
    const now = new Date()
    const durationSeconds = session.activeAt
      ? Math.round((now.getTime() - session.activeAt.getTime()) / 1000)
      : null

    void this.updateRow(session.key, session.call.id, {
      status: session.activeAt ? 'terminate' : reason === 'peer' ? 'reject' : 'terminate',
      ended_at: db.raw('COALESCE(ended_at, ?)', [now]),
      end_reason: reason,
      ...(session.callerPn ? { caller_pn: session.callerPn } : {}),
    })

    this.sendJson(session, { type: 'ended', reason, detail, durationSeconds })
    session.socket?.close(1000, 'chamada encerrada')
    session.socket = undefined

    pubsub.publish(session.key, 'call.ended', {
      id: session.call.id,
      direction: session.direction,
      peer: session.peerJid,
      reason,
      detail,
      durationSeconds,
    })
    realtime.callsChanged()
    realtime.chatsChanged(session.key)

    const saving = this.finishRecording(session)
    this.finalizing.add(saving)
    void saving.finally(() => this.finalizing.delete(saving))
  }

  /* -------------------------------- Gravação -------------------------------- */

  /** Começa a gravar se a conexão tem a flag "Gravar ligações". */
  private async startRecording(session: CallSession) {
    const { key } = session
    const callId = session.call.id
    try {
      const account = await WhatsappSession.findByKey(key)
      if (!account?.recordCalls || session.ended) return
      session.recorder = await CallRecorder.create(key, callId)
      await this.updateRow(key, callId, {
        recording_path: session.recorder.relativePath,
        recording_status: 'recording',
      })
      this.sendJson(session, { type: 'call', call: this.info(session) })
      realtime.callsChanged()
    } catch (error) {
      logger.warn({ err: error, key, callId }, 'whatsapp ligações: falha ao iniciar gravação')
      await this.updateRow(key, callId, { recording_status: 'failed' })
    }
  }

  /** Fecha o WAV e, com a flag de análise ligada, manda para a fila da IA. */
  private async finishRecording(session: CallSession) {
    await session.recorderOpening
    const recorder = session.recorder
    if (!recorder) return
    session.recorder = undefined
    const { key } = session
    const callId = session.call.id

    try {
      const result = await recorder.stop()
      const hasVideo = Object.keys(result.video).length > 0
      await this.updateRow(key, callId, {
        recording_status: 'saved',
        recording_size: result.bytes,
        recording_duration_seconds: result.durationSeconds,
        recording_video: hasVideo ? JSON.stringify(result.video) : null,
      })
      pubsub.publish(key, 'call.recorded', {
        id: callId,
        direction: session.direction,
        peer: session.peerJid,
        durationSeconds: result.durationSeconds,
        size: result.bytes,
        video: Object.fromEntries(
          Object.entries(result.video).map(([side, info]) => [
            side,
            { size: info.size, width: info.width, height: info.height },
          ])
        ),
      })
    } catch (error) {
      logger.warn({ err: error, key, callId }, 'whatsapp ligações: falha ao salvar gravação')
      await this.updateRow(key, callId, { recording_status: 'failed' })
      realtime.chatsChanged(key)
      return
    }

    const account = await WhatsappSession.findByKey(key)
    if (account?.analyzeCallRecordings) {
      try {
        // Import tardio: a análise usa o cliente de IA e o banco (evita ciclo).
        const { requestCallAnalysis } = await import('./call_analysis.js')
        await requestCallAnalysis(key, callId)
      } catch (error) {
        logger.warn({ err: error, key, callId }, 'whatsapp ligações: falha ao pedir análise')
      }
    }
    realtime.chatsChanged(key)
  }

  /**
   * Grava uma imagem de um lado. Enquanto o MP4 desse lado espera o primeiro
   * keyframe, pede um à origem (no máximo um por segundo).
   */
  private recordVideo(session: CallSession, side: VideoSide, data: Uint8Array, rotation: number) {
    const recorder = session.recorder
    // Em grupo a interface não mostra vídeo; a gravação também fica só com o áudio.
    if (!recorder || session.isGroup) return
    if (recorder.pushVideo(side, data, rotation)) return

    const now = Date.now()
    if (now - session.recordKeyframeAt[side] < KEYFRAME_REQUEST_INTERVAL_MS) return
    session.recordKeyframeAt[side] = now
    if (side === 'peer') session.call.requestKeyframe()
    else this.sendJson(session, { type: 'keyframe' })
  }

  private scheduleOrphan(session: CallSession) {
    clearTimeout(session.orphanTimer)
    session.orphanTimer = setTimeout(() => {
      if (session.socket || session.ended) return
      logger.info(
        { key: session.key, callId: session.call.id },
        'whatsapp ligações: sem navegador, encerrando'
      )
      session.call.hangup().catch(() => {})
    }, whatsappConfig.calls.orphanTimeoutMs)
    session.orphanTimer.unref()
  }

  private async updateRow(key: string, callId: string, patch: Record<string, unknown>) {
    try {
      await db
        .from('whatsapp_calls')
        .where('session_key', key)
        .where('call_id', callId)
        .update({ ...patch, updated_at: new Date() })
    } catch (error) {
      logger.warn({ err: error, key, callId }, 'whatsapp ligações: falha ao atualizar registro')
    }
  }

  /* ------------------------------ WebSocket ------------------------------ */

  /** Liga um WebSocket (aberto com um token de `issueToken`) à chamada. */
  connectSocket(token: string, socket: WebSocket) {
    const entry = this.tokens.get(token)
    this.tokens.delete(token)
    const session = entry && entry.expiresAt >= Date.now() ? this.sessions.get(entry.callId) : null
    if (!session) {
      socket.close(4001, 'token inválido ou chamada encerrada')
      return
    }

    // Uma aba por chamada: a nova substitui a anterior.
    session.socket?.close(4000, 'chamada aberta em outra aba')
    session.socket = socket
    session.remoteVideoStarted = false
    clearTimeout(session.orphanTimer)

    socket.on('message', (data, isBinary) => {
      try {
        if (isBinary) this.onMedia(session, data as Buffer)
        else this.onControl(session, data.toString())
      } catch (error) {
        logger.warn({ err: error, callId: session.call.id }, 'whatsapp ligações: mensagem inválida')
      }
    })
    socket.on('close', () => {
      if (session.socket !== socket) return
      session.socket = undefined
      if (!session.ended) this.scheduleOrphan(session)
      realtime.callsChanged()
    })
    socket.on('error', () => {})

    this.sendJson(session, { type: 'call', call: this.info(session) })
    if (session.call.status === CallStatus.Active) session.call.requestKeyframe()
    realtime.callsChanged()
  }

  private onMedia(session: CallSession, data: Buffer) {
    if (data.length < 1) return
    if (data[0] === AUDIO) {
      if (session.muted || data.length !== PCM_FRAME_BYTES + 1) return
      const frame = new Int16Array(FRAME_SAMPLES)
      Buffer.from(frame.buffer).set(data.subarray(1))
      session.audio.push(frame)
      session.recorder?.pushLocal(Buffer.from(frame.buffer))
      return
    }
    if (data[0] === VIDEO && data.length > VIDEO_HEADER) {
      this.recordVideo(session, 'local', data.subarray(VIDEO_HEADER), (data[6] & 3) * 90)
      session.video.push(data.subarray(VIDEO_HEADER), data.readUInt32BE(2))
    }
  }

  private onControl(session: CallSession, raw: string) {
    const message = JSON.parse(raw) as ControlMessage
    const { call } = session
    const options = { fps: CALL_VIDEO_FPS }
    const report = (error: unknown) => {
      logger.warn({ err: error, callId: call.id }, 'whatsapp ligações: comando falhou')
      this.sendJson(session, { type: 'error', message: (error as Error).message })
    }
    const refresh = () => this.sendJson(session, { type: 'call', call: this.info(session) })

    switch (message.type) {
      case 'mute':
        session.muted = !!message.muted
        call.setMuted(session.muted).then(refresh, report)
        break
      case 'camera':
        if (message.on) {
          const start = session.videoUsed ? call.resumeVideo(options) : call.startVideo(options)
          session.videoUsed = true
          start.then(() => {
            refresh()
            this.sendJson(session, { type: 'keyframe' })
          }, report)
        } else {
          call.stopVideo().then(refresh, report)
        }
        break
      case 'accept-video':
        session.videoUsed = true
        call.acceptVideo(options).then(() => {
          refresh()
          this.sendJson(session, { type: 'keyframe' })
        }, report)
        break
      case 'keyframe':
        this.requestPeerKeyframe(session)
        break
      case 'hangup':
        call.hangup().catch(report)
        break
    }
  }

  private requestPeerKeyframe(session: CallSession) {
    const now = Date.now()
    if (now - session.lastKeyframeRequest < KEYFRAME_REQUEST_INTERVAL_MS) return
    session.lastKeyframeRequest = now
    session.remoteVideoStarted = false
    session.call.requestKeyframe()
  }

  private sendJson(session: CallSession, message: Record<string, unknown>) {
    const socket = session.socket
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message))
  }

  private sendAudio(session: CallSession, pcm: Buffer) {
    const socket = session.socket
    if (socket?.readyState !== WebSocket.OPEN || socket.bufferedAmount > MAX_AUDIO_BACKLOG) return
    socket.send(Buffer.concat([AUDIO_HEADER, pcm]), { binary: true })
  }

  private sendVideo(
    session: CallSession,
    frame: { data: Uint8Array; keyframe: boolean; orientation: number; timestamp: number }
  ) {
    // Em grupo cada participante manda seu vídeo; a interface mostra só chamadas 1:1.
    if (session.isGroup) return
    const socket = session.socket
    if (socket?.readyState !== WebSocket.OPEN) return

    if (socket.bufferedAmount > MAX_VIDEO_BACKLOG) {
      session.remoteVideoStarted = false
      return
    }
    if (!session.remoteVideoStarted) {
      if (!frame.keyframe) {
        this.requestPeerKeyframe(session)
        return
      }
      session.remoteVideoStarted = true
    }

    const header = Buffer.alloc(VIDEO_HEADER)
    header[0] = VIDEO
    header[1] = frame.keyframe ? 1 : 0
    header.writeUInt32BE(frame.timestamp >>> 0, 2)
    header[6] = Math.round(frame.orientation / 90) & 3
    socket.send(Buffer.concat([header, frame.data]), { binary: true })
  }
}

const whatsappCalls = new WhatsappCalls()
export default whatsappCalls
