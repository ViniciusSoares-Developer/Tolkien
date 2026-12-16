import { createHash, timingSafeEqual } from 'node:crypto'

/** Compara dois segredos em tempo constante (o hash iguala os tamanhos). */
export function secureCompare(given: string, expected: string) {
  const a = createHash('sha256').update(given).digest()
  const b = createHash('sha256').update(expected).digest()
  return timingSafeEqual(a, b)
}
