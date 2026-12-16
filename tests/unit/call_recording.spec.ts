import { createServer, type IncomingMessage } from 'node:http'
import type { AddressInfo } from 'node:net'
import { readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from '@japa/runner'
import whatsappConfig from '#config/whatsapp'
import type WhatsappAiSetting from '#models/whatsapp_ai_setting'
import { AiError, transcriptionTarget } from '#services/whatsapp/ai_client'
import { transcribeRecording } from '#services/whatsapp/call_analysis'
import { CallRecorder, recordingAbsolutePath } from '#services/whatsapp/call_recorder'

const SESSION = 'test-call-recording'
const FRAME = 960

/** Quadro de 60 ms com todas as amostras iguais a `value`. */
function frame(value: number) {
  const samples = new Int16Array(FRAME).fill(value)
  return Buffer.from(samples.buffer)
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function fakeSettings(overrides: Record<string, unknown>) {
  return {
    provider: 'local',
    host: '127.0.0.1',
    port: 1,
    baseUrl: null,
    transcriptionBaseUrl: null,
    transcriptionModel: null,
    plainApiKey: 'provider-key',
    plainTranscriptionApiKey: null,
    ...overrides,
  } as unknown as WhatsappAiSetting
}

function readBody(request: IncomingMessage) {
  return new Promise<string>((resolve) => {
    const chunks: Buffer[] = []
    request.on('data', (c: Buffer) => chunks.push(c))
    request.on('end', () => resolve(Buffer.concat(chunks).toString('latin1')))
  })
}

test.group('Gravação de ligações', (group) => {
  group.each.teardown(async () => {
    await rm(join(whatsappConfig.mediaPath, SESSION), { recursive: true, force: true })
  })

  test('grava um WAV estéreo com você à esquerda e o contato à direita', async ({ assert }) => {
    const recorder = await CallRecorder.create(SESSION, 'CALL1')
    for (let i = 0; i < 8; i++) {
      recorder.pushLocal(frame(1000))
      recorder.pushRemote(frame(-2000))
      await wait(60)
    }
    const result = await recorder.stop()

    const wav = await readFile(recordingAbsolutePath(recorder.relativePath))
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF')
    assert.equal(wav.toString('ascii', 8, 12), 'WAVE')
    assert.equal(wav.readUInt16LE(22), 2) // estéreo
    assert.equal(wav.readUInt32LE(24), 16_000)
    assert.equal(wav.readUInt32LE(40), wav.length - 44) // tamanho dos dados corrigido
    assert.equal(wav.readUInt32LE(4), wav.length - 8)
    assert.equal(result.bytes, wav.length)
    assert.equal((wav.length - 44) % (FRAME * 4), 0) // quadros inteiros

    // Primeiro quadro: esquerda = nós, direita = contato.
    assert.equal(wav.readInt16LE(44), 1000)
    assert.equal(wav.readInt16LE(46), -2000)
  })

  test('preenche com silêncio o lado que não mandou áudio', async ({ assert }) => {
    const recorder = await CallRecorder.create(SESSION, 'CALL2')
    recorder.pushRemote(frame(500))
    await wait(250)
    await recorder.stop()

    const wav = await readFile(recordingAbsolutePath(recorder.relativePath))
    assert.isAbove(wav.length - 44, FRAME * 4 * 2) // vários quadros
    assert.equal(wav.readInt16LE(44), 0) // nosso lado: silêncio
    assert.equal(wav.readInt16LE(46), 500)
    // Do segundo quadro em diante, os dois lados ficam em silêncio.
    assert.equal(wav.readInt16LE(44 + FRAME * 4 + 2), 0)
  })

  test('transcreve cada canal e monta o diálogo por horário', async ({ assert }) => {
    const seen: { auth?: string; file: string }[] = []
    const server = createServer(async (request, response) => {
      const body = await readBody(request)
      const file = /filename="([^"]+)"/.exec(body)?.[1] ?? ''
      seen.push({ auth: request.headers.authorization, file })
      const segments = file.includes('local')
        ? [{ start: 0, end: 1, text: 'Alô, tudo bem?' }]
        : [{ start: 1.5, end: 3, text: 'Tudo ótimo, e você?' }]
      response.setHeader('Content-Type', 'application/json')
      response.end(JSON.stringify({ text: '', segments }))
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const { port } = server.address() as AddressInfo

    try {
      const recorder = await CallRecorder.create(SESSION, 'CALL3')
      for (let i = 0; i < 4; i++) {
        recorder.pushLocal(frame(3000))
        recorder.pushRemote(frame(3000))
        await wait(60)
      }
      await recorder.stop()

      const settings = fakeSettings({ port })
      const dialogue = await transcribeRecording(
        settings,
        recordingAbsolutePath(recorder.relativePath),
        'CALL3'
      )
      assert.equal(dialogue, '[00:00] Você: Alô, tudo bem?\n[00:01] Contato: Tudo ótimo, e você?')
      assert.lengthOf(seen, 2)
      // Endereço do próprio provedor: usa a chave do provedor.
      assert.equal(seen[0].auth, 'Bearer provider-key')
    } finally {
      server.close()
    }
  })

  test('pula o canal em silêncio', async ({ assert }) => {
    let requests = 0
    const server = createServer(async (request, response) => {
      await readBody(request)
      requests++
      response.setHeader('Content-Type', 'application/json')
      response.end(JSON.stringify({ segments: [{ start: 0, end: 1, text: 'Oi' }] }))
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const { port } = server.address() as AddressInfo

    try {
      const recorder = await CallRecorder.create(SESSION, 'CALL4')
      recorder.pushRemote(frame(3000))
      await wait(120)
      await recorder.stop()
      const dialogue = await transcribeRecording(
        fakeSettings({ port }),
        recordingAbsolutePath(recorder.relativePath),
        'CALL4'
      )
      assert.equal(requests, 1)
      assert.equal(dialogue, '[00:00] Contato: Oi')
    } finally {
      server.close()
    }
  })
})

test.group('Destino da transcrição', () => {
  test('Anthropic sem URL de transcrição dá erro claro', ({ assert }) => {
    assert.throws(
      () => transcriptionTarget(fakeSettings({ provider: 'anthropic' })),
      /não transcreve áudio/
    )
    try {
      transcriptionTarget(fakeSettings({ provider: 'anthropic' }))
    } catch (error) {
      assert.instanceOf(error, AiError)
      assert.isFalse((error as AiError).retryable)
    }
  })

  test('URL própria não recebe a chave do provedor', ({ assert }) => {
    const target = transcriptionTarget(
      fakeSettings({ provider: 'openai', transcriptionBaseUrl: 'https://stt.exemplo.com/v1/' })
    )
    assert.equal(target.baseUrl, 'https://stt.exemplo.com/v1')
    assert.isNull(target.apiKey)
    assert.equal(target.model, 'whisper-1')
  })

  test('URL própria usa a chave de transcrição', ({ assert }) => {
    const target = transcriptionTarget(
      fakeSettings({
        provider: 'anthropic',
        transcriptionBaseUrl: 'https://stt.exemplo.com/v1',
        plainTranscriptionApiKey: 'stt-key',
        transcriptionModel: 'whisper-large-v3',
      })
    )
    assert.equal(target.apiKey, 'stt-key')
    assert.equal(target.model, 'whisper-large-v3')
  })

  test('OpenAI sem URL própria usa o endereço e a chave do provedor', ({ assert }) => {
    const target = transcriptionTarget(fakeSettings({ provider: 'openai' }))
    assert.equal(target.baseUrl, 'https://api.openai.com/v1')
    assert.equal(target.apiKey, 'provider-key')
  })
})
