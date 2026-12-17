/*
|--------------------------------------------------------------------------
| Environment variables service
|--------------------------------------------------------------------------
|
| The `Env.create` method creates an instance of the Env service. The
| service validates the environment variables and also cast values
| to JavaScript data types.
|
*/

import { Env } from '@adonisjs/core/env'

export default await Env.create(new URL('../', import.meta.url), {
  // Node
  NODE_ENV: Env.schema.enum(['development', 'production', 'test'] as const),
  PORT: Env.schema.number(),
  HOST: Env.schema.string({ format: 'host' }),
  LOG_LEVEL: Env.schema.string(),

  // App
  APP_KEY: Env.schema.secret(),
  /** Chave para entrar na aplicação (tela de login) */
  APP_ACCESS_KEY: Env.schema.secret(),
  // URL pública do app (usada nos exemplos da documentação da API)
  APP_URL: Env.schema.string.optional(),
  // Chave da API REST (/api/v1). Sem ela a API fica desligada.
  API_KEY: Env.schema.secret.optional(),

  // Session
  SESSION_DRIVER: Env.schema.enum(['cookie', 'memory', 'database'] as const),

  // Database
  DB_DATABASE: Env.schema.string(),

  REDIS_HOST: Env.schema.string({ format: 'host' }),
  REDIS_PORT: Env.schema.number(),
  REDIS_PASSWORD: Env.schema.secret.optional(),

  /*
  |----------------------------------------------------------
  | Variables for configuring database connection
  |----------------------------------------------------------
  */
  DB_HOST: Env.schema.string({ format: 'host' }),
  DB_PORT: Env.schema.number(),
  DB_USER: Env.schema.string(),
  DB_PASSWORD: Env.schema.string.optional(),

  // WhatsApp: chave AES-256 (32 bytes em base64) para criptografar a autenticação.
  // Sem ela, a chave é lida do arquivo em WHATSAPP_ENCRYPTION_KEY_FILE (Docker).
  // Para trocar sem perder dados: node ace whatsapp:rotate-key
  WHATSAPP_ENCRYPTION_KEY: Env.schema.secret.optional(),
  WHATSAPP_ENCRYPTION_KEY_FILE: Env.schema.string.optional(),
  // WhatsApp: chave AES-256 (32 bytes em base64), diferente da anterior, para o
  // conteúdo das mensagens e o índice da busca. Mesmo esquema: valor ou arquivo.
  WHATSAPP_MESSAGE_ENCRYPTION_KEY: Env.schema.secret.optional(),
  WHATSAPP_MESSAGE_ENCRYPTION_KEY_FILE: Env.schema.string.optional(),

  // WhatsApp: mídias baixadas em disco
  WHATSAPP_MEDIA_PATH: Env.schema.string.optional(),
  WHATSAPP_DOWNLOAD_HISTORY_MEDIA: Env.schema.boolean.optional(),
  WHATSAPP_MEDIA_MAX_MB: Env.schema.number.optional(),

  // WhatsApp: eventos em tempo real via Redis Pub/Sub para sistemas externos
  WHATSAPP_PUBSUB_ENABLED: Env.schema.boolean.optional(),
  WHATSAPP_PUBSUB_PREFIX: Env.schema.string.optional(),

  // WhatsApp: nome exibido em "Aparelhos conectados" no celular
  WHATSAPP_DEVICE_NAME: Env.schema.string.optional(),

  // WhatsApp: ligações de voz e vídeo pela interface (baileys-voip)
  WHATSAPP_CALLS_ENABLED: Env.schema.boolean.optional(),

  // Cache das consultas no Redis (telas e API)
  CACHE_ENABLED: Env.schema.boolean.optional(),

  // Log geral no MongoDB (tela "Logs"). Sem MONGODB_URL o log fica desligado.
  MONGODB_URL: Env.schema.string.optional(),
  MONGODB_DATABASE: Env.schema.string.optional(),
  LOGS_RETENTION_DAYS: Env.schema.number.optional(),
  LOGS_APP_LEVEL: Env.schema.enum.optional(['debug', 'info', 'warn', 'error'] as const),
})
