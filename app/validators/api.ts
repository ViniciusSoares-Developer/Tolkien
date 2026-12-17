import vine from '@vinejs/vine'
import { MEDIA_KINDS } from '#models/whatsapp_session'

/* -------------------------------- Conexões -------------------------------- */

export const createConnectionValidator = vine.create({
  /** Número com DDI para parear por código em vez de QR code. */
  phone: vine
    .string()
    .trim()
    .regex(/^\+?[\d\s()-]{8,20}$/)
    .optional(),
  /** Espera o QR code (ou o código de pareamento) antes de responder. Padrão: true. */
  wait: vine.boolean().optional(),
  /** Mantém o conteúdo de mensagens apagadas para todos. Padrão: true. */
  keepDeletedMessages: vine.boolean().optional(),
  /** Mantém contatos, chats, mensagens e mídias ao deslogar. Padrão: true. */
  keepDataOnLogout: vine.boolean().optional(),
  /** Tipos de mídia que não são baixados. Padrão: [] (baixa tudo). */
  skipMediaTypes: vine.array(vine.enum(MEDIA_KINDS)).distinct().optional(),
  /** Importa o histórico antigo ao parear (false = só mensagens novas). Padrão: true. */
  importHistory: vine.boolean().optional(),
  /** Grava em disco as ligações (áudio e, com vídeo, a imagem) feitas pela interface. Padrão: false. */
  recordCalls: vine.boolean().optional(),
  /** A IA transcreve e analisa as gravações salvas. Padrão: false. */
  analyzeCallRecordings: vine.boolean().optional(),
})

/** PATCH da conexão: só as flags enviadas mudam. */
export const updateConnectionValidator = vine.create({
  keepDeletedMessages: vine.boolean().optional(),
  keepDataOnLogout: vine.boolean().optional(),
  skipMediaTypes: vine.array(vine.enum(MEDIA_KINDS)).distinct().optional(),
  importHistory: vine.boolean().optional(),
  recordCalls: vine.boolean().optional(),
  analyzeCallRecordings: vine.boolean().optional(),
})

/** Criação pela tela: só a escolha do histórico. */
export const createConnectionFormValidator = vine.create({
  importHistory: vine.boolean().optional(),
})

export const pairingCodeValidator = vine.create({
  phone: vine
    .string()
    .trim()
    .regex(/^\+?[\d\s()-]{8,20}$/),
})

export const checkNumbersValidator = vine.create({
  numbers: vine.array(vine.string().trim().minLength(8).maxLength(20)).minLength(1).maxLength(50),
})

export const presenceValidator = vine.create({
  to: vine.string().trim().maxLength(255).optional(),
  presence: vine.enum(['available', 'unavailable', 'composing', 'recording', 'paused'] as const),
})

/* -------------------------------- Mensagens ------------------------------- */

const recipient = vine.string().trim().minLength(5).maxLength(255)
const messageId = vine.string().trim().minLength(1).maxLength(255)

/** Campos aceitos por todos os tipos. */
const common = {
  to: recipient,
  /** Responde (cita) esta mensagem do mesmo chat. */
  quotedId: messageId.clone().optional(),
  /** Pessoas mencionadas (@): números ou JIDs. Use @numero no texto. */
  mentions: vine.array(vine.string().trim().maxLength(255)).maxLength(256).optional(),
  /** Mostra "digitando…"/"gravando…" por este tempo antes de enviar (ms). */
  delayMs: vine.number().min(0).max(15_000).optional(),
}

/** Origem de uma mídia: URL pública, base64 ou arquivo enviado em multipart (`file`). */
const media = vine
  .object({
    url: vine
      .string()
      .url({ require_protocol: true, protocols: ['http', 'https'] })
      .optional(),
    base64: vine.string().maxLength(140_000_000).optional(),
    mimetype: vine.string().trim().maxLength(255).optional(),
    fileName: vine.string().trim().maxLength(255).optional(),
  })
  .optional()

const file = vine.file({ size: '100mb' }).optional()

