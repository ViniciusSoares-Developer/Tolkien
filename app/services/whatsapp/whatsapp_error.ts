import { Exception } from '@adonisjs/core/exceptions'
import { t } from '#i18n/index'

/**
 * Erro de regra do WhatsApp com código estável e status HTTP sugerido.
 * As telas mostram a `message`; a API devolve `code` + `message`.
 */
export default class WhatsappError extends Exception {
  static connectionNotFound(key: string) {
    return new WhatsappError(t('errors.connectionNotFound', { key }), {
      status: 404,
      code: 'connection_not_found',
    })
  }

  static connectionNotOpen() {
    return new WhatsappError(t('errors.connectionNotOpen'), {
      status: 409,
      code: 'connection_not_open',
    })
  }

  static messageNotFound() {
    return new WhatsappError(t('errors.messageNotFound'), {
      status: 404,
      code: 'message_not_found',
    })
  }

  static notOnWhatsapp(number: string) {
    return new WhatsappError(t('errors.notOnWhatsapp', { number }), {
      status: 404,
      code: 'number_not_on_whatsapp',
    })
  }

  static alreadyPaired() {
    return new WhatsappError(t('errors.alreadyPaired'), {
      status: 409,
      code: 'already_paired',
    })
  }

  static lockedElsewhere() {
    return new WhatsappError(t('errors.connectionLocked'), {
      status: 409,
      code: 'connection_locked',
    })
  }

  static timeout(message: string) {
    return new WhatsappError(message, { status: 504, code: 'timeout' })
  }

  static invalid(message: string) {
    return new WhatsappError(message, { status: 400, code: 'invalid_request' })
  }

  /** O provedor de IA recusou ou falhou (a mensagem diz o motivo). */
  static ai(message: string) {
    return new WhatsappError(message, { status: 502, code: 'ai_error' })
  }
}
