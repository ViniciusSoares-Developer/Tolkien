/**
 * Tokenização e busca no texto das mensagens, sem depender do banco.
 *
 * O texto das mensagens é salvo criptografado, então o PostgreSQL não consegue
 * mais indexá-lo. A busca usa um blind index (veja `message_cipher.ts`): cada
 * termo do texto vira um HMAC, e a busca compara HMACs. Este módulo decide
 * quais são os termos:
 *
 *  - minúsculas, sem acentos (`Ação` → `acao`);
 *  - separa em letras/números; descarta termos com 1 caractere ou mais de 64;
 *  - descarta palavras muito comuns (stopwords), que não ajudam a achar nada
 *    e repetiriam o mesmo HMAC em quase toda mensagem;
 *  - reduz o plural (`boletos` → `boleto`, `ligações` → `ligacao`), para que
 *    a busca pelo singular ache o plural e vice-versa.
 *
 * A mesma função gera os termos do texto salvo e os da busca: o que importa é
 * os dois lados ficarem iguais, não o radical estar gramaticalmente correto.
 */

/** Palavras ignoradas (português e inglês). Mudar a lista exige reindexar. */
// prettier-ignore
const STOPWORDS = new Set([
  // português
  'ao', 'aos', 'as', 'com', 'da', 'das', 'de', 'do', 'dos', 'em', 'na', 'nas', 'no', 'nos',
  'os', 'ou', 'um', 'uma', 'uns', 'umas', 'que', 'se', 'por', 'pra', 'pro', 'para', 'pelo',
  'pela', 'pelos', 'pelas', 'num', 'numa', 'me', 'te', 'lhe',
  // inglês
  'an', 'and', 'the', 'of', 'to', 'in', 'on', 'at', 'is', 'it', 'or', 'for',
])

const MIN_LENGTH = 2
const MAX_LENGTH = 64

/** Minúsculas e sem acentos/diacríticos. */
export function normalizeText(text: string) {
  return text
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
}

/** Plural → singular (regras simples, aplicadas ao texto já sem acentos). */
export function stem(word: string) {
  if (word.length <= 3 || !word.endsWith('s') || /\d/.test(word)) return word
  const rules: [RegExp, string][] = [
    [/oes$/, 'ao'], // ligações → ligacao
    [/aes$/, 'ao'], // pães → pao
    [/ais$/, 'al'], // animais → animal
    [/eis$/, 'el'], // papéis → papel
    [/ois$/, 'ol'], // lençóis → lencol
    [/ns$/, 'm'], // itens → item
    [/(r|z)es$/, '$1'], // flores → flor, vezes → vez
    [/ss$/, 'ss'], // express (não é plural)
    [/s$/, ''], // boletos → boleto
  ]
  for (const [pattern, replacement] of rules) {
    if (pattern.test(word)) return word.replace(pattern, replacement)
  }
  return word
}

