import env from '#start/env'

/**
 * Log geral no MongoDB, exibido na tela "Logs". Sem `MONGODB_URL` fica
 * desligado (o resto do sistema funciona igual).
 */
const logsConfig = {
  enabled: !!env.get('MONGODB_URL'),
  url: env.get('MONGODB_URL') ?? '',
  database: env.get('MONGODB_DATABASE', 'tolkien'),
  collection: 'logs',
  /** Cada registro expira depois disso (índice TTL no MongoDB). */
  retentionDays: env.get('LOGS_RETENTION_DAYS', 30),
  /** Nível mínimo dos logs da aplicação (pino) copiados para o MongoDB. */
  appLevel: env.get('LOGS_APP_LEVEL', 'info'),
  /** Grava em lotes: a cada intervalo ou quando o lote enche. */
  flushIntervalMs: 1_000,
  batchSize: 200,
  /** Registros guardados em memória com o MongoDB fora; acima disso, descarta os mais antigos. */
  maxBuffered: 10_000,
  /** Tamanho máximo do campo `data` de um registro (JSON). */
  maxDataBytes: 16 * 1024,
}

export default logsConfig
