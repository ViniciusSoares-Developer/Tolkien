import { randomBytes } from 'node:crypto'
import { test } from '@japa/runner'
import {
  blindIndexWith,
  deriveMessageKeys,
  openWith,
  sealWith,
  termHashWith,
  type MessageRef,
} from '#services/whatsapp/message_cipher'
import {
  matchesSearch,
  parseSearch,
  snippetOf,
  stem,
  tokenize,
} from '#services/whatsapp/message_search'

const ref: MessageRef = {
  sessionKey: 'loja',
  chatJid: '5511999999999@s.whatsapp.net',
  messageId: '3EB0C431C26A1D9F5E21',
  fromMe: false,
}

test.group('Mensagens: tokenização', () => {
  test('normaliza acentos e caixa, descarta stopwords e termos curtos', ({ assert }) => {
    assert.deepEqual(tokenize('Ação de COBRANÇA: o boleto é da Maria!'), [
      'acao',
      'cobranca',
      'boleto',
      'maria',
    ])
  })

  test('reduz o plural', ({ assert }) => {
    assert.equal(stem('boletos'), 'boleto')
    assert.equal(stem('ligacoes'), 'ligacao')
    assert.equal(stem('animais'), 'animal')
    assert.equal(stem('papeis'), 'papel')
    assert.equal(stem('itens'), 'item')
    assert.equal(stem('flores'), 'flor')
    assert.equal(stem('mes'), 'mes')
    assert.deepEqual(tokenize('Ligações'), tokenize('ligação'))
  })
})

test.group('Mensagens: busca', () => {
  test('palavras soltas são todas obrigatórias', ({ assert }) => {
    const search = parseSearch('segunda via boletos')
    assert.deepEqual(search.clauses, [
      { required: ['segunda', 'via', 'boleto'], excluded: [], phrases: [] },
    ])
    assert.isTrue(matchesSearch('Oi, preciso da segunda via do boleto', search))
    assert.isFalse(matchesSearch('Oi, preciso do boleto', search))
  })

  test('frase exata, exclusão e or', ({ assert }) => {
    const search = parseSearch('"segunda via" -pix or fatura')
    assert.lengthOf(search.clauses, 2)
    assert.deepEqual(search.clauses[0], {
      required: ['segunda', 'via'],
      excluded: ['pix'],
      phrases: ['segunda via'],
    })
    assert.isTrue(matchesSearch('a segunda via do boleto', search))
    assert.isFalse(matchesSearch('a via segunda do boleto', search))
    assert.isFalse(matchesSearch('segunda via no pix', search))
    assert.isTrue(matchesSearch('mandei a fatura', search))
  })

  test('busca só com exclusões ou stopwords não tem alternativas', ({ assert }) => {
    assert.lengthOf(parseSearch('-pix').clauses, 0)
    assert.lengthOf(parseSearch('de da do').clauses, 0)
  })

  test('trecho destaca os termos, mesmo com pontuação e plural', ({ assert }) => {
    const search = parseSearch('boleto')
    assert.equal(snippetOf('Mandei os boletos, ok?', search), 'Mandei os «boletos», ok?')

    const long = `${'palavra '.repeat(40)}boleto ${'fim '.repeat(40)}`
    const snippet = snippetOf(long, search, { maxWords: 5, before: 2 })
    assert.equal(snippet, '… palavra palavra «boleto» fim fim …')
  })
})

test.group('Mensagens: criptografia', () => {
  const keys = deriveMessageKeys(randomBytes(32))

  test('o texto abre com a mesma chave e a mesma mensagem', ({ assert }) => {
    const payload = sealWith(keys, 'text', ref, 'Olá, tudo bem?')!
    assert.notInclude(payload, 'Olá')
    assert.equal(openWith(keys, 'text', ref, payload), 'Olá, tudo bem?')
    // IV aleatório: o mesmo texto não gera o mesmo valor
    assert.notEqual(sealWith(keys, 'text', ref, 'Olá, tudo bem?'), payload)
    assert.isNull(sealWith(keys, 'text', ref, null))
    assert.equal(openWith(keys, 'transcript', ref, sealWith(keys, 'transcript', ref, '')), '')
  })

  test('o AAD impede abrir em outra mensagem, outro campo ou com outra chave', ({ assert }) => {
    const payload = sealWith(keys, 'text', ref, 'segredo')!
    assert.throws(() => openWith(keys, 'text', { ...ref, messageId: 'OUTRA' }, payload))
    assert.throws(() => openWith(keys, 'text', { ...ref, fromMe: true }, payload))
    assert.throws(() => openWith(keys, 'transcript', ref, payload))
    assert.throws(() => openWith(deriveMessageKeys(randomBytes(32)), 'text', ref, payload))
  })

  test('chaves derivadas são distintas e determinísticas', ({ assert }) => {
    const master = randomBytes(32)
    const a = deriveMessageKeys(master)
    const b = deriveMessageKeys(master)
    assert.isTrue(a.content.equals(b.content))
    assert.isFalse(a.content.equals(a.index))
    assert.isFalse(a.content.equals(master))
  })

  test('blind index: determinístico, por sessão e sem o termo em claro', ({ assert }) => {
    const index = blindIndexWith(keys, 'loja', 'Segunda via dos boletos')!
    assert.lengthOf(index, 3)
    assert.include(index, termHashWith(keys, 'loja', 'boleto'))
    assert.notInclude(index.join(), 'boleto')
    assert.match(index[0], /^[\w-]{22}$/)
    assert.notEqual(termHashWith(keys, 'outra', 'boleto'), termHashWith(keys, 'loja', 'boleto'))
    assert.notEqual(
      termHashWith(deriveMessageKeys(randomBytes(32)), 'loja', 'boleto'),
      termHashWith(keys, 'loja', 'boleto')
    )
    assert.isNull(blindIndexWith(keys, 'loja', 'de da do'))
    assert.isNull(blindIndexWith(keys, 'loja', null))
  })
})
