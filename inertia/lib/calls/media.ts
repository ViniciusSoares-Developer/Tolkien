/**
 * Mídia das ligações no navegador.
 *
 * O servidor participa da chamada do WhatsApp; aqui só capturamos e
 * reproduzimos. O formato é o da baileys-voip, então o servidor repassa sem
 * converter (e sem FFmpeg):
 *  - áudio: PCM s16le, mono, 16 kHz, quadros de 60 ms (960 amostras);
 *  - vídeo: H.264 Constrained Baseline em Annex-B, codificado e decodificado
 *    com WebCodecs.
 *
 * Mensagens binárias do WebSocket (igual a app/services/whatsapp/whatsapp_calls.ts):
 *   [0] tipo: 1 = áudio, 2 = vídeo
 *   áudio: [1..] 1920 bytes de PCM
 *   vídeo: [1] flags (bit 0 = keyframe), [2..5] timestamp 90 kHz (uint32 BE),
 *          [6] rotação em quartos de volta, [7..] Annex-B
 */

export const AUDIO = 1
export const VIDEO = 2
export const VIDEO_HEADER = 7
const FRAME_SAMPLES = 960
const VIDEO_CODEC = 'avc1.42E01F'
const VIDEO_FPS = 15
const VIDEO_WIDTH = 640
/** Um keyframe a cada 3 s, além dos pedidos pelo outro lado. */
const KEYFRAME_EVERY = VIDEO_FPS * 3

/**
 * Dois processadores de áudio:
 *  - captura: reduz o microfone para 16 kHz (média por bloco, que já filtra
 *    o que está acima de 8 kHz) e entrega quadros de 960 amostras em Int16;
 *  - reprodução: fila curta de quadros a 16 kHz, interpolada para a taxa da
 *    placa de som. Começa com 2 quadros (120 ms) e nunca passa de 8 (480 ms):
 *    o excesso é descartado para a conversa não ficar atrasada.
 */
const WORKLET_SOURCE = `
const FRAME = ${FRAME_SAMPLES}
class TolkienCapture extends AudioWorkletProcessor {
  constructor() {
    super()
    this.ratio = sampleRate / 16000
    this.sum = 0
    this.count = 0
    this.phase = 0
    this.frame = new Int16Array(FRAME)
    this.pos = 0
  }
  process(inputs) {
    const input = inputs[0] && inputs[0][0]
    if (!input) return true
    for (let i = 0; i < input.length; i++) {
      this.sum += input[i]
      this.count++
      this.phase += 1
      if (this.phase < this.ratio) continue
      this.phase -= this.ratio
      const v = Math.max(-1, Math.min(1, this.sum / this.count))
      this.sum = 0
      this.count = 0
      this.frame[this.pos++] = v < 0 ? v * 0x8000 : v * 0x7fff
      if (this.pos === FRAME) {
        this.port.postMessage(this.frame.buffer, [this.frame.buffer])
        this.frame = new Int16Array(FRAME)
        this.pos = 0
      }
    }
    return true
  }
}
class TolkienPlayback extends AudioWorkletProcessor {
  constructor() {
    super()
    this.step = 16000 / sampleRate
    this.queue = []
    this.current = null
    this.index = 0
    this.primed = false
    this.port.onmessage = (event) => {
      const pcm = new Int16Array(event.data)
      const samples = new Float32Array(pcm.length)
      for (let i = 0; i < pcm.length; i++) samples[i] = pcm[i] / 0x8000
      this.queue.push(samples)
      while (this.queue.length > 8) this.queue.shift()
    }
  }
  process(_inputs, outputs) {
    const out = outputs[0][0]
    if (!this.primed) {
      if (this.queue.length < 2) {
        out.fill(0)
        return true
      }
      this.primed = true
    }
    for (let i = 0; i < out.length; i++) {
      if (!this.current || this.index >= this.current.length) {
        if (this.current) this.index -= this.current.length
        this.current = this.queue.shift() || null
        if (!this.current) {
          this.primed = false
          this.index = 0
          out.fill(0, i)
          return true
        }
      }
      const j = Math.floor(this.index)
      const a = this.current[j]
      const next = j + 1 < this.current.length ? this.current[j + 1] : this.queue[0] ? this.queue[0][0] : a
      out[i] = a + (next - a) * (this.index - j)
      this.index += this.step
    }
    return true
  }
}
registerProcessor('tolkien-capture', TolkienCapture)
registerProcessor('tolkien-playback', TolkienPlayback)
`