/** Mídia aninhada (cabeçalho, cartão, item de álbum): só URL ou base64. */
const mediaSource = () =>
  vine.object({
    url: vine
      .string()
      .url({ require_protocol: true, protocols: ['http', 'https'] })
      .optional(),
    base64: vine.string().maxLength(140_000_000).optional(),
    mimetype: vine.string().trim().maxLength(255).optional(),
    fileName: vine.string().trim().maxLength(255).optional(),
  })

/** Cabeçalho de botões/mensagens interativas: título ou uma mídia. */
const header = () =>
  vine
    .object({
      title: vine.string().trim().maxLength(60).optional(),
      image: mediaSource().optional(),
      video: mediaSource().optional(),
      document: mediaSource().optional(),
    })
    .optional()

/**
 * Botão de mensagem interativa:
 * - `reply`: resposta rápida (volta como mensagem com o `id`);
 * - `url`: abre um link; `call`: liga para um número; `copy`: copia um código.
 */
const actionButton = () =>
  vine.object({
    type: vine.enum(['reply', 'url', 'call', 'copy'] as const),
    text: vine.string().trim().minLength(1).maxLength(60),
    id: vine.string().trim().minLength(1).maxLength(256).optional(),
    url: vine
      .string()
      .url({ require_protocol: true, protocols: ['http', 'https'] })
      .optional(),
    phone: vine
      .string()
      .trim()
      .regex(/^\+?[\d\s()-]{8,20}$/)
      .optional(),
    code: vine.string().trim().minLength(1).maxLength(255).optional(),
  })

const mediaFields = { ...common, media, file, mimetype: vine.string().maxLength(255).optional() }

