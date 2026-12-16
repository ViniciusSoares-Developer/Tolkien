import { markRaw, reactive } from 'vue'
import { listen } from '~/lib/realtime'
import {
  AUDIO,
  CallAudio,
  CallVideoReceiver,
  CallVideoSender,
  VIDEO,
  VIDEO_HEADER,
  videoSupported,
} from './media'

/**
 * Estado das ligações da aba: chamadas tocando, a chamada em curso e as que
 * estão em andamento no servidor sem esta aba (para voltar a elas).
 *
 * Vive no módulo, fora dos componentes: navegar entre páginas não derruba a
 * ligação. A mídia vai por um WebSocket próprio da chamada; as ações (ligar,
 * atender, recusar) por rotas JSON em /whatsapp-calls.
 */

export type CallStatus = 'offering' | 'ringing' | 'waiting' | 'connecting' | 'active' | 'ended'

export interface RingingCall {
  id: string
  key: string
  peerJid: string
  peerName: string
  isVideo: boolean
  isGroup: boolean
  at: string
}

export interface ServerCall {
  id: string
  key: string
  direction: 'incoming' | 'outgoing'
  peerJid: string
  peerName: string
  isVideo: boolean
  isGroup: boolean
  status: CallStatus
  sendingVideo: boolean
  /** O servidor está gravando a ligação (flag da conexão). */
  recording: boolean
  muted: boolean
  startedAt: string
  activeAt: string | null
  attached: boolean
}

export interface CurrentCall {
  callId: string | null
  key: string
  peerName: string
  peerJid: string
  isGroup: boolean
  /** Fase do lado do navegador. */
  phase: 'starting' | 'live' | 'ended'
  info: ServerCall | null
  muted: boolean
  cameraOn: boolean
  /** O outro lado está mandando vídeo (chegou imagem). */
  remoteVideo: boolean
  rotation: number
  /** O outro lado pediu para ligar o vídeo. */
  upgradeRequest: boolean
  localStream: MediaStream | null
  error: string | null
  endedReason: string | null
  durationSeconds: number | null
}

export const callState = reactive({
  enabled: true,
  ringing: [] as RingingCall[],
  /** Em andamento no servidor, sem esta aba ligada. */
  others: [] as ServerCall[],
  current: null as CurrentCall | null,
})

/* --------------------------------- Mídia --------------------------------- */

let socket: WebSocket | null = null
let audio: CallAudio | null = null
let sender: CallVideoSender | null = null
let receiver: CallVideoReceiver | null = null
let remoteCanvas: HTMLCanvasElement | null = null
let endTimer: ReturnType<typeof setTimeout> | undefined

/** O widget registra aqui o canvas onde o vídeo do outro lado é desenhado. */
export function setRemoteCanvas(canvas: HTMLCanvasElement | null) {
  remoteCanvas = canvas
  receiver?.setCanvas(canvas)
}

/* ---------------------------------- HTTP ---------------------------------- */

function xsrfToken() {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/)
  return match ? decodeURIComponent(match[1]) : ''
}

