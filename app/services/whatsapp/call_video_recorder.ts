import { stat } from 'node:fs/promises'
import { NalUnitType, joinNalUnits, nalType, splitNalUnits } from 'baileys-voip'
import {
  EncodedPacket,
  EncodedVideoPacketSource,
  FilePathTarget,
  Mp4OutputFormat,
  Output,
  type Rotation,
} from 'mediabunny'

/**
 * Vídeo de um lado da ligação gravado em MP4 (H.264, sem recodificar).
 *
 * As imagens chegam em Annex-B (do navegador e do WhatsApp) e vão direto para
 * um MP4 fragmentado, escrito em disco aos poucos: pouca memória e o arquivo
 * continua legível até o último fragmento se o processo cair. O áudio fica no
 * WAV da gravação; o horário de cada imagem é contado do início do WAV, e o
 * `offsetMs` da primeira imagem é guardado para a tela sincronizar os dois.
 */

export type VideoSide = 'peer' | 'local'

export interface VideoTrackInfo {
  /** Relativo à pasta de mídias. */
  path: string
  /** Quando a primeira imagem chegou, em ms desde o início do WAV. */
  offsetMs: number
  size: number
  frames: number
  width: number
  height: number
}

/** Duração nominal de cada imagem (o muxer ajusta pela próxima). */
const FRAME_SECONDS = 1 / 15
/** Imagens esperando o disco: acima disso, descarta até o próximo keyframe. */
const MAX_PENDING = 90

/* ---------------------------------- SPS ---------------------------------- */

/** Leitor de bits de um RBSP (sem os bytes de prevenção de emulação). */
class BitReader {
  private bit = 0

  constructor(private readonly bytes: Uint8Array) {}

  u(n: number) {
    let value = 0
    for (let i = 0; i < n; i++) {
      const byte = this.bytes[this.bit >> 3]
      if (byte === undefined) throw new Error('SPS truncado')
      value = (value << 1) | ((byte >> (7 - (this.bit & 7))) & 1)
      this.bit++
    }
    return value >>> 0
  }

  ue() {
    let zeros = 0
    while (this.u(1) === 0) {
      if (++zeros > 31) throw new Error('SPS inválido')
    }
    return zeros ? (2 ** zeros - 1 + this.u(zeros)) >>> 0 : 0
  }

  se() {
    const k = this.ue()
    return k & 1 ? (k + 1) / 2 : -(k / 2)
  }
}

function unescapeRbsp(nal: Uint8Array) {
  const out: number[] = []
  for (let i = 0; i < nal.length; i++) {
    if (i >= 2 && nal[i] === 3 && nal[i - 1] === 0 && nal[i - 2] === 0) continue
    out.push(nal[i])
  }
  return Uint8Array.from(out)
}

const HIGH_PROFILES = new Set([100, 110, 122, 244, 44, 83, 86, 118, 128, 138, 139, 134, 135])

/** Resolução e string do codec (`avc1.PPCCLL`) a partir de um SPS (com o cabeçalho NAL). */
export function parseSps(nal: Uint8Array) {
  const r = new BitReader(unescapeRbsp(nal.subarray(1)))
  const profile = r.u(8)
  const constraints = r.u(8)
  const level = r.u(8)
  r.ue() // seq_parameter_set_id

  let chromaFormat = 1
  let separateColourPlanes = 0
  if (HIGH_PROFILES.has(profile)) {
    chromaFormat = r.ue()
    if (chromaFormat === 3) separateColourPlanes = r.u(1)
    r.ue() // bit_depth_luma_minus8
    r.ue() // bit_depth_chroma_minus8
    r.u(1) // qpprime_y_zero_transform_bypass_flag
    if (r.u(1)) {
      for (let i = 0; i < (chromaFormat === 3 ? 12 : 8); i++) {
        if (!r.u(1)) continue
        let last = 8
        let next = 8
        for (let j = 0; j < (i < 6 ? 16 : 64); j++) {
          if (next !== 0) next = (last + r.se() + 256) % 256
          last = next === 0 ? last : next
        }
      }
    }
  }

  r.ue() // log2_max_frame_num_minus4
  const pocType = r.ue()
  if (pocType === 0) {
    r.ue()
  } else if (pocType === 1) {
    r.u(1)
    r.se()
    r.se()
    const cycle = r.ue()
    for (let i = 0; i < cycle; i++) r.se()
  }
  r.ue() // max_num_ref_frames
  r.u(1) // gaps_in_frame_num_value_allowed_flag
  const widthMbs = r.ue() + 1
  const heightUnits = r.ue() + 1
  const frameMbsOnly = r.u(1)
  if (!frameMbsOnly) r.u(1)
  r.u(1) // direct_8x8_inference_flag

  let width = widthMbs * 16
  let height = (2 - frameMbsOnly) * heightUnits * 16
  if (r.u(1)) {
    const [left, right, top, bottom] = [r.ue(), r.ue(), r.ue(), r.ue()]
    const chroma = separateColourPlanes ? 0 : chromaFormat
    const cropX = chroma === 0 || chroma === 3 ? 1 : 2
    const cropY = (chroma === 1 ? 2 : 1) * (2 - frameMbsOnly)
    width -= (left + right) * cropX
    height -= (top + bottom) * cropY
  }

  const hex = (n: number) => n.toString(16).padStart(2, '0').toUpperCase()
  return { width, height, codec: `avc1.${hex(profile)}${hex(constraints)}${hex(level)}` }
}

