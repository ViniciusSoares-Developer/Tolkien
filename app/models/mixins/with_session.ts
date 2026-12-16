import { belongsTo, type BaseModel } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import type { LucidModel } from '@adonisjs/lucid/types/model'
import type { NormalizeConstructor } from '@adonisjs/core/types/helpers'
import WhatsappSession from '#models/whatsapp_session'

/**
 * Comportamento comum dos dados do WhatsApp: todo registro pertence a uma
 * conexão (`session_key` → `whatsapp_sessions.key`).
 *
 * @example
 * await WhatsappChat.forSession(key).where('type', 'group')
 * await chat.load('session')
 */
export function withSession<T extends NormalizeConstructor<typeof BaseModel>>(superclass: T) {
  class WithSession extends superclass {
    declare sessionKey: string
    declare session: BelongsTo<typeof WhatsappSession>

    // @belongsTo(() => WhatsappSession, { foreignKey: 'sessionKey', localKey: 'key' })
    // declare session: BelongsTo<typeof WhatsappSession>

    /** Consulta já filtrada pela conexão. */
    static forSession<M extends LucidModel>(this: M, sessionKey: string) {
      return this.query().where('session_key', sessionKey)
    }
  }

  belongsTo(() => WhatsappSession, { foreignKey: 'sessionKey', localKey: 'key' })(
    WithSession.prototype,
    'session'
  )

  return WithSession
}
