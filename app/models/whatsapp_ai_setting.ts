import { WhatsappAiSettingSchema } from '#database/schema'
import { column } from '@adonisjs/lucid/orm'
import { compose } from '@adonisjs/core/helpers'
import { withSession } from '#models/mixins/with_session'
import { authAad, decrypt, encrypt } from '#services/whatsapp/auth_cipher'

export const AI_PROVIDERS = ['anthropic', 'openai', 'compatible', 'local'] as const
export type AiProvider = (typeof AI_PROVIDERS)[number]

/**
 * Provedor de IA de uma conexão (usado nos chats com "Utilização de IA").
 * A chave da API é criptografada com AES-256-GCM e nunca é serializada.
 */
export default class WhatsappAiSetting extends compose(WhatsappAiSettingSchema, withSession) {
  static table = 'whatsapp_ai_settings'

  declare provider: AiProvider

  @column({ serializeAs: null })
  declare apiKey: string | null

  @column({ serializeAs: null })
  declare transcriptionApiKey: string | null

  static findForSession(sessionKey: string) {
    return this.findBy('session_key', sessionKey)
  }

  private get aad() {
    return authAad.aiKey(this.sessionKey)
  }

  /** Chave da API em texto puro (só para chamar o provedor). */
  get plainApiKey(): string | null {
    return this.apiKey ? decrypt(this.apiKey, this.aad) : null
  }

  setApiKey(value: string | null) {
    this.apiKey = value ? encrypt(value, this.aad) : null
  }

  /** Chave própria da transcrição em texto puro (`null` = usa a do provedor). */
  get plainTranscriptionApiKey(): string | null {
    return this.transcriptionApiKey
      ? decrypt(this.transcriptionApiKey, authAad.transcriptionKey(this.sessionKey))
      : null
  }

  setTranscriptionApiKey(value: string | null) {
    this.transcriptionApiKey = value
      ? encrypt(value, authAad.transcriptionKey(this.sessionKey))
      : null
  }

  /** Configuração no formato público (sem a chave). */
  serializeSettings() {
    return {
      provider: this.provider,
      model: this.model,
      hasApiKey: !!this.apiKey,
      baseUrl: this.baseUrl,
      host: this.host,
      port: this.port,
      systemPrompt: this.systemPrompt,
      contextMessages: this.contextMessages,
      maxTokens: this.maxTokens,
      transcriptionModel: this.transcriptionModel,
      transcriptionBaseUrl: this.transcriptionBaseUrl,
      hasTranscriptionApiKey: !!this.transcriptionApiKey,
      callAnalysisPrompt: this.callAnalysisPrompt,
      updatedAt: this.updatedAt?.toISO() ?? null,
    }
  }
}
