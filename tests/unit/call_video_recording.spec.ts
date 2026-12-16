import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from '@japa/runner'
import { EncodedPacketSink, FilePathSource, Input, MP4 } from 'mediabunny'
import whatsappConfig from '#config/whatsapp'
import { CallRecorder, recordingAbsolutePath } from '#services/whatsapp/call_recorder'
import { parseSps } from '#services/whatsapp/call_video_recorder'

/**
 * H.264 sintético mínimo (Baseline, um macrobloco 16x16): SPS, PPS, um IDR
 * em I_PCM e quadros P só com "skip". Basta para testar o muxer sem encoder.
 */
class BitWriter {
  private bits: number[] = []
  u(n: number, value: number) {
    for (let i = n - 1; i >= 0; i--) this.bits.push((value >> i) & 1)
  }
  ue(value: number) {
    const v = value + 1
    const len = Math.floor(Math.log2(v))
    this.u(len, 0)
    this.u(len + 1, v)
  }
  se(value: number) {
    this.ue(value <= 0 ? -2 * value : 2 * value - 1)
  }
  align() {
    while (this.bits.length % 8) this.bits.push(0)
  }
  bytes(values: number[]) {
    this.align()
    for (const b of values) this.u(8, b)
  }
  trailing() {
    this.bits.push(1)
    this.align()
  }
  nal(header: number) {
    const raw: number[] = []
    for (let i = 0; i < this.bits.length; i += 8) {
      raw.push(Number.parseInt(this.bits.slice(i, i + 8).join(''), 2))
    }
    // Prevenção de emulação (00 00 0x → 00 00 03 0x).
    const out = [header]
    let zeros = 0
    for (const b of raw) {
      if (zeros >= 2 && b <= 3) {
        out.push(3)
        zeros = 0
      }
      out.push(b)
      zeros = b === 0 ? zeros + 1 : 0
    }
    return Buffer.from([0, 0, 0, 1, ...out])
  }
}

function sps(widthMbs = 1, heightMbs = 1) {
  const w = new BitWriter()
  w.u(8, 66) // Baseline
  w.u(8, 0xc0)
  w.u(8, 30)
  w.ue(0) // sps_id
  w.ue(0) // log2_max_frame_num_minus4
  w.ue(0) // poc_type
  w.ue(0) // log2_max_poc_lsb_minus4
  w.ue(1) // max_num_ref_frames
  w.u(1, 0)
  w.ue(widthMbs - 1)
  w.ue(heightMbs - 1)
  w.u(1, 1) // frame_mbs_only
  w.u(1, 1) // direct_8x8
  w.u(1, 0) // sem corte
  w.u(1, 0) // sem VUI
  w.trailing()
  return w.nal(0x67)
}

function pps() {
  const w = new BitWriter()
  w.ue(0)
  w.ue(0)
  w.u(1, 0) // CAVLC
  w.u(1, 0)
  w.ue(0)
  w.ue(0)
  w.ue(0)
  w.u(1, 0)
  w.u(2, 0)
  w.se(0)
  w.se(0)
  w.se(0)
  w.u(1, 1) // deblocking_filter_control_present
  w.u(1, 0)
  w.u(1, 0)
  w.trailing()
  return w.nal(0x68)
}

function idr() {
  const w = new BitWriter()
  w.ue(0) // first_mb
  w.ue(7) // I
  w.ue(0) // pps_id
  w.u(4, 0) // frame_num
  w.ue(0) // idr_pic_id
  w.u(4, 0) // poc_lsb
  w.u(1, 0)
  w.u(1, 0)
  w.se(0) // slice_qp_delta
  w.ue(1) // sem deblocking
  w.ue(25) // I_PCM
  w.bytes(new Array(384).fill(0x80))
  w.trailing()
  return w.nal(0x65)
}

function pFrame(n: number) {
  const w = new BitWriter()
  w.ue(0)
  w.ue(5) // P
  w.ue(0)
  w.u(4, n % 16)
  w.u(4, (2 * n) % 16)
  w.u(1, 0)
  w.u(1, 0)
  w.u(1, 0)
  w.se(0)
  w.ue(1)
  w.ue(1) // mb_skip_run
  w.trailing()
  return w.nal(0x41)
}

const keyframe = () => Buffer.concat([sps(), pps(), idr()])
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const SESSION = 'test-call-video'

test.group('Gravação de vídeo das ligações', (group) => {
  group.each.teardown(async () => {
    await rm(join(whatsappConfig.mediaPath, SESSION), { recursive: true, force: true })
  })

  test('lê resolução e codec do SPS', ({ assert }) => {
    const parsed = parseSps(sps(40, 30).subarray(4))
    assert.deepEqual(parsed, { width: 640, height: 480, codec: 'avc1.42C01E' })
    assert.deepEqual(parseSps(sps().subarray(4)), {
      width: 16,
      height: 16,
      codec: 'avc1.42C01E',
    })
  })

  test('grava cada lado num MP4 legível, começando no keyframe', async ({ assert }) => {
    const recorder = await CallRecorder.create(SESSION, 'VIDEO1')
    await wait(120)

    // Antes do keyframe: pede um (false) e não grava.
    assert.isFalse(recorder.pushVideo('peer', pFrame(1)))
    assert.isTrue(recorder.pushVideo('peer', keyframe(), 90))
    for (let i = 1; i <= 10; i++) {
      await wait(30)
      assert.isTrue(recorder.pushVideo('peer', pFrame(i)))
    }
    // Keyframe sem SPS/PPS: o gravador repete os últimos.
    assert.isTrue(recorder.pushVideo('peer', idr()))

    const result = await recorder.stop()
    const peer = result.video.peer!
    assert.exists(peer)
    assert.isUndefined(result.video.local)
    assert.equal(peer.frames, 12)
    assert.equal(peer.width, 16)
    assert.isAtLeast(peer.offsetMs, 100)
    assert.isAbove(peer.size, 0)

    const input = new Input({
      formats: [MP4],
      source: new FilePathSource(recordingAbsolutePath(peer.path)),
    })
    const track = (await input.getPrimaryVideoTrack())!
    assert.exists(track)
    assert.equal(track.codec, 'avc')
    assert.equal(track.codedWidth, 16)
    assert.equal(track.codedHeight, 16)
    const codecString = await track.getCodecParameterString()
    assert.equal(codecString?.toUpperCase(), 'AVC1.42C01E')
    assert.equal(track.rotation, 90)

    const sink = new EncodedPacketSink(track)
    const packets = []
    for await (const packet of sink.packets()) packets.push(packet)
    assert.lengthOf(packets, 12)
    assert.equal(packets[0].type, 'key')
    assert.equal(packets[0].timestamp, 0)
    assert.equal(packets.at(-1)!.type, 'key')
    // Horários crescentes, seguindo o relógio (~30 ms entre imagens).
    for (let i = 1; i < packets.length; i++) {
      assert.isAbove(packets[i].timestamp, packets[i - 1].timestamp)
    }
    assert.isAbove(packets.at(-1)!.timestamp, 0.2)
    input.dispose()
  })

  test('ligação só de voz não gera vídeo', async ({ assert }) => {
    const recorder = await CallRecorder.create(SESSION, 'VOICE1')
    await wait(70)
    const result = await recorder.stop()
    assert.deepEqual(result.video, {})
  })
})