export const messageValidators = {
  text: vine.create({
    ...common,
    text: vine.string().minLength(1).maxLength(65_536),
    /** Gera a prévia do primeiro link do texto. Padrão: true. */
    linkPreview: vine.boolean().optional(),
  }),
  image: vine.create({
    ...mediaFields,
    caption: vine.string().maxLength(65_536).optional(),
    viewOnce: vine.boolean().optional(),
  }),
  video: vine.create({
    ...mediaFields,
    caption: vine.string().maxLength(65_536).optional(),
    viewOnce: vine.boolean().optional(),
    /** Vídeo curto sem som exibido como GIF. */
    gifPlayback: vine.boolean().optional(),
    /** Vídeo redondo (recado de vídeo). */
    ptv: vine.boolean().optional(),
  }),
  audio: vine.create({
    ...mediaFields,
    /** Envia como mensagem de voz (precisa ser OGG/Opus para tocar no celular). */
    ptt: vine.boolean().optional(),
    viewOnce: vine.boolean().optional(),
  }),
  document: vine.create({
    ...mediaFields,
    caption: vine.string().maxLength(65_536).optional(),
    fileName: vine.string().trim().maxLength(255).optional(),
  }),
  sticker: vine.create({ ...mediaFields }),
  location: vine.create({
    ...common,
    latitude: vine.number().min(-90).max(90),
    longitude: vine.number().min(-180).max(180),
    name: vine.string().maxLength(255).optional(),
    address: vine.string().maxLength(1000).optional(),
  }),
  contact: vine.create({
    ...common,
    contacts: vine
      .array(
        vine.object({
          name: vine.string().trim().minLength(1).maxLength(255),
          phone: vine
            .string()
            .trim()
            .regex(/^\+?[\d\s()-]{8,20}$/),
          organization: vine.string().trim().maxLength(255).optional(),
          email: vine.string().trim().email().optional(),
        })
      )
      .minLength(1)
      .maxLength(20),
  }),
  poll: vine.create({
    ...common,
    name: vine.string().trim().minLength(1).maxLength(255),
    options: vine
      .array(vine.string().trim().minLength(1).maxLength(100))
      .minLength(2)
      .maxLength(12)
      .distinct(),
    /** Permite marcar várias opções. Padrão: false. */
    multiple: vine.boolean().optional(),
  }),
  reaction: vine.create({
    to: recipient,
    messageId,
    /** Emoji da reação. Vazio remove a reação. */
    emoji: vine.string().maxLength(32).nullable(),
  }),
  edit: vine.create({
    to: recipient,
    messageId,
    text: vine.string().minLength(1).maxLength(65_536),
  }),
  delete: vine.create({ to: recipient, messageId }),
  forward: vine.create({
    to: recipient,
    /** Chat onde está a mensagem original. */
    from: recipient.clone(),
    messageId,
  }),

  /* ---------------------- Botões e mensagens ricas ----------------------- */

  /** Arquivo qualquer: o mesmo que `document`. */
  file: vine.create({
    ...mediaFields,
    caption: vine.string().maxLength(65_536).optional(),
    fileName: vine.string().trim().maxLength(255).optional(),
  }),
  /** Até 3 botões de resposta rápida (buttonsMessage). */
  buttons: vine.create({
    ...common,
    text: vine.string().minLength(1).maxLength(4096),
    footer: vine.string().maxLength(60).optional(),
    header: header(),
    buttons: vine
      .array(
        vine.object({
          id: vine.string().trim().minLength(1).maxLength(256),
          text: vine.string().trim().minLength(1).maxLength(60),
        })
      )
      .minLength(1)
      .maxLength(3),
  }),
  /** Botões nativos: respostas rápidas (até 10) ou ações — link, ligar, copiar (até 3). */
  interactive: vine.create({
    ...common,
    text: vine.string().minLength(1).maxLength(4096),
    footer: vine.string().maxLength(60).optional(),
    header: header(),
    buttons: vine.array(actionButton()).minLength(1).maxLength(10),
  }),
  /** Lista de opções que abre num botão (até 10 itens no total). */
  list: vine.create({
    ...common,
    text: vine.string().minLength(1).maxLength(4096),
    buttonText: vine.string().trim().minLength(1).maxLength(20),
    title: vine.string().trim().maxLength(60).optional(),
    footer: vine.string().maxLength(60).optional(),
    sections: vine
      .array(
        vine.object({
          title: vine.string().trim().maxLength(24).optional(),
          rows: vine
            .array(
              vine.object({
                id: vine.string().trim().minLength(1).maxLength(200),
                title: vine.string().trim().minLength(1).maxLength(24),
                description: vine.string().trim().maxLength(72).optional(),
              })
            )
            .minLength(1)
            .maxLength(10),
        })
      )
      .minLength(1)
      .maxLength(10),
  }),
  /** Carrossel de cartões com imagem/vídeo e botões. */
  carousel: vine.create({
    ...common,
    text: vine.string().maxLength(4096).optional(),
    footer: vine.string().maxLength(60).optional(),
    cards: vine
      .array(
        vine.object({
          image: mediaSource().optional(),
          video: mediaSource().optional(),
          title: vine.string().trim().maxLength(60).optional(),
          body: vine.string().maxLength(1024).optional(),
          footer: vine.string().maxLength(60).optional(),
          buttons: vine.array(actionButton()).minLength(1).maxLength(3),
        })
      )
      .minLength(1)
      .maxLength(10),
  }),
  /** Evento de calendário (os convidados confirmam presença no WhatsApp). */
  event: vine.create({
    ...common,
    name: vine.string().trim().minLength(1).maxLength(255),
    description: vine.string().maxLength(2048).optional(),
    /** Data/hora ISO 8601, ex.: 2026-12-20T19:00:00-03:00 */
    startDate: vine.string().trim(),
    endDate: vine.string().trim().optional(),
    location: vine
      .object({
        latitude: vine.number().min(-90).max(90),
        longitude: vine.number().min(-180).max(180),
        name: vine.string().maxLength(255).optional(),
        address: vine.string().maxLength(1000).optional(),
      })
      .optional(),
    /** Cria um link de chamada no evento. */
    call: vine.enum(['audio', 'video'] as const).optional(),
    extraGuestsAllowed: vine.boolean().optional(),
  }),
  /** Álbum: 2 a 30 fotos/vídeos agrupados numa mensagem. */
  album: vine.create({
    to: recipient,
    quotedId: messageId.clone().optional(),
    items: vine
      .array(
        vine.object({
          type: vine.enum(['image', 'video'] as const),
          media: mediaSource(),
          caption: vine.string().maxLength(65_536).optional(),
        })
      )
      .minLength(2)
      .maxLength(30),
  }),
  /** Fixa (ou desafixa) uma mensagem no topo do chat. */
  pin: vine.create({
    to: recipient,
    messageId,
    /** Duração em segundos: 86400 (24 h), 604800 (7 dias) ou 2592000 (30 dias). Padrão: 7 dias. */
    duration: vine.enum([86_400, 604_800, 2_592_000] as const).optional(),
    unpin: vine.boolean().optional(),
  }),
}

