import { createWriteStream } from 'node:fs'
import { mkdir, rename, rm, stat } from 'node:fs/promises'
import { dirname, extname, join, relative } from 'node:path'
import { pipeline } from 'node:stream/promises'
import logger from '@adonisjs/core/services/logger'
import {
  downloadMediaMessage,
  getContentType,
  normalizeMessageContent,
  toNumber,
  type WAMessage,
  type WASocket,
} from 'baileys'
import whatsappConfig from '#config/whatsapp'
import WhatsappMessage from '#models/whatsapp_message'
import WhatsappSession from '#models/whatsapp_session'

type MediaFields = 'mediaStatus' | 'mediaError' | 'mediaPath' | 'mediaSize'

/** Tipos de conteúdo do Baileys que têm arquivo para baixar. */
const MEDIA_TYPES: Record<string, string> = {
  imageMessage: 'image',
  videoMessage: 'video',
  ptvMessage: 'video',
  audioMessage: 'audio',
  documentMessage: 'document',
  stickerMessage: 'sticker',
}

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'video/mp4': '.mp4',
  'video/3gpp': '.3gp',
  'video/quicktime': '.mov',
  'audio/ogg': '.ogg',
  'audio/mpeg': '.mp3',
  'audio/mp4': '.m4a',
  'audio/aac': '.aac',
  'audio/wav': '.wav',
  'application/pdf': '.pdf',
  'application/zip': '.zip',
  'text/plain': '.txt',
  'text/csv': '.csv',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.ms-excel': '.xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'application/vnd.ms-powerpoint': '.ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx',
}

export interface MediaInfo {
  media_type: string
  media_mime: string | null
  media_file_name: string | null
  media_size: number | null
}

/** Dados da mídia de uma mensagem (ou null se não tiver mídia). */
export function getMediaInfo(message: WAMessage['message']): MediaInfo | null {
  const content = normalizeMessageContent(message)
  const type = getContentType(content)
  if (!type || !MEDIA_TYPES[type]) return null

  const body = content?.[type] as {
    mimetype?: string | null
    fileName?: string | null
    fileLength?: number | null
  }
  return {
    media_type: MEDIA_TYPES[type],
    media_mime: body?.mimetype?.split(';')[0].trim() || null,
    media_file_name: body?.fileName || null,
    media_size: body?.fileLength ? toNumber(body.fileLength) : null,
  }
}

const safe = (value: string) => value.replace(/[^a-zA-Z0-9._-]/g, '_')

function extensionFor(mime: string | null, fileName: string | null) {
  const fromName = fileName ? extname(fileName) : ''
  if (fromName && fromName.length <= 8) return safe(fromName.toLowerCase())
  return (mime && EXTENSIONS[mime]) || '.bin'
}

/**
 * Baixa a mídia de uma mensagem salva para o disco:
 * `<WHATSAPP_MEDIA_PATH>/<sessão>/<chat>/<id da mensagem>.<ext>`.
 *
 * Se a URL já expirou e o socket está conectado, pede ao celular para
 * reenviar a mídia (reuploadRequest).
 */
/**
 * Baixa a mídia de uma mensagem para o disco. Devolve a mensagem atualizada
 * (baixada ou ignorada por tamanho), ou `undefined` se não havia o que baixar.
 */
export async function downloadMessageMedia(
  messageRowId: string,
  socket?: WASocket
): Promise<WhatsappMessage | undefined> {
  const row = await WhatsappMessage.find(messageRowId)
  const message = row?.toWAMessage()
  if (!row || !message || row.mediaStatus === 'downloaded') return

  const update = (data: Partial<Pick<WhatsappMessage, MediaFields>>) => row.merge(data).save()

  // Tipo desligado depois que a mídia entrou na fila: não baixa.
  const session = await WhatsappSession.findByKey(row.sessionKey)
  if (row.mediaType && session?.skipMediaTypes?.includes(row.mediaType as never)) {
    await update({ mediaStatus: 'skipped', mediaError: 'media type disabled for the connection' })
    return row
  }

  if (row.mediaSize && row.mediaSize > whatsappConfig.mediaMaxBytes) {
    await update({
      mediaStatus: 'skipped',
      mediaError: 'arquivo maior que WHATSAPP_MEDIA_MAX_MB',
    })
    return row
  }

  const relativePath = join(
    safe(row.sessionKey),
    safe(row.chatJid),
    `${safe(row.messageId)}${extensionFor(row.mediaMime, row.mediaFileName)}`
  )
  const absolutePath = join(whatsappConfig.mediaPath, relativePath)
  const tmpPath = `${absolutePath}.part`

  try {
    await mkdir(dirname(absolutePath), { recursive: true })
    const stream = await downloadMediaMessage(
      message,
      'stream',
      {},
      socket
        ? {
            logger: socket.logger,
            reuploadRequest: (msg) => socket.updateMediaMessage(msg),
          }
        : undefined
    )
    await pipeline(stream, createWriteStream(tmpPath))
    await rename(tmpPath, absolutePath)

    const { size } = await stat(absolutePath)
    await update({
      mediaStatus: 'downloaded',
      mediaPath: relative(whatsappConfig.mediaPath, absolutePath),
      mediaSize: size,
      mediaError: null,
    })
    return row
  } catch (error) {
    await rm(tmpPath, { force: true })
    const messageText = error instanceof Error ? error.message : String(error)
    await update({ mediaStatus: 'failed', mediaError: messageText.slice(0, 1000) })
    logger.debug({ err: error, messageRowId }, 'whatsapp: falha ao baixar mídia')
    // Relança para o BullMQ tentar de novo
    throw error
  }
}

/** Caminho absoluto de uma mídia salva (para servir o arquivo). */
export function mediaAbsolutePath(mediaPath: string) {
  const absolute = join(whatsappConfig.mediaPath, mediaPath)
  // Impede ../ para fora da pasta de mídias
  if (relative(whatsappConfig.mediaPath, absolute).startsWith('..')) {
    throw new Error('caminho de mídia inválido')
  }
  return absolute
}
