import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('whatsapp_sessions', (table) => {
      /** Grava em disco o áudio das ligações feitas/atendidas pela interface. */
      table.boolean('record_calls').notNullable().defaultTo(false)
      /** Depois de salvar a gravação, a IA transcreve e analisa a ligação. */
      table.boolean('analyze_call_recordings').notNullable().defaultTo(false)
    })

    this.schema.alterTable('whatsapp_calls', (table) => {
      /** Caminho do WAV relativo à pasta de mídias (`<sessão>/calls/<id>.wav`). */
      table.string('recording_path').nullable()
      /** recording | saved | failed */
      table.string('recording_status', 20).nullable()
      table.bigInteger('recording_size').nullable()
      table.integer('recording_duration_seconds').nullable()
      /** Diálogo transcrito ("Você:" / "Contato:"). */
      table.text('transcript').nullable()
      /** Análise da IA (resumo, assuntos, próximos passos…). */
      table.text('analysis').nullable()
      /** pending | processing | done | failed */
      table.string('analysis_status', 20).nullable()
      table.text('analysis_error').nullable()
      table.timestamp('analyzed_at', { useTz: true }).nullable()
    })

    this.schema.alterTable('whatsapp_ai_settings', (table) => {
      /** Modelo de transcrição (endpoint /audio/transcriptions no formato da OpenAI). */
      table.string('transcription_model').nullable()
      /** URL base da transcrição; vazio usa a do provedor (obrigatória com Anthropic). */
      table.string('transcription_base_url', 500).nullable()
      /** Chave da transcrição, criptografada; vazio usa a chave do provedor. */
      table.text('transcription_api_key').nullable()
      /** Instruções próprias para a análise das ligações. */
      table.text('call_analysis_prompt').nullable()
    })
  }

  async down() {
    this.schema.alterTable('whatsapp_ai_settings', (table) => {
      table.dropColumn('transcription_model')
      table.dropColumn('transcription_base_url')
      table.dropColumn('transcription_api_key')
      table.dropColumn('call_analysis_prompt')
    })
    this.schema.alterTable('whatsapp_calls', (table) => {
      table.dropColumn('recording_path')
      table.dropColumn('recording_status')
      table.dropColumn('recording_size')
      table.dropColumn('recording_duration_seconds')
      table.dropColumn('transcript')
      table.dropColumn('analysis')
      table.dropColumn('analysis_status')
      table.dropColumn('analysis_error')
      table.dropColumn('analyzed_at')
    })
    this.schema.alterTable('whatsapp_sessions', (table) => {
      table.dropColumn('record_calls')
      table.dropColumn('analyze_call_recordings')
    })
  }
}
