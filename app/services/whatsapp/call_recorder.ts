import { mkdir, open, type FileHandle } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import logger from '@adonisjs/core/services/logger'
import whatsappConfig from '#config/whatsapp'
import { VideoTrackRecorder, type VideoSide, type VideoTrackInfo } from './call_video_recorder.js'

/**
 * Gravação de uma ligação em WAV estéreo, PCM 16 bits, 16 kHz:
 *  - canal esquerdo: nós (o microfone do navegador);
 *  - canal direito: o outro lado (o áudio que chega do WhatsApp).
 *
 * Os dois lados chegam em quadros de 60 ms, cada um no seu ritmo. Um relógio
 * próprio escreve um quadro de cada lado a cada 60 ms (silêncio se o lado não
 * mandou nada), guiado pelo tempo decorrido para não acumular deriva. Cada
 * fila guarda no máximo alguns quadros: atraso maior é descartado.
 *
 * Em ligações com vídeo, cada lado também vira um MP4 (H.264 sem recodificar,
 * ver `call_video_recorder.ts`), criado na primeira imagem que chegar.
 */

export const RECORDING_SAMPLE_RATE = 16_000
const CHANNELS = 2
const BYTES_PER_SAMPLE = 2
const FRAME_MS = 60
/** Bytes de um quadro mono de 60 ms. */
const MONO_FRAME = (RECORDING_SAMPLE_RATE * FRAME_MS * BYTES_PER_SAMPLE) / 1000
/** Atraso máximo guardado por lado antes de descartar (quadros). */
const MAX_QUEUED_FRAMES = 6
const HEADER_BYTES = 44
/** De quanto em quanto tempo o cabeçalho é corrigido (arquivo tocável se o processo cair). */
const HEADER_REFRESH_MS = 10_000

/** Caminho relativo à pasta de mídias: `<sessão>/calls/<id>.wav`. */
export function recordingRelativePath(sessionKey: string, callId: string) {
  const safe = (value: string) => value.replace(/[^a-zA-Z0-9._-]/g, '_')
  return join(safe(sessionKey), 'calls', `${safe(callId)}.wav`)
}

/** Caminho absoluto de uma gravação a partir do relativo salvo no banco. */
export function recordingAbsolutePath(relative: string) {
  return join(whatsappConfig.mediaPath, relative)
}

function wavHeader(dataBytes: number) {
  const header = Buffer.alloc(HEADER_BYTES)
  header.write('RIFF', 0, 'ascii')
  header.writeUInt32LE(Math.min(0xffffffff, 36 + dataBytes), 4)
  header.write('WAVE', 8, 'ascii')
  header.write('fmt ', 12, 'ascii')
  header.writeUInt32LE(16, 16) // tamanho do bloco fmt
  header.writeUInt16LE(1, 20) // PCM
  header.writeUInt16LE(CHANNELS, 22)
  header.writeUInt32LE(RECORDING_SAMPLE_RATE, 24)
  header.writeUInt32LE(RECORDING_SAMPLE_RATE * CHANNELS * BYTES_PER_SAMPLE, 28)
  header.writeUInt16LE(CHANNELS * BYTES_PER_SAMPLE, 32)
  header.writeUInt16LE(BYTES_PER_SAMPLE * 8, 34)
  header.write('data', 36, 'ascii')
  header.writeUInt32LE(Math.min(0xffffffff, dataBytes), 40)
  return header
}

/** Fila de bytes PCM mono de um lado da ligação. */
class SideQueue {
  private chunks: Buffer[] = []
  private size = 0

  push(pcm: Buffer) {
    this.chunks.push(pcm)
    this.size += pcm.length
    // Lado adiantado demais (rede travou e despejou tudo): descarta o mais antigo.
    while (this.size > MONO_FRAME * MAX_QUEUED_FRAMES && this.chunks.length > 1) {
      this.size -= this.chunks.shift()!.length
    }
  }

  /** Tira um quadro de 60 ms, completando com silêncio. */
  take(): Buffer {
    const out = Buffer.alloc(MONO_FRAME)
    let filled = 0
    while (filled < MONO_FRAME && this.chunks.length) {
      const head = this.chunks[0]
      const n = Math.min(head.length, MONO_FRAME - filled)
      head.copy(out, filled, 0, n)
      filled += n
      if (n === head.length) this.chunks.shift()
      else this.chunks[0] = head.subarray(n)
      this.size -= n
    }
    return out
  }
}

/** Caminho relativo do MP4 de um lado: `<sessão>/calls/<id>.peer.mp4`. */
export function videoRelativePath(audioRelativePath: string, side: VideoSide) {
  return audioRelativePath.replace(/\.wav$/, `.${side}.mp4`)
}

export type RecordingVideo = Partial<Record<VideoSide, VideoTrackInfo>>

export interface RecordingResult {
  bytes: number
  durationSeconds: number
  /** Vídeo gravado de cada lado (vazio em ligação só de voz). */
  video: RecordingVideo
}