export async function api<T>(
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  body?: object
): Promise<T> {
  const response = await fetch(`/whatsapp-calls${path}`, {
    method,
    credentials: 'same-origin',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'X-XSRF-TOKEN': xsrfToken(),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await response.json().catch(() => null)
  if (!data) throw new Error('Sessão expirada. Recarregue a página.')
  if (!response.ok) throw new Error(data.error?.message ?? `Erro ${response.status}`)
  return data as T
}

/* --------------------------- Gravação e análise --------------------------- */

export type RecordingTrack = 'peer' | 'local'

export interface RecordingVideoTrack {
  offsetMs: number
  size: number
  frames: number
  width: number
  height: number
}

export interface CallAnalysis {
  callId: string
  recordingStatus: 'recording' | 'saved' | 'failed' | null
  recordingDurationSeconds: number | null
  recordingSize: number | null
  /** MP4 de cada lado em ligações com vídeo. */
  recordingVideo: Partial<Record<RecordingTrack, RecordingVideoTrack>> | null
  analysisStatus: 'pending' | 'processing' | 'done' | 'failed' | null
  analysisError: string | null
  analyzedAt: string | null
  transcript: string | null
  analysis: string | null
}

const callPath = (callId: string, suffix: string, key: string) =>
  `/${encodeURIComponent(callId)}/${suffix}?key=${encodeURIComponent(key)}`

/**
 * URL de um arquivo da gravação: o áudio (WAV) ou o vídeo de um lado (MP4).
 * `download` baixa em vez de tocar.
 */
export function recordingUrl(
  key: string,
  callId: string,
  {
    track = 'audio',
    download = false,
  }: { track?: 'audio' | RecordingTrack; download?: boolean } = {}
) {
  const query = `${track === 'audio' ? '' : `&track=${track}`}${download ? '&download=1' : ''}`
  return `/whatsapp-calls${callPath(callId, 'recording', key)}${query}`
}

export function fetchCallAnalysis(key: string, callId: string) {
  return api<CallAnalysis>('GET', callPath(callId, 'analysis', key))
}

export function requestAnalysis(key: string, callId: string) {
  return api<{ queued: boolean }>('POST', `/${encodeURIComponent(callId)}/analyze`, { key })
}

export function deleteRecording(key: string, callId: string) {
  return api<{ deleted: boolean }>('DELETE', callPath(callId, 'recording', key))
}

/* ------------------------------- Sincronia ------------------------------- */

let initialized = false

/** Assina o canal de ligações e carrega o estado atual (uma vez por aba). */
export function initCalls() {
  if (initialized || typeof window === 'undefined') return
  initialized = true
  listen('calls', () => void refreshCalls())
  void refreshCalls()
}

export async function refreshCalls() {
  try {
    const data = await api<{ enabled: boolean; ringing: RingingCall[]; active: ServerCall[] }>(
      'GET',
      ''
    )
    callState.enabled = data.enabled
    const mine = callState.current?.callId
    callState.ringing = data.ringing
    callState.others = data.active.filter((call) => call.id !== mine)
  } catch {
    // Sem conexão com o servidor: mantém o que já estava na tela.
  }
}

/* ------------------------------- Ações ---------------------------------- */

function busy() {
  if (callState.current && callState.current.phase !== 'ended') {
    throw new Error('Já existe uma ligação em andamento nesta aba.')
  }
}

function begin(base: Pick<CurrentCall, 'key' | 'peerName' | 'peerJid' | 'isGroup'>) {
  clearTimeout(endTimer)
  cleanup()
  // Criado já no clique: sem um gesto do usuário o navegador não libera o som.
  audio = new CallAudio()
  callState.current = {
    callId: null,
    ...base,
    phase: 'starting',
    info: null,
    muted: false,
    cameraOn: false,
    remoteVideo: false,
    rotation: 0,
    upgradeRequest: false,
    localStream: null,
    error: null,
    endedReason: null,
    durationSeconds: null,
  }
  return callState.current
}

/** Liga para um contato da conexão `key`. */
export async function placeCall(
  key: string,
  peer: { jid: string; name: string },
  { video = false } = {}
) {
  busy()
  const current = begin({ key, peerName: peer.name, peerJid: peer.jid, isGroup: false })
  try {
    const { callId, token } = await api<{ callId: string; token: string }>('POST', '', {
      key,
      to: peer.jid,
      video,
    })
    current.callId = callId
    await connect(token, { video })
  } catch (error) {
    fail(error)
  }
}

export async function answerCall(ringing: RingingCall, { video = false } = {}) {
  busy()
  const current = begin({
    key: ringing.key,
    peerName: ringing.peerName,
    peerJid: ringing.peerJid,
    isGroup: ringing.isGroup,
  })
  callState.ringing = callState.ringing.filter((r) => r.id !== ringing.id)
  try {
    const { callId, token } = await api<{ callId: string; token: string }>(
      'POST',
      `/${encodeURIComponent(ringing.id)}/answer`,
      { key: ringing.key, video }
    )
    current.callId = callId
    await connect(token, { video: video && ringing.isVideo && !ringing.isGroup })
  } catch (error) {
    fail(error)
  }
}

export async function rejectCall(ringing: RingingCall) {
  callState.ringing = callState.ringing.filter((r) => r.id !== ringing.id)
  await api('POST', `/${encodeURIComponent(ringing.id)}/reject`, { key: ringing.key }).catch(
    () => {}
  )
}

/** Volta a uma chamada em andamento (ex.: depois de recarregar a página). */
export async function rejoinCall(call: ServerCall) {
  busy()
  const current = begin({
    key: call.key,
    peerName: call.peerName,
    peerJid: call.peerJid,
    isGroup: call.isGroup,
  })
  current.callId = call.id
  callState.others = callState.others.filter((c) => c.id !== call.id)
  try {
    const { token } = await api<{ token: string }>('POST', `/${encodeURIComponent(call.id)}/join`)
    await connect(token, { video: call.sendingVideo })
  } catch (error) {
    fail(error)
  }
}

/** Encerra uma chamada do servidor que não está nesta aba. */
export async function hangupOther(call: ServerCall) {
  callState.others = callState.others.filter((c) => c.id !== call.id)
  await api('POST', `/${encodeURIComponent(call.id)}/hangup`).catch(() => {})
}

export function hangup() {
  const current = callState.current
  if (!current) return
  if (current.phase === 'ended') {
    dismiss()
    return
  }
  if (socket?.readyState === WebSocket.OPEN) {
    send({ type: 'hangup' })
  } else if (current.callId) {
    void api('POST', `/${encodeURIComponent(current.callId)}/hangup`).catch(() => {})
    finish('local', null)
  } else {
    finish('local', null)
  }
}

export function toggleMute() {
  const current = callState.current
  if (!current || current.phase !== 'live') return
  current.muted = !current.muted
  audio?.setMuted(current.muted)
  send({ type: 'mute', muted: current.muted })
}

export async function toggleCamera() {
  const current = callState.current
  if (!current || current.phase !== 'live') return
  try {
    if (current.cameraOn) {
      current.cameraOn = false
      sender?.setEnabled(false)
      send({ type: 'camera', on: false })
      return
    }
    await ensureCamera()
    current.cameraOn = true
    sender?.setEnabled(true)
    send({ type: 'camera', on: true })
  } catch (error) {
    current.error = (error as Error).message
  }
}

export async function acceptVideoUpgrade() {
  const current = callState.current
  if (!current) return
  current.upgradeRequest = false
  try {
    await ensureCamera()
    current.cameraOn = true
    sender?.setEnabled(true)
    send({ type: 'accept-video' })
  } catch (error) {
    current.error = (error as Error).message
  }
}

export function declineVideoUpgrade() {
  if (callState.current) callState.current.upgradeRequest = false
}

/** Fecha o aviso de chamada encerrada. */
export function dismiss() {
  clearTimeout(endTimer)
  cleanup()
  callState.current = null
  void refreshCalls()
}

/* ---------------------------- Conexão de mídia ---------------------------- */

function send(message: object) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message))
}

