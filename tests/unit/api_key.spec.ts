import { test } from '@japa/runner'
import { apiKeyFromHeaders, isValidApiKey } from '#services/api_key'

test.group('Chave da API', () => {
  test('lê Authorization: Bearer e X-Api-Key', ({ assert }) => {
    assert.equal(apiKeyFromHeaders({ authorization: 'Bearer  abc ' }), 'abc')
    assert.equal(apiKeyFromHeaders({ authorization: 'bearer abc' }), 'abc')
    assert.equal(apiKeyFromHeaders({ 'x-api-key': 'xyz' }), 'xyz')
    assert.equal(apiKeyFromHeaders({ 'x-api-key': ['xyz', 'outra'] }), 'xyz')
    assert.equal(apiKeyFromHeaders({}), '')
  })

  test('o Bearer tem prioridade sobre X-Api-Key', ({ assert }) => {
    assert.equal(apiKeyFromHeaders({ 'authorization': 'Bearer abc', 'x-api-key': 'xyz' }), 'abc')
  })

  test('compara com a chave esperada', ({ assert }) => {
    assert.isTrue(isValidApiKey('segredo', 'segredo'))
    assert.isFalse(isValidApiKey('outro', 'segredo'))
    assert.isFalse(isValidApiKey('', 'segredo'))
    assert.isFalse(isValidApiKey('segredo', ''))
  })
})