export type MessageType = keyof typeof messageValidators
export const MESSAGE_TYPES = Object.keys(messageValidators) as MessageType[]

export const listMessagesValidator = vine.create({
  limit: vine.number().min(1).max(200).optional(),
})

export const listChatsValidator = vine.create({
  type: vine
    .enum(['all', 'individual', 'group', 'community', 'newsletter', 'status'] as const)
    .optional(),
  search: vine.string().trim().maxLength(255).optional(),
})

/** Busca textual nas mensagens (tsvector). */
export const searchMessagesValidator = vine.create({
  q: vine.string().trim().minLength(2).maxLength(200),
  chatJid: vine.string().trim().maxLength(255).optional(),
  limit: vine.number().withoutDecimals().min(1).max(200).optional(),
})

/** Busca dentro de um chat (tela do chat). */
export const chatSearchValidator = vine.create({
  q: vine.string().trim().minLength(2).maxLength(200),
})

/** Alteração de um chat: flag "Utilização de IA". */
export const updateChatValidator = vine.create({
  aiEnabled: vine.boolean(),
})

/** Transcrição de um áudio: `force` refaz mesmo se já houver uma salva. */
export const transcribeMessageValidator = vine.create({
  force: vine.boolean().optional(),
})

/** Tradução de uma mensagem: código (es, pt-BR) ou nome do idioma ("Spanish"). */
export const translateMessageValidator = vine.create({
  language: vine
    .string()
    .trim()
    .minLength(2)
    .maxLength(40)
    .regex(/^[\p{L}][\p{L}\s()-]*$/u),
})

/** Provedor de IA da conexão. */
export const aiSettingsValidator = vine.create({
  provider: vine.enum(['anthropic', 'openai', 'compatible', 'local'] as const),
  model: vine.string().trim().minLength(1).maxLength(255),
  /** Vazio/ausente mantém a chave salva; `null` apaga. */
  apiKey: vine.string().trim().maxLength(500).nullable().optional(),
  baseUrl: vine
    .string()
    .trim()
    .url({ require_tld: false, protocols: ['http', 'https'] })
    .maxLength(500)
    .optional()
    .requiredWhen('provider', '=', 'compatible'),
  host: vine
    .string()
    .trim()
    .maxLength(255)
    .regex(/^(https?:\/\/)?[\w.-]+$/)
    .optional()
    .requiredWhen('provider', '=', 'local'),
  port: vine
    .number()
    .withoutDecimals()
    .min(1)
    .max(65_535)
    .optional()
    .requiredWhen('provider', '=', 'local'),
  systemPrompt: vine.string().trim().maxLength(8_000).nullable().optional(),
  contextMessages: vine.number().withoutDecimals().min(1).max(100).optional(),
  maxTokens: vine.number().withoutDecimals().min(64).max(16_000).optional(),
  /** Modelo de transcrição das ligações. Vazio usa o padrão do provedor. */
  transcriptionModel: vine.string().trim().maxLength(255).nullable().optional(),
  /** URL base da transcrição (formato da OpenAI). Obrigatória com Anthropic. */
  transcriptionBaseUrl: vine
    .string()
    .trim()
    .url({ require_tld: false, protocols: ['http', 'https'] })
    .maxLength(500)
    .nullable()
    .optional(),
  /** Vazio/ausente mantém a chave salva; `null` apaga (usa a chave do provedor). */
  transcriptionApiKey: vine.string().trim().maxLength(500).nullable().optional(),
  /** Instruções próprias para a análise das ligações. */
  callAnalysisPrompt: vine.string().trim().maxLength(8_000).nullable().optional(),
})

/* -------------------------------- Ligações -------------------------------- */

/** Ligar: destino (número com DDI ou JID de contato) e se é de vídeo. */
export const callPlaceValidator = vine.create({
  to: vine.string().trim().minLength(5).maxLength(255),
  video: vine.boolean().optional(),
})

/** Atender: liga a câmera (só em chamadas de vídeo). */
export const callAnswerValidator = vine.create({
  video: vine.boolean().optional(),
})