async function connect(token: string, { video }: { video: boolean }) {
  const current = callState.current!
  const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws'
  const ws = new WebSocket(
    `${protocol}://${window.location.host}/whatsapp-calls/ws?token=${encodeURIComponent(token)}`
  )
  ws.binaryType = 'arraybuffer'
  socket = ws

  await new Promise<void>((resolve, reject) => {
    ws.onopen = () => resolve()
    ws.onerror = () => reject(new Error('Não foi possível abrir a conexão de mídia da ligação.'))
  })

  ws.onmessage = (event) => onMessage(event.data)
  ws.onclose = (event) => {
    if (socket !== ws) return
    socket = null
    if (callState.current?.phase !== 'ended') {
      finish(null, event.code === 4000 ? 'A ligação foi aberta em outra aba.' : null)
    }
  }

  receiver = new CallVideoReceiver({
    needKeyframe: () => send({ type: 'keyframe' }),
    frame: () => {
      if (callState.current && !callState.current.remoteVideo) callState.current.remoteVideo = true
    },
  })
  receiver.setCanvas(remoteCanvas)

  await audio!.start((pcm) => {
    if (socket?.readyState !== WebSocket.OPEN) return
    const message = new Uint8Array(1 + pcm.byteLength)
    message[0] = AUDIO
    message.set(new Uint8Array(pcm), 1)
    socket.send(message)
  })

  current.phase = 'live'
  if (video && videoSupported()) {
    try {
      await ensureCamera()
      current.cameraOn = true
    } catch (error) {
      current.error = (error as Error).message
    }
  }
}

