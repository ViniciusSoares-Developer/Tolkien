import { isAbsolute } from 'node:path'
import env from '#start/env'
import app from '@adonisjs/core/services/app'

const mediaPath = env.get('WHATSAPP_MEDIA_PATH') || 'storage/whatsapp'

const whatsappConfig = {
  /** Pasta onde as mídias recebidas/enviadas são gravadas */
  mediaPath: isAbsolute(mediaPath) ? mediaPath : app.makePath(mediaPath),

  /** Baixar também as mídias que chegam pelo histórico (sincronização inicial) */
  downloadHistoryMedia: env.get('WHATSAPP_DOWNLOAD_HISTORY_MEDIA', true),

  /** Arquivos maiores que isso não são baixados (status "skipped") */
  mediaMaxBytes: env.get('WHATSAPP_MEDIA_MAX_MB', 100) * 1024 * 1024,

  /**
   * Nome exibido em "Aparelhos conectados" no celular. Só vale para sessões
   * pareadas depois da mudança: as já conectadas mantêm o nome antigo até
   * serem desconectadas e lidas pelo QR de novo.
   */
  deviceName: env.get('WHATSAPP_DEVICE_NAME') || 'Tolkien',

  /** Downloads de mídia simultâneos */
  mediaConcurrency: 3,

  /**
   * Eventos em tempo real para sistemas externos via Redis Pub/Sub.
   * Canais: `<prefix>:events` (todos) e `<prefix>:<key da conexão>:<evento>`.
   */
  pubsub: {
    enabled: env.get('WHATSAPP_PUBSUB_ENABLED', true),
    prefix: env.get('WHATSAPP_PUBSUB_PREFIX', 'whatsapp'),
  },

  /**
   * Ligações de voz e vídeo pela interface (baileys-voip). Desligado, as
   * chamadas continuam só sendo registradas.
   */
  calls: {
    enabled: env.get('WHATSAPP_CALLS_ENABLED', true),
    /** Sem navegador ligado à chamada por este tempo, ela é encerrada. */
    orphanTimeoutMs: 20_000,
    /** Validade do token de uso único que liga o navegador à chamada. */
    tokenTtlMs: 60_000,
    /** Chamada recebida que ninguém atendeu some da lista depois disso. */
    ringingTimeoutMs: 90_000,
  },

  /** Reconexão automática e recuperação das sessões ao reiniciar. */
  reconnect: {
    /** Primeira espera após uma queda; dobra a cada tentativa. */
    baseDelayMs: 2_000,
    /** Espera máxima entre tentativas. */
    maxDelayMs: 5 * 60_000,
    /** Sessões abertas ao mesmo tempo ao subir o servidor. */
    restoreConcurrency: 3,
    /** De quanto em quanto tempo o vigia confere se falta reabrir alguma sessão. */
    watchdogIntervalMs: 60_000,
    /** Validade da trava no Redis que impede duas instâncias na mesma sessão. */
    lockTtlMs: 45_000,
  },
}

export default whatsappConfig
