import { WhatsappLidMappingSchema } from '#database/schema'
import { compose } from '@adonisjs/core/helpers'
import { withSession } from '#models/mixins/with_session'

/** Vínculo entre o LID (identificador anônimo) e o número de telefone. */
export default class WhatsappLidMapping extends compose(WhatsappLidMappingSchema, withSession) {
  static table = 'whatsapp_lid_mappings'

  /** Devolve o outro lado do vínculo para cada JID informado (LID ↔ número). */
  static async aliases(sessionKey: string, jids: string[]) {
    const alias = new Map<string, string>()
    if (!jids.length) return alias
    const rows = await this.forSession(sessionKey).where((q) =>
      q.whereIn('lid', jids).orWhereIn('pn', jids)
    )
    for (const row of rows) {
      alias.set(row.lid, row.pn)
      alias.set(row.pn, row.lid)
    }
    return alias
  }
}
