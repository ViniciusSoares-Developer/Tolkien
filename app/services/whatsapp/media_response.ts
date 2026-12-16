import { stat } from 'node:fs/promises'
import type { HttpContext } from '@adonisjs/core/http'
import WhatsappMessage from '#models/whatsapp_message'
import { mediaAbsolutePath } from './media_downloader.js'
import WhatsappError from './whatsapp_error.js'
import { t } from '#i18n/index'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const mediaNotFound = (message = t('errors.mediaNotFound')) =>
  new WhatsappError(message, { status: 404, code: 'media_not_found' })

/**
 * Envia o arquivo de mídia salvo em disco de uma mensagem (pelo id da
 * linha). Faz stream com suporte a Range, para vídeo/áudio no navegador.
 * Use `?download=1` para forçar o download.
 */
export async function sendStoredMedia({ request, response }: HttpContext, id: string) {
  const message = UUID.test(id)
    ? await WhatsappMessage.query()
        .where('id', id)
        .select('id', 'media_path', 'media_mime', 'media_file_name', 'media_status')
        .first()
    : null
  if (!message || message.mediaStatus !== 'downloaded' || !message.mediaPath) {
    throw mediaNotFound()
  }

  const path = mediaAbsolutePath(message.mediaPath)
  const info = await stat(path).catch(() => null)
  if (!info) throw mediaNotFound(t('errors.mediaFileMissing'))

  response.header('Content-Type', message.mediaMime || 'application/octet-stream')
  response.header('Cache-Control', 'private, max-age=86400')
  if (request.input('download') || message.mediaFileName) {
    const name = encodeURIComponent(message.mediaFileName || id)
    const disposition = request.input('download') ? 'attachment' : 'inline'
    response.header('Content-Disposition', `${disposition}; filename*=UTF-8''${name}`)
  }
  return response.download(path, false)
}
