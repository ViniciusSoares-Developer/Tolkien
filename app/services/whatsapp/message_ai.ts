import { createHash } from 'node:crypto'
import { readFile, stat } from 'node:fs/promises'
import WhatsappAiSetting from '#models/whatsapp_ai_setting'
import WhatsappMessage from '#models/whatsapp_message'
import cache, { waCache } from '#services/cache_service'
import { AiError, TRANSCRIPTION_MAX_BYTES, transcribeAudio, translateText } from './ai_client.js'
import { mediaAbsolutePath } from './media_downloader.js'
import WhatsappError from './whatsapp_error.js'
import { t } from '#i18n/index'

/**
 * Transcrição de áudios e tradução de mensagens, sob demanda, com o
 * provedor de IA da conexão.
 *
 * - A transcrição fica salva na mensagem (`transcript`): é cara e não muda.
 * - A tradução fica em cache no Redis por idioma e por texto (se a mensagem
 *   for editada, o texto muda e a tradução é refeita).
 */

const TRANSLATION_TTL_SECONDS = 7 * 86_400

/** Extensão pelo MIME (o endpoint de transcrição reconhece o formato pela extensão). */
const AUDIO_EXTENSIONS: Record<string, string> = {
  'audio/ogg': 'ogg',
  'audio/opus': 'ogg',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/mp4': 'm4a',
  'audio/aac': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/webm': 'webm',
  'audio/flac': 'flac',
}

async function settingsOrFail(sessionKey: string) {
  const settings = await WhatsappAiSetting.findForSession(sessionKey)
  if (!settings) throw WhatsappError.invalid(t('errors.aiNotConfigured'))
  return settings
}

async function messageOrFail(sessionKey: string, chatJid: string, messageId: string) {
  const message = await WhatsappMessage.findByMessageId(sessionKey, chatJid, messageId)
  if (!message) throw WhatsappError.messageNotFound()
  return message
}

/** Falha do provedor vira erro da API (502), com a mensagem para o usuário. */
function aiFailure(error: unknown): never {
  if (error instanceof AiError) throw WhatsappError.ai(error.message)
  throw error
}

/**
 * Nome do idioma em inglês para o prompt: aceita um código (es, pt-BR, zh-Hant)
 * ou um nome ("Spanish", "Português").
 */
export function languageName(language: string) {
  if (/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(language)) {
    try {
      return new Intl.DisplayNames(['en'], { type: 'language' }).of(language) ?? language
    } catch {
      return language
    }
  }
  return language
}

/**
 * Transcreve o áudio de uma mensagem e salva o texto nela. Se já houver
 * transcrição, devolve a salva (use `force` para refazer).
 */
export async function transcribeMessage(
  sessionKey: string,
  chatJid: string,
  messageId: string,
  { force = false } = {}
) {
  const settings = await settingsOrFail(sessionKey)
  const message = await messageOrFail(sessionKey, chatJid, messageId)

  if (message.mediaType !== 'audio') throw WhatsappError.invalid(t('errors.notAudio'))
  const result = { messageId, chatJid, transcript: message.transcript ?? '' }
  if (message.transcript !== null && !force) return { ...result, cached: true }

  if (message.mediaStatus !== 'downloaded' || !message.mediaPath) {
    throw new WhatsappError(t('errors.audioNotDownloaded'), {
      status: 409,
      code: 'media_not_downloaded',
    })
  }
  const path = mediaAbsolutePath(message.mediaPath)
  const info = await stat(path).catch(() => null)
  if (!info) {
    throw new WhatsappError(t('errors.mediaFileMissing'), {
      status: 404,
      code: 'media_not_found',
    })
  }
  if (info.size > TRANSCRIPTION_MAX_BYTES) {
    throw WhatsappError.invalid(t('errors.audioTooLarge'))
  }

  const mime = (message.mediaMime ?? 'audio/ogg').split(';')[0].trim().toLowerCase()
  const extension = AUDIO_EXTENSIONS[mime] ?? 'ogg'
  const segments = await transcribeAudio(
    settings,
    await readFile(path),
    `audio.${extension}`,
    mime
  ).catch(aiFailure)

  message.transcript = segments
    .map((s) => s.text)
    .join(' ')
    .trim()
  await message.save()
  await cache.forgetNow(waCache.chat(sessionKey, chatJid))

  return { ...result, transcript: message.transcript, cached: false }
}

/**
 * Traduz o texto da mensagem para `language`. Áudios usam a transcrição
 * (transcreva antes). Devolve também de onde veio o texto.
 */
export async function translateMessage(
  sessionKey: string,
  chatJid: string,
  messageId: string,
  language: string
) {
  const settings = await settingsOrFail(sessionKey)
  const message = await messageOrFail(sessionKey, chatJid, messageId)

  // Texto que é só o nome do arquivo não é conteúdo para traduzir.
  const ownText = message.text?.trim() && message.text !== message.mediaFileName ? message.text : ''
  const source = ownText ? ('text' as const) : message.transcript ? ('transcript' as const) : null
  if (!source) {
    throw WhatsappError.invalid(
      message.mediaType === 'audio' ? t('errors.transcribeFirst') : t('errors.nothingToTranslate')
    )
  }

  const text = (source === 'text' ? ownText : message.transcript)!.trim()
  const name = languageName(language)
  const hash = createHash('sha1').update(text).digest('hex').slice(0, 16)
  const translation = await cache.remember(
    `wa:${sessionKey}:translations`,
    `${message.id}:${name.toLowerCase()}:${hash}`,
    TRANSLATION_TTL_SECONDS,
    () => translateText(settings, text, name).catch(aiFailure)
  )

  return { messageId, chatJid, language, languageName: name, source, text: translation }
}
