import { Exception } from '@adonisjs/core/exceptions'

/**
 * Erro de regra do WhatsApp com código estável e status HTTP sugerido.
 * As telas mostram a `message`; a API devolve `code` + `message`.
 */
export default class WhatsappError extends Exception {
  static connectionNotFound(key: string) {
    return new WhatsappError(`Conexão ${key} não encontrada`, {
      status: 404,
      code: 'connection_not_found',
    })
  }

  static connectionNotOpen() {
    return new WhatsappError('Conexão não está aberta', {
      status: 409,
      code: 'connection_not_open',
    })
  }

  static messageNotFound() {
    return new WhatsappError('Mensagem não encontrada', { status: 404, code: 'message_not_found' })
  }

  static notOnWhatsapp(number: string) {
    return new WhatsappError(`O número ${number} não está no WhatsApp`, {
      status: 404,
      code: 'number_not_on_whatsapp',
    })
  }

  static alreadyPaired() {
    return new WhatsappError('A conexão já está pareada com um aparelho', {
      status: 409,
      code: 'already_paired',
    })
  }

  static lockedElsewhere() {
    return new WhatsappError('A conexão já está aberta em outra instância do servidor', {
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
}
