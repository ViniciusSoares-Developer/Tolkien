import { WhatsappSessionSchema } from '#database/schema'
import { column, hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import WhatsappAuthKey from '#models/whatsapp_auth_key'
import WhatsappBlocklist from '#models/whatsapp_blocklist'
import WhatsappCall from '#models/whatsapp_call'
import WhatsappChat from '#models/whatsapp_chat'
import WhatsappContact from '#models/whatsapp_contact'
import WhatsappGroup from '#models/whatsapp_group'
import WhatsappGroupJoinRequest from '#models/whatsapp_group_join_request'
import WhatsappGroupParticipant from '#models/whatsapp_group_participant'
import WhatsappLabel from '#models/whatsapp_label'
import WhatsappLabelAssociation from '#models/whatsapp_label_association'
import WhatsappLidMapping from '#models/whatsapp_lid_mapping'
import WhatsappMessage from '#models/whatsapp_message'
import WhatsappMessageReaction from '#models/whatsapp_message_reaction'
import WhatsappMessageReceipt from '#models/whatsapp_message_receipt'
import WhatsappNewsletter from '#models/whatsapp_newsletter'
import WhatsappPollVote from '#models/whatsapp_poll_vote'

export type WhatsappStatus = 'connecting' | 'qr' | 'open' | 'closed' | 'logged_out' | 'replaced'

/** Tipos de mídia que a conexão pode deixar de baixar. */
export const MEDIA_KINDS = ['image', 'video', 'audio', 'document', 'sticker'] as const
export type MediaKind = (typeof MEDIA_KINDS)[number]

/** Flags de retenção de dados da conexão. */
export interface WhatsappSessionSettings {
  /** Mensagem apagada para todos: mantém o conteúdo, só marca como apagada. */
  keepDeletedMessages: boolean
  /** Ao deslogar (tela, API ou pelo celular): mantém contatos, chats, mensagens e mídias. */
  keepDataOnLogout: boolean
  /** Tipos de mídia que não são baixados (vazio = baixa tudo). */
  skipMediaTypes: MediaKind[]
  /** Ao parear, importa o histórico antigo; desligada, só mensagens novas a partir da conexão. */
  importHistory: boolean
  /** Grava em disco o áudio das ligações feitas/atendidas pela interface. */
  recordCalls: boolean
  /** Depois de salvar a gravação, a IA transcreve e analisa a ligação. */
  analyzeCallRecordings: boolean
}

const sessionRelation = { foreignKey: 'sessionKey', localKey: 'key' } as const

/**
 * Uma conexão do WhatsApp. A `key` é o identificador público usado nas
 * rotas e em todas as outras tabelas (`session_key`).
 */
export default class WhatsappSession extends WhatsappSessionSchema {
  static table = 'whatsapp_sessions'

  declare status: WhatsappStatus

  /** jsonb: grava como JSON (o driver mandaria array do Postgres). */
  @column({
    prepare: (value: MediaKind[] | null) => JSON.stringify(value ?? []),
    consume: (value: unknown) =>
      (typeof value === 'string' ? JSON.parse(value) : (value ?? [])) as MediaKind[],
  })
  declare skipMediaTypes: MediaKind[]

  /** Credenciais criptografadas (AES-256-GCM): nunca serializar. */
  @column({ serializeAs: null })
  declare creds: string | null

  @hasMany(() => WhatsappAuthKey, sessionRelation)
  declare authKeys: HasMany<typeof WhatsappAuthKey>

  @hasMany(() => WhatsappContact, sessionRelation)
  declare contacts: HasMany<typeof WhatsappContact>

  @hasMany(() => WhatsappLidMapping, sessionRelation)
  declare lidMappings: HasMany<typeof WhatsappLidMapping>

  @hasMany(() => WhatsappChat, sessionRelation)
  declare chats: HasMany<typeof WhatsappChat>

  @hasMany(() => WhatsappMessage, sessionRelation)
  declare messages: HasMany<typeof WhatsappMessage>

  @hasMany(() => WhatsappMessageReaction, sessionRelation)
  declare reactions: HasMany<typeof WhatsappMessageReaction>

  @hasMany(() => WhatsappMessageReceipt, sessionRelation)
  declare receipts: HasMany<typeof WhatsappMessageReceipt>

  @hasMany(() => WhatsappPollVote, sessionRelation)
  declare pollVotes: HasMany<typeof WhatsappPollVote>

  @hasMany(() => WhatsappGroup, sessionRelation)
  declare groups: HasMany<typeof WhatsappGroup>

  @hasMany(() => WhatsappGroupParticipant, sessionRelation)
  declare groupParticipants: HasMany<typeof WhatsappGroupParticipant>

  @hasMany(() => WhatsappGroupJoinRequest, sessionRelation)
  declare joinRequests: HasMany<typeof WhatsappGroupJoinRequest>

  @hasMany(() => WhatsappNewsletter, sessionRelation)
  declare newsletters: HasMany<typeof WhatsappNewsletter>

  @hasMany(() => WhatsappLabel, sessionRelation)
  declare labels: HasMany<typeof WhatsappLabel>

  @hasMany(() => WhatsappLabelAssociation, sessionRelation)
  declare labelAssociations: HasMany<typeof WhatsappLabelAssociation>

  @hasMany(() => WhatsappCall, sessionRelation)
  declare calls: HasMany<typeof WhatsappCall>

  @hasMany(() => WhatsappBlocklist, sessionRelation)
  declare blocklist: HasMany<typeof WhatsappBlocklist>

  static findByKey(key: string) {
    return this.findBy('key', key)
  }

  static findByKeyOrFail(key: string) {
    return this.findByOrFail('key', key)
  }

  /** Sessões que devem ser reabertas ao subir o servidor. */
  static restorable() {
    return this.query().whereNotIn('status', ['logged_out', 'replaced']).whereNotNull('creds')
  }

  /** Ainda tem credenciais para reconectar sem QR code. */
  get isPaired() {
    return this.creds !== null
  }

  get settings(): WhatsappSessionSettings {
    return {
      keepDeletedMessages: this.keepDeletedMessages,
      keepDataOnLogout: this.keepDataOnLogout,
      skipMediaTypes: this.skipMediaTypes ?? [],
      importHistory: this.importHistory,
      recordCalls: this.recordCalls,
      analyzeCallRecordings: this.analyzeCallRecordings,
    }
  }

  get isLoggedOut() {
    return this.status === 'logged_out'
  }

  get isOpen() {
    return this.status === 'open'
  }

  /** Número da conta conectada, sem o sufixo do JID. */
  get phone() {
    return this.jid ? this.jid.split(':')[0].split('@')[0] : null
  }
}
