import vine from '@vinejs/vine'

/** Envio de mensagem: texto e/ou arquivo, opcionalmente respondendo outra. */
export const sendMessageValidator = vine.create({
  text: vine.string().trim().maxLength(65_536).optional(),
  quotedId: vine.string().maxLength(255).optional(),
  file: vine.file({ size: '100mb' }).optional(),
  /** Envia imagem/vídeo como documento (sem compressão) */
  asDocument: vine.boolean().optional(),
})

export const reactionValidator = vine.create({
  emoji: vine.string().maxLength(32),
})

export const pollValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(255),
  options: vine.array(vine.string().trim().minLength(1).maxLength(100)).minLength(2).maxLength(12),
  multiple: vine.boolean().optional(),
})

/** Ligação pela interface: conexão, destino (número ou JID) e se é de vídeo. */
export const placeCallValidator = vine.create({
  key: vine.string().trim().maxLength(64),
  to: vine.string().trim().minLength(5).maxLength(255),
  video: vine.boolean().optional(),
})

/** Atender/recusar: a conexão da chamada e, ao atender, se liga a câmera. */
export const answerCallValidator = vine.create({
  key: vine.string().trim().maxLength(64),
  video: vine.boolean().optional(),
})

/** Gravação/análise de uma ligação: a conexão dela (query string ou corpo). */
export const callKeyValidator = vine.create({
  key: vine.string().trim().maxLength(64),
})

/** Arquivo da gravação: o áudio (WAV) ou o vídeo de um lado (MP4). */
export const recordingFileValidator = vine.create({
  key: vine.string().trim().maxLength(64),
  track: vine.enum(['audio', 'peer', 'local'] as const).optional(),
})