async function ensureCamera() {
  if (sender) return
  const created = new CallVideoSender()
  await created.start((data, keyframe, timestamp) => {
    const current = callState.current
    if (!current?.cameraOn || !current.info?.sendingVideo) return
    if (socket?.readyState !== WebSocket.OPEN) return
    // Rede lenta: descarta imagens em vez de atrasar o áudio.
    if (socket.bufferedAmount > 512 * 1024 && !keyframe) return
    const message = new Uint8Array(VIDEO_HEADER + data.byteLength)
    const view = new DataView(message.buffer)
    message[0] = VIDEO
    message[1] = keyframe ? 1 : 0
    view.setUint32(2, timestamp)
    message[6] = 0
    message.set(data, VIDEO_HEADER)
    socket.send(message)
  })
  sender = created
  if (callState.current) callState.current.localStream = markRaw(created.stream!)
}

function onMessage(data: ArrayBuffer | string) {
  const current = callState.current
  if (!current) return

  if (typeof data !== 'string') {
    const bytes = new Uint8Array(data)
    if (bytes[0] === AUDIO) {
      audio?.play(data.slice(1))
    } else if (bytes[0] === VIDEO && bytes.length > VIDEO_HEADER) {
      const view = new DataView(data)
      current.rotation = (bytes[6] & 3) * 90
      receiver?.push(bytes.subarray(VIDEO_HEADER), (bytes[1] & 1) === 1, view.getUint32(2))
    }
    return
  }

  const message = JSON.parse(data)
  switch (message.type) {
    case 'call': {
      const wasSending = current.info?.sendingVideo
      current.info = message.call
      current.callId = message.call.id
      // O vídeo começou a valer agora: manda um keyframe para o outro lado.
      if (!wasSending && message.call.sendingVideo) sender?.requestKeyframe()
      break
    }
    case 'keyframe':
      sender?.requestKeyframe()
      break
    case 'video-upgrade-request':
      current.upgradeRequest = true
      break
    case 'peer-video':
      if (message.state !== 'enabled') {
        current.remoteVideo = false
        receiver?.clear()
      }
      break
    case 'error':
      current.error = message.message
      break
    case 'ended':
      current.durationSeconds = message.durationSeconds ?? null
      finish(message.reason ?? null, null)
      break
  }
}

const END_MESSAGES: Record<string, string> = {
  local: 'Você encerrou a ligação.',
  media: 'A conexão de áudio/vídeo falhou.',
  connection: 'A conexão do WhatsApp caiu.',
}

function finish(reason: string | null, message: string | null) {
  const current = callState.current
  if (!current || current.phase === 'ended') return
  const answered = !!current.info?.activeAt
  current.phase = 'ended'
  current.endedReason =
    message ??
    (reason === 'peer'
      ? answered
        ? 'A outra pessoa encerrou a ligação.'
        : 'A ligação não foi atendida.'
      : (END_MESSAGES[reason ?? ''] ?? 'Ligação encerrada.'))
  cleanup()
  endTimer = setTimeout(dismiss, 5_000)
}

function fail(error: unknown) {
  const current = callState.current
  if (current) current.error = (error as Error).message
  // A chamada já existe no servidor (ex.: microfone negado depois de atender): desliga lá também.
  if (current?.callId && current.phase !== 'ended') {
    void api('POST', `/${encodeURIComponent(current.callId)}/hangup`).catch(() => {})
  }
  finish(null, (error as Error).message)
}

function cleanup() {
  const ws = socket
  socket = null
  if (ws && ws.readyState <= WebSocket.OPEN) ws.close()
  audio?.stop()
  audio = null
  sender?.stop()
  sender = null
  receiver?.close()
  receiver = null
  if (callState.current) callState.current.localStream = null
}