let workletUrl: string | undefined
const getWorkletUrl = () =>
  (workletUrl ??= URL.createObjectURL(
    new Blob([WORKLET_SOURCE], { type: 'application/javascript' })
  ))

/** Microfone → quadros PCM; quadros PCM → alto-falante. */
export class CallAudio {
  /** Criado no clique do usuário: o navegador só libera o som com um gesto. */
  readonly context = new AudioContext({ latencyHint: 'interactive' })
  private mic?: MediaStream
  private capture?: AudioWorkletNode
  private playback?: AudioWorkletNode
  private muted = false

  async start(onFrame: (pcm: ArrayBuffer) => void) {
    await this.context.audioWorklet.addModule(getWorkletUrl())
    this.mic = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
    })

    const source = this.context.createMediaStreamSource(this.mic)
    this.capture = new AudioWorkletNode(this.context, 'tolkien-capture', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [1],
      channelCount: 1,
      channelCountMode: 'explicit',
    })
    this.capture.port.onmessage = (event: MessageEvent<ArrayBuffer>) => {
      if (!this.muted) onFrame(event.data)
    }
    // Ligado a um ganho zero só para o navegador manter o processador rodando.
    const silent = this.context.createGain()
    silent.gain.value = 0
    source.connect(this.capture).connect(silent).connect(this.context.destination)

    this.playback = new AudioWorkletNode(this.context, 'tolkien-playback', {
      numberOfInputs: 0,
      numberOfOutputs: 1,
      outputChannelCount: [1],
    })
    this.playback.connect(this.context.destination)
    await this.context.resume()
  }

  play(pcm: ArrayBuffer) {
    this.playback?.port.postMessage(pcm, [pcm])
  }

  setMuted(muted: boolean) {
    this.muted = muted
    this.mic?.getAudioTracks().forEach((track) => (track.enabled = !muted))
  }

  stop() {
    this.mic?.getTracks().forEach((track) => track.stop())
    this.capture?.disconnect()
    this.playback?.disconnect()
    this.context.close().catch(() => {})
  }
}

export const videoSupported = () =>
  typeof window !== 'undefined' && 'VideoEncoder' in window && 'VideoDecoder' in window

const even = (value: number) => Math.max(2, Math.floor(value / 2) * 2)

/** Câmera → H.264 Annex-B (WebCodecs). */
export class CallVideoSender {
  stream?: MediaStream
  private encoder?: VideoEncoder
  private timer?: ReturnType<typeof setInterval>
  private element?: HTMLVideoElement
  private forceKeyframe = true
  private count = 0
  private enabled = true