/* -------------------------------- Gravador -------------------------------- */

export class VideoTrackRecorder {
  private output?: Output
  private source?: EncodedVideoPacketSource
  private parameterSets: Uint8Array[] = []
  private writing: Promise<void> = Promise.resolve()
  private pending = 0
  /** Descartando até o próximo keyframe (disco atrasado). */
  private skipping = false
  private lastTimestamp = -1
  private failure: Error | null = null
  private stopped = false
  private info?: Omit<VideoTrackInfo, 'size'>
  /** Configuração do decodificador, enviada com a primeira imagem. */
  private decoderConfig?: { codec: string; codedWidth: number; codedHeight: number }

  constructor(
    private readonly absolutePath: string,
    private readonly relativePath: string
  ) {}

  get started() {
    return !!this.info
  }

  /**
   * Uma imagem H.264 em Annex-B. `atMs` = ms desde o início do WAV.
   * Devolve `false` quando ainda espera um keyframe (peça um à origem).
   */
  push(annexB: Uint8Array, atMs: number, rotationDegrees = 0): boolean {
    if (this.stopped || this.failure) return true
    const nals = splitNalUnits(annexB).filter(
      (nal) => nalType(nal) !== NalUnitType.AccessUnitDelimiter
    )
    if (!nals.length) return true
    const types = nals.map(nalType)
    const keyframe = types.includes(NalUnitType.Idr)

    if (types.includes(NalUnitType.Sps)) {
      this.parameterSets = nals.filter((nal) =>
        [NalUnitType.Sps, NalUnitType.Pps].includes(nalType(nal))
      )
    }
    // Todo keyframe leva SPS/PPS: o arquivo pode ser cortado/buscado em qualquer um.
    const units =
      keyframe && !types.includes(NalUnitType.Sps) ? [...this.parameterSets, ...nals] : nals

    if (!this.info) {
      const sps = units.find((nal) => nalType(nal) === NalUnitType.Sps)
      if (!keyframe || !sps || !units.some((nal) => nalType(nal) === NalUnitType.Pps)) {
        return false
      }
      let parsed: ReturnType<typeof parseSps>
      try {
        parsed = parseSps(sps)
      } catch {
        return false
      }
      this.info = {
        path: this.relativePath,
        offsetMs: Math.max(0, Math.round(atMs)),
        frames: 0,
        width: parsed.width,
        height: parsed.height,
      }
      this.begin(parsed, rotationDegrees)
    }

    if (this.skipping && !keyframe) return true
    if (this.pending >= MAX_PENDING) {
      this.skipping = true
      return true
    }
    this.skipping = false

    // Horário relativo à primeira imagem, sempre crescente.
    let timestamp = (atMs - this.info.offsetMs) / 1000
    if (timestamp <= this.lastTimestamp) timestamp = this.lastTimestamp + 0.001
    this.lastTimestamp = timestamp
    this.info.frames++

    const packet = new EncodedPacket(
      Uint8Array.from(joinNalUnits(units)),
      keyframe ? 'key' : 'delta',
      timestamp,
      FRAME_SECONDS
    )
    const decoderConfig = this.decoderConfig
    this.decoderConfig = undefined
    this.enqueue(async () => {
      await this.source!.add(packet, decoderConfig ? { decoderConfig } : undefined)
    })
    return true
  }

  private begin(parsed: ReturnType<typeof parseSps>, rotationDegrees: number) {
    const rotation = ((Math.round(rotationDegrees / 90) * 90 + 360) % 360) as Rotation
    const output = new Output({
      format: new Mp4OutputFormat({ fastStart: 'fragmented', minimumFragmentDuration: 2 }),
      target: new FilePathTarget(this.absolutePath),
    })
    const source = new EncodedVideoPacketSource('avc')
    output.addVideoTrack(source, { rotation })
    this.output = output
    this.source = source
    this.decoderConfig = {
      codec: parsed.codec,
      codedWidth: parsed.width,
      codedHeight: parsed.height,
    }
    this.enqueue(async () => {
      await output.start()
    })
  }

  private enqueue(task: () => Promise<void>) {
    this.pending++
    this.writing = this.writing.then(async () => {
      try {
        if (!this.failure) await task()
      } catch (error) {
        this.failure = error as Error
      } finally {
        this.pending--
      }
    })
  }

  /** Fecha o MP4. `null` se nenhuma imagem foi gravada. */
  async stop(): Promise<VideoTrackInfo | null> {
    this.stopped = true
    await this.writing
    if (!this.output || !this.info) return null
    if (this.failure) {
      await this.output.cancel().catch(() => {})
      throw this.failure
    }
    await this.output.finalize()
    const { size } = await stat(this.absolutePath)
    return { ...this.info, size }
  }
}
