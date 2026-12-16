import { test } from '@japa/runner'
import logsConfig from '#config/logs'
import { prepareData } from '#services/logs/activity_log'
import { appLogToLog, whatsappEventToLog } from '#services/logs/log_sources'

test.group('Log geral: limpeza dos dados', () => {
  test('oculta campos sensíveis em qualquer nível', ({ assert }) => {
    const out = prepareData({
      user: 'ana',
      password: '123',
      nested: { apiKey: 'k', authorization: 'Bearer x', ok: 1 },
      list: [{ token: 't', name: 'n' }],
    }) as Record<string, any>
    assert.equal(out.user, 'ana')
    assert.equal(out.password, '[oculto]')
    assert.equal(out.nested.apiKey, '[oculto]')
    assert.equal(out.nested.authorization, '[oculto]')
    assert.equal(out.nested.ok, 1)
    assert.equal(out.list[0].token, '[oculto]')
    assert.equal(out.list[0].name, 'n')
  })

  test('troca "." e "$" das chaves e converte tipos não JSON', ({ assert }) => {
    const out = prepareData({ 'a.b': 1, '$set': 2, 'big': 10n, 'when': new Date(0) }) as Record<
      string,
      unknown
    >
    assert.equal(out.a_b, 1)
    assert.equal(out._set, 2)
    assert.notProperty(out, 'a.b')
    assert.doesNotThrow(() => JSON.stringify(out))
  })

  test('corta dados acima do limite', ({ assert }) => {
    const out = prepareData({ items: Array.from({ length: 90 }, () => 'x'.repeat(3000)) }) as {
      truncated?: boolean
      preview?: string
    }
    assert.isTrue(out.truncated)
    assert.isAtMost(out.preview!.length, logsConfig.maxDataBytes)
  })

  test('undefined continua undefined', ({ assert }) => {
    assert.isUndefined(prepareData(undefined))
  })
})

test.group('Log geral: origem dos registros', () => {
  test('eventos do WhatsApp viram registros categorizados', ({ assert }) => {
    const upsert = whatsappEventToLog('s1', 'messages.upsert', [{ id: 1 }, { id: 2 }])!
    assert.equal(upsert.category, 'message')
    assert.equal(upsert.sessionKey, 's1')
    assert.include(upsert.message, '(2)')

    const loggedOut = whatsappEventToLog('s1', 'connection.update', { status: 'logged_out' })!
    assert.equal(loggedOut.category, 'connection')
    assert.equal(loggedOut.level, 'warn')

    const qr = whatsappEventToLog('s1', 'connection.qr', { qr: 'segredo' })!
    assert.isUndefined(qr.data)

    assert.isNull(whatsappEventToLog('s1', 'presence.update', {}))
    assert.equal(whatsappEventToLog('s1', 'evento.novo', {})!.category, 'system')
  })

  test('logs da aplicação respeitam o nível mínimo e inferem a categoria', ({ assert }) => {
    const bindings = { pid: 1, hostname: 'h', module: 'queue' }
    assert.isNull(appLogToLog({ level: 20, message: 'debug', bindings }, 'info'))

    const entry = appLogToLog(
      { level: 50, message: 'whatsapp ligações: falha', bindings, object: { key: 'abc' } },
      'info'
    )!
    assert.equal(entry.level, 'error')
    assert.equal(entry.category, 'call')
    assert.equal(entry.sessionKey, 'abc')
    assert.notProperty(entry.data as object, 'pid')
    assert.notProperty(entry.data as object, 'hostname')

    assert.equal(
      appLogToLog({ level: 30, message: 'terapia', bindings: {} }, 'info')!.category,
      'system'
    )
  })
})
