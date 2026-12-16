/**
 * Opções de coluna reutilizadas pelos models.
 */

/**
 * Coluna `jsonb`. O driver `pg` já devolve o valor decodificado, mas grava
 * arrays como array do Postgres: por isso a gravação sempre serializa.
 */
export const jsonColumn = {
  prepare: (value: unknown) =>
    value === null || value === undefined ? null : JSON.stringify(value),
}

/** Coluna `bigint`: o `pg` devolve string para não perder precisão. */
export const bigintColumn = {
  consume: (value: string | number | null) => (value === null ? null : Number(value)),
}