export class CallRecorder {
  private readonly local = new SideQueue()
  private readonly remote = new SideQueue()
  private readonly startedAt = Date.now()
  private framesWritten = 0
  private dataBytes = 0
  private lastHeaderAt = Date.now()
  private timer?: NodeJS.Timeout
  /** Escritas em ordem, uma de cada vez. */
  private writing: Promise<void> = Promise.resolve()
  private failure: Error | null = null
  private stopped = false
  private readonly video: Partial<Record<VideoSide, VideoTrackRecorder>> = {}

  private constructor(
    private readonly file: FileHandle,
    readonly relativePath: string
  ) {}

  static async create(sessionKey: string, callId: string) {
    const relativePath = recordingRelativePath(sessionKey, callId)
    const absolute = recordingAbsolutePath(relativePath)
    await mkdir(dirname(absolute), { recursive: true })
    const file = await open(absolute, 'w')
    await file.write(wavHeader(0), 0, HEADER_BYTES, 0)
    const recorder = new CallRecorder(file, relativePath)
    recorder.timer = setInterval(() => recorder.tick(), FRAME_MS)
    recorder.timer.unref()
    return recorder
  }

  /** Quadro do nosso microfone (PCM s16le mono 16 kHz). */
  pushLocal(pcm: Buffer) {
    if (!this.stopped) this.local.push(pcm)
  }

  /** Quadro do outro lado (PCM s16le mono 16 kHz). */
  pushRemote(pcm: Buffer) {
    if (!this.stopped) this.remote.push(pcm)
  }

  /**
   * Uma imagem H.264 (Annex-B) de um lado. Devolve `false` enquanto esse
   * lado espera um keyframe para começar o arquivo (peça um à origem).
   */
  pushVideo(side: VideoSide, annexB: Uint8Array, rotationDegrees = 0) {
    if (this.stopped) return true
    let track = this.video[side]
    if (!track) {
      const relative = videoRelativePath(this.relativePath, side)
      track = new VideoTrackRecorder(recordingAbsolutePath(relative), relative)
      this.video[side] = track
    }
    return track.push(annexB, Date.now() - this.startedAt, rotationDegrees)
  }

  private tick() {
    // Quantos quadros já deveriam estar escritos pelo relógio de parede.
    const due = Math.floor((Date.now() - this.startedAt) / FRAME_MS)
    if (due <= this.framesWritten) return
    const count = due - this.framesWritten
    this.framesWritten = due

    const out = Buffer.alloc(MONO_FRAME * CHANNELS * count)
    for (let f = 0; f < count; f++) {
      const left = this.local.take()
      const right = this.remote.take()
      const base = f * MONO_FRAME * CHANNELS
      for (let i = 0; i < MONO_FRAME; i += BYTES_PER_SAMPLE) {
        const at = base + i * CHANNELS
        out[at] = left[i]
        out[at + 1] = left[i + 1]
        out[at + 2] = right[i]
        out[at + 3] = right[i + 1]
      }
    }
    this.enqueueWrite(out)
  }

  private enqueueWrite(buffer: Buffer) {
    const position = HEADER_BYTES + this.dataBytes
    this.dataBytes += buffer.length
    const refreshHeader = Date.now() - this.lastHeaderAt >= HEADER_REFRESH_MS
    if (refreshHeader) this.lastHeaderAt = Date.now()
    const dataBytes = this.dataBytes

    this.writing = this.writing.then(async () => {
      if (this.failure) return
      try {
        await this.file.write(buffer, 0, buffer.length, position)
        if (refreshHeader) await this.file.write(wavHeader(dataBytes), 0, HEADER_BYTES, 0)
      } catch (error) {
        this.failure = error as Error
      }
    })
  }

  /** Para a gravação, corrige o cabeçalho e fecha o arquivo. */
  async stop(): Promise<RecordingResult> {
    if (!this.stopped) {
      this.stopped = true
      clearInterval(this.timer)
      this.tick()
    }
    await this.writing
    try {
      if (!this.failure) await this.file.write(wavHeader(this.dataBytes), 0, HEADER_BYTES, 0)
    } finally {
      await this.file.close().catch(() => {})
    }

    // Vídeo é complemento: se um lado falhar, o áudio continua salvo.
    const video: RecordingVideo = {}
    for (const side of Object.keys(this.video) as VideoSide[]) {
      try {
        const info = await this.video[side]!.stop()
        if (info) video[side] = info
      } catch (error) {
        logger.warn({ err: error, side, path: this.relativePath }, 'gravação: falha no vídeo')
      }
    }
    if (this.failure) throw this.failure
    return {
      bytes: HEADER_BYTES + this.dataBytes,
      durationSeconds: Math.round(
        this.dataBytes / (RECORDING_SAMPLE_RATE * CHANNELS * BYTES_PER_SAMPLE)
      ),
      video,
    }
  }
}
