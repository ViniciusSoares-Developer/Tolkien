import { WhatsappAuthKeySchema } from '#database/schema'
import { column } from '@adonisjs/lucid/orm'
import { compose } from '@adonisjs/core/helpers'
import { withSession } from '#models/mixins/with_session'

/**
 * Chave do protocolo Signal de uma conexão (pre-keys, sessões, sender keys...).
 * O `value` é criptografado com AES-256-GCM: leia e grave pelo
 * `postgres_auth_state`, nunca direto.
 */
export default class WhatsappAuthKey extends compose(WhatsappAuthKeySchema, withSession) {
  static table = 'whatsapp_auth_keys'

  @column({ serializeAs: null })
  declare value: string
}