/** Palavras normalizadas do texto, na ordem, sem filtrar. */
function rawWords(text: string) {
  return normalizeText(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
}

/** Termo indexável já reduzido, ou `null` se a palavra é descartada. */
export function termOf(word: string): string | null {
  const normalized = rawWords(word)[0]
  if (!normalized || normalized.length < MIN_LENGTH || normalized.length > MAX_LENGTH) return null
  if (STOPWORDS.has(normalized)) return null
  return stem(normalized)
}

/** Termos únicos do texto: o que vai para o blind index. */
export function tokenize(text: string): string[] {
  const terms = new Set<string>()
  for (const word of rawWords(text)) {
    const term = termOf(word)
    if (term) terms.add(term)
  }
  return [...terms]
}

/* ------------------------------ Busca ------------------------------ */

/** Uma alternativa da busca (as alternativas são separadas por `or`). */
export interface SearchClause {
  /** Termos obrigatórios (inclui os das frases). */
  required: string[]
  /** Termos que não podem aparecer. */
  excluded: string[]
  /** Frases exatas, normalizadas (conferidas no texto descriptografado). */
  phrases: string[]
}

export interface ParsedSearch {
  clauses: SearchClause[]
  /** Todos os termos positivos, para destacar no trecho. */
  highlight: Set<string>
}

/**
 * Interpreta a busca no estilo "busca na web":
 * `"frase exata"`, `-excluir`, `a or b` e palavras soltas (todas obrigatórias).
 * Alternativas sem nenhum termo positivo são descartadas.
 */
export function parseSearch(q: string): ParsedSearch {
  const parts = q.match(/-?"[^"]*"?|\S+/g) ?? []
  const groups: string[][] = [[]]
  for (const part of parts) {
    if (/^or$/i.test(part)) groups.push([])
    else groups[groups.length - 1].push(part)
  }

  const highlight = new Set<string>()
  const clauses: SearchClause[] = []
  for (const group of groups) {
    const clause: SearchClause = { required: [], excluded: [], phrases: [] }
    for (let part of group) {
      const negative = part.startsWith('-') && part.length > 1
      if (negative) part = part.slice(1)

      if (part.startsWith('"')) {
        const phrase = part.replace(/^"|"$/g, '')
        const terms = tokenize(phrase)
        if (negative) {
          // "-frase": exclui pelos termos (não há como conferir a frase só pelo índice)
          if (terms.length === 1) clause.excluded.push(terms[0])
          continue
        }
        clause.required.push(...terms)
        const normalized = rawWords(phrase).join(' ')
        if (rawWords(phrase).length > 1) clause.phrases.push(normalized)
        terms.forEach((t) => highlight.add(t))
        continue
      }

      for (const word of rawWords(part)) {
        const term = termOf(word)
        if (!term) continue
        if (negative) clause.excluded.push(term)
        else {
          clause.required.push(term)
          highlight.add(term)
        }
      }
    }
    clause.required = [...new Set(clause.required)]
    clause.excluded = [...new Set(clause.excluded)]
    if (clause.required.length) clauses.push(clause)
  }
  return { clauses, highlight }
}

/**
 * O texto (descriptografado) atende a busca? Confere tudo de novo, inclusive
 * as frases exatas, que o blind index sozinho não consegue verificar.
 */
export function matchesSearch(text: string, search: ParsedSearch) {
  const terms = new Set(tokenize(text))
  const flat = ` ${rawWords(text).join(' ')} `
  return search.clauses.some(
    (c) =>
      c.required.every((t) => terms.has(t)) &&
      !c.excluded.some((t) => terms.has(t)) &&
      c.phrases.every((p) => flat.includes(` ${p} `))
  )
}

/**
 * Relevância simples: quantas palavras do texto são termos da busca, em
 * proporção ao tamanho do texto (mensagens curtas e diretas ficam na frente).
 */
export function rankText(text: string, search: ParsedSearch) {
  const words = rawWords(text)
  if (!words.length) return 0
  const hits = words.filter((w) => {
    const term = termOf(w)
    return term !== null && search.highlight.has(term)
  }).length
  return Math.round((hits / Math.sqrt(words.length)) * 10_000) / 10_000
}

/**
 * Trecho da mensagem em volta do primeiro termo encontrado, com os termos
 * entre `start` e `stop` (como o `ts_headline` do PostgreSQL fazia).
 */
export function snippetOf(
  text: string,
  search: ParsedSearch,
  { start = '«', stop = '»', maxWords = 35, before = 10 } = {}
) {
  const words = text.split(/\s+/).filter(Boolean)
  const isHit = (word: string) => {
    // A palavra pode vir com pontuação ("boleto," ou "(via)"): destaca só a parte com letras.
    const term = termOf(word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
    return term !== null && search.highlight.has(term)
  }
  const first = Math.max(
    0,
    words.findIndex((w) => isHit(w))
  )
  const from =
    words.length <= maxWords ? 0 : Math.max(0, Math.min(first - before, words.length - maxWords))
  const slice = words.slice(from, from + maxWords).map((word) => {
    if (!isHit(word)) return word
    const match = word.match(/^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u)!
    return `${match[1]}${start}${match[2]}${stop}${match[3]}`
  })
  return (from > 0 ? '… ' : '') + slice.join(' ') + (from + maxWords < words.length ? ' …' : '')
}