  async start(onChunk: (data: Uint8Array, keyframe: boolean, timestamp90k: number) => void) {
    if (!videoSupported()) {
      throw new Error('Este navegador não suporta vídeo nas ligações (WebCodecs).')
    }
    this.stream = await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: VIDEO_WIDTH },
        height: { ideal: 360 },
        frameRate: { ideal: VIDEO_FPS },
        facingMode: 'user',
      },
    })
    const settings = this.stream.getVideoTracks()[0].getSettings()
    const sourceWidth = settings.width ?? VIDEO_WIDTH
    const sourceHeight = settings.height ?? 360
    const width = even(Math.min(sourceWidth, VIDEO_WIDTH))
    const height = even((width * sourceHeight) / sourceWidth)

    const config: VideoEncoderConfig = {
      codec: VIDEO_CODEC,
      width,
      height,
      bitrate: 600_000,
      framerate: VIDEO_FPS,
      latencyMode: 'realtime',
      avc: { format: 'annexb' },
    }
    const support = await VideoEncoder.isConfigSupported(config)
    if (!support.supported) {
      this.stop()
      throw new Error('Este navegador não codifica H.264, necessário para o vídeo do WhatsApp.')
    }

    this.encoder = new VideoEncoder({
      output: (chunk) => {
        const data = new Uint8Array(chunk.byteLength)
        chunk.copyTo(data)
        onChunk(data, chunk.type === 'key', Math.round(chunk.timestamp * 0.09) >>> 0)
      },
      error: (error) => console.warn('ligação: erro no codificador de vídeo', error),
    })
    this.encoder.configure(config)

    // Desenha a câmera num canvas no ritmo fixo do vídeo da chamada.
    const element = document.createElement('video')
    element.muted = true
    element.playsInline = true
    element.srcObject = this.stream
    await element.play()
    this.element = element

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')!
    const startedAt = performance.now()

    this.timer = setInterval(() => {
      const encoder = this.encoder
      if (!this.enabled || !encoder || encoder.state !== 'configured') return
      // Atrasado: pula a imagem em vez de acumular atraso.
      if (encoder.encodeQueueSize > 2) return
      context.drawImage(element, 0, 0, width, height)
      const frame = new VideoFrame(canvas, {
        timestamp: Math.round((performance.now() - startedAt) * 1000),
      })
      const keyFrame = this.forceKeyframe || this.count % KEYFRAME_EVERY === 0
      this.forceKeyframe = false
      this.count++
      encoder.encode(frame, { keyFrame })
      frame.close()
    }, 1000 / VIDEO_FPS)
  }

  requestKeyframe() {
    this.forceKeyframe = true
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled
    this.stream?.getVideoTracks().forEach((track) => (track.enabled = enabled))
    if (enabled) this.forceKeyframe = true
  }

  stop() {
    clearInterval(this.timer)
    this.stream?.getTracks().forEach((track) => track.stop())
    if (this.element) this.element.srcObject = null
    if (this.encoder && this.encoder.state !== 'closed') this.encoder.close()
    this.encoder = undefined
  }
}

/** H.264 Annex-B → canvas (WebCodecs). */
export class CallVideoReceiver {
  private decoder?: VideoDecoder
  private waitingKeyframe = true
  private canvas: HTMLCanvasElement | null = null

  constructor(
    private callbacks: {
      /** O decodificador precisa de um keyframe (início, perda de pacotes). */
      needKeyframe: () => void
      /** Uma imagem foi desenhada. */
      frame: () => void
    }
  ) {}

  setCanvas(canvas: HTMLCanvasElement | null) {
    this.canvas = canvas
  }

  push(data: Uint8Array, keyframe: boolean, timestamp90k: number) {
    if (!videoSupported()) return
    if (!this.decoder || this.decoder.state === 'closed') this.create()
    const decoder = this.decoder!

    if (this.waitingKeyframe) {
      if (!keyframe) {
        this.callbacks.needKeyframe()
        return
      }
      this.waitingKeyframe = false
    }
    // Decodificador atrasado: espera o próximo keyframe em vez de acumular.
    if (decoder.decodeQueueSize > 8 && !keyframe) return

    try {
      decoder.decode(
        new EncodedVideoChunk({
          type: keyframe ? 'key' : 'delta',
          timestamp: Math.round(timestamp90k / 0.09),
          data,
        })
      )
    } catch {
      this.reset()
    }
  }

  private create() {
    this.decoder = new VideoDecoder({
      output: (frame) => {
        const canvas = this.canvas
        if (canvas) {
          if (canvas.width !== frame.displayWidth) canvas.width = frame.displayWidth
          if (canvas.height !== frame.displayHeight) canvas.height = frame.displayHeight
          canvas.getContext('2d')?.drawImage(frame, 0, 0)
          this.callbacks.frame()
        }
        frame.close()
      },
      error: () => this.reset(),
    })
    this.decoder.configure({ codec: VIDEO_CODEC, optimizeForLatency: true })
    this.waitingKeyframe = true
  }

  /** Recomeça do próximo keyframe (troca de câmera, erro, vídeo desligado). */
  reset() {
    if (this.decoder && this.decoder.state !== 'closed') this.decoder.close()
    this.decoder = undefined
    this.waitingKeyframe = true
    this.callbacks.needKeyframe()
  }

  clear() {
    const canvas = this.canvas
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)
  }

  close() {
    if (this.decoder && this.decoder.state !== 'closed') this.decoder.close()
    this.decoder = undefined
  }
}
