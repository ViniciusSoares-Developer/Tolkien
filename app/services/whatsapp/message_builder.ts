import { extname } from 'node:path'
import type { MultipartFile } from '@adonisjs/core/bodyparser'
import type { AnyMessageContent, InteractiveHeader, NativeFlowButton, WAMediaUpload } from 'baileys'
import WhatsappError from './whatsapp_error.js'

/**
 * Monta o conteúdo do Baileys a partir do payload da API (já validado).
 */

export type MediaInput = {
  media?: { url?: string; base64?: string; mimetype?: string; fileName?: string }
  file?: MultipartFile
  mimetype?: string
}

type ResolvedMedia = { upload: WAMediaUpload; mimetype?: string; fileName?: string }

const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.3gp': 'video/3gpp',
  '.mov': 'video/quicktime',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg; codecs=opus',
  '.opus': 'audio/ogg; codecs=opus',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.wav': 'audio/wav',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain',
  '.csv': 'text/csv',
  '.zip': 'application/zip',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
}

const guessMime = (name?: string) => {
  if (!name) return undefined
  const clean = name.split('?')[0]
  return MIME_BY_EXT[extname(clean).toLowerCase()]
}

const baseName = (url: string) => {
  try {
    return decodeURIComponent(new URL(url).pathname.split('/').pop() || '') || undefined
  } catch {
    return undefined
  }
}

/** URL pública, base64 (com ou sem `data:...;base64,`) ou arquivo multipart. */
export function resolveMedia({ media, file, mimetype }: MediaInput): ResolvedMedia {
  if (file?.tmpPath) {
    return {
      upload: { url: file.tmpPath },
      mimetype:
        mimetype ?? (file.type ? `${file.type}/${file.subtype}` : guessMime(file.clientName)),
      fileName: file.clientName,
    }
  }

  if (media?.base64) {
    const match = media.base64.match(/^data:([^;,]+)(?:;[^,]*)?,(.*)$/s)
    const data = match ? match[2] : media.base64
    const buffer = Buffer.from(data, 'base64')
    if (!buffer.length) throw WhatsappError.invalid('`media.base64` está vazio ou inválido')
    return {
      upload: buffer,
      mimetype: media.mimetype ?? mimetype ?? match?.[1] ?? guessMime(media.fileName),
      fileName: media.fileName,
    }
  }

  if (media?.url) {
    const fileName = media.fileName ?? baseName(media.url)
    return {
      upload: { url: media.url },
      mimetype: media.mimetype ?? mimetype ?? guessMime(fileName),
      fileName,
    }
  }

  throw WhatsappError.invalid('Envie a mídia em `media.url`, `media.base64` ou no campo `file`')
}

/** vCard 3.0 de um contato. */
export function buildVcard(contact: {
  name: string
  phone: string
  organization?: string
  email?: string
}) {
  const digits = contact.phone.replace(/\D/g, '')
  const escape = (value: string) => value.replace(/[\\;,]/g, (c) => `\\${c}`)
  return [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${escape(contact.name)}`,
    contact.organization ? `ORG:${escape(contact.organization)};` : null,
    `TEL;type=CELL;type=VOICE;waid=${digits}:+${digits}`,
    contact.email ? `EMAIL:${contact.email}` : null,
    'END:VCARD',
  ]
    .filter(Boolean)
    .join('\n')
}

/** Menções: número vira JID de usuário; JID passa direto. */
export const mentionJids = (mentions?: string[]) =>
  mentions?.map((m) => (m.includes('@') ? m : `${m.replace(/\D/g, '')}@s.whatsapp.net`))

/* ----------------------- Botões e mensagens ricas ------------------------ */

type MediaSource = NonNullable<MediaInput['media']>

export type HeaderInput = {
  title?: string
  image?: MediaSource
  video?: MediaSource
  document?: MediaSource
}

export type ActionButtonInput = {
  type: 'reply' | 'url' | 'call' | 'copy'
  text: string
  id?: string
  url?: string
  phone?: string
  code?: string
}

/** Cabeçalho com título ou uma única mídia (imagem, vídeo ou documento). */
export function buildHeader(header?: HeaderInput): InteractiveHeader | undefined {
  if (!header) return undefined
  const medias = (['image', 'video', 'document'] as const).filter((k) => header[k])
  if (medias.length > 1) {
    throw WhatsappError.invalid('O cabeçalho aceita só uma mídia: image, video ou document')
  }
  const kind = medias[0]
  if (!kind) return header.title ? { title: header.title } : undefined

  const media = resolveMedia({ media: header[kind] })
  return {
    title: header.title,
    [kind]: media.upload,
    ...(kind === 'document'
      ? { mimetype: media.mimetype ?? 'application/octet-stream', fileName: media.fileName }
      : {}),
  }
}

/**
 * Converte os botões da API nos botões nativos do WhatsApp. O WhatsApp só
 * desenha respostas rápidas (até 10) ou ações (até 3), nunca as duas juntas.
 */
export function buildActionButtons(
  buttons: ActionButtonInput[],
  where = 'buttons'
): NativeFlowButton[] {
  const replies = buttons.filter((b) => b.type === 'reply').length
  if (replies && replies !== buttons.length) {
    throw WhatsappError.invalid(
      `Em ${where}, não misture botões "reply" com "url"/"call"/"copy": o WhatsApp não exibe a mensagem`
    )
  }
  if (!replies && buttons.length > 3) {
    throw WhatsappError.invalid(`Em ${where}, use no máximo 3 botões de ação (url, call, copy)`)
  }

  return buttons.map((b, index) => {
    const missing = (field: string) =>
      WhatsappError.invalid(`${where}[${index}]: o botão "${b.type}" precisa de "${field}"`)
    switch (b.type) {
      case 'reply':
        if (!b.id) throw missing('id')
        return { type: 'quick_reply', id: b.id, text: b.text }
      case 'url':
        if (!b.url) throw missing('url')
        return { type: 'cta_url', text: b.text, url: b.url }
      case 'call':
        if (!b.phone) throw missing('phone')
        return { type: 'cta_call', text: b.text, phoneNumber: `+${b.phone.replace(/\D/g, '')}` }
      case 'copy':
        if (!b.code) throw missing('code')
        return { type: 'cta_copy', text: b.text, code: b.code }
    }
  })
}

const parseDate = (value: string, field: string) => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    throw WhatsappError.invalid(`"${field}" não é uma data válida (use ISO 8601)`)
  }
  return date
}

/* ------------------------------ Por tipo ------------------------------- */

type Common = { mentions?: string[] }

export const builders = {
  text(p: Common & { text: string; linkPreview?: boolean }): AnyMessageContent {
    return {
      text: p.text,
      mentions: mentionJids(p.mentions),
      ...(p.linkPreview === false ? { linkPreview: null } : {}),
    }
  },

  image(p: Common & MediaInput & { caption?: string; viewOnce?: boolean }): AnyMessageContent {
    const m = resolveMedia(p)
    return {
      image: m.upload,
      mimetype: m.mimetype,
      caption: p.caption,
      viewOnce: p.viewOnce,
      mentions: mentionJids(p.mentions),
    }
  },

  video(
    p: Common &
      MediaInput & { caption?: string; viewOnce?: boolean; gifPlayback?: boolean; ptv?: boolean }
  ): AnyMessageContent {
    const m = resolveMedia(p)
    return {
      video: m.upload,
      mimetype: m.mimetype,
      caption: p.caption,
      viewOnce: p.viewOnce,
      gifPlayback: p.gifPlayback,
      ptv: p.ptv,
      mentions: mentionJids(p.mentions),
    }
  },

  audio(p: MediaInput & { ptt?: boolean; viewOnce?: boolean }): AnyMessageContent {
    const m = resolveMedia(p)
    return {
      audio: m.upload,
      mimetype: p.ptt ? 'audio/ogg; codecs=opus' : (m.mimetype ?? 'audio/mpeg'),
      ptt: p.ptt,
      viewOnce: p.viewOnce,
    }
  },

  document(p: Common & MediaInput & { caption?: string; fileName?: string }): AnyMessageContent {
    const m = resolveMedia(p)
    return {
      document: m.upload,
      mimetype: m.mimetype ?? 'application/octet-stream',
      fileName: p.fileName ?? m.fileName ?? 'arquivo',
      caption: p.caption,
      mentions: mentionJids(p.mentions),
    }
  },

  sticker(p: MediaInput): AnyMessageContent {
    return { sticker: resolveMedia(p).upload }
  },

  location(p: {
    latitude: number
    longitude: number
    name?: string
    address?: string
  }): AnyMessageContent {
    return {
      location: {
        degreesLatitude: p.latitude,
        degreesLongitude: p.longitude,
        name: p.name,
        address: p.address,
      },
    }
  },

  contact(p: {
    contacts: { name: string; phone: string; organization?: string; email?: string }[]
  }): AnyMessageContent {
    return {
      contacts: {
        displayName: p.contacts.length === 1 ? p.contacts[0].name : `${p.contacts.length} contatos`,
        contacts: p.contacts.map((c) => ({ displayName: c.name, vcard: buildVcard(c) })),
      },
    }
  },

  poll(p: Common & { name: string; options: string[]; multiple?: boolean }): AnyMessageContent {
    return {
      poll: {
        name: p.name,
        values: p.options,
        selectableCount: p.multiple ? p.options.length : 1,
      },
      mentions: mentionJids(p.mentions),
    }
  },

  /** Mesmo que `document`. */
  file(p: Common & MediaInput & { caption?: string; fileName?: string }): AnyMessageContent {
    return builders.document(p)
  },

  buttons(
    p: Common & {
      text: string
      footer?: string
      header?: HeaderInput
      buttons: { id: string; text: string }[]
    }
  ): AnyMessageContent {
    return {
      replyButtons: {
        body: p.text,
        footer: p.footer,
        header: buildHeader(p.header),
        buttons: p.buttons,
      },
      mentions: mentionJids(p.mentions),
    }
  },

  interactive(
    p: Common & {
      text: string
      footer?: string
      header?: HeaderInput
      buttons: ActionButtonInput[]
    }
  ): AnyMessageContent {
    return {
      interactive: {
        body: p.text,
        footer: p.footer,
        header: buildHeader(p.header),
        nativeFlow: { buttons: buildActionButtons(p.buttons) },
      },
      mentions: mentionJids(p.mentions),
    }
  },

  list(
    p: Common & {
      text: string
      buttonText: string
      title?: string
      footer?: string
      sections: { title?: string; rows: { id: string; title: string; description?: string }[] }[]
    }
  ): AnyMessageContent {
    const rows = p.sections.flatMap((section) => section.rows)
    if (rows.length > 10) throw WhatsappError.invalid('A lista aceita no máximo 10 itens no total')
    if (new Set(rows.map((r) => r.id)).size !== rows.length) {
      throw WhatsappError.invalid('Os itens da lista precisam ter "id" diferentes')
    }
    return {
      list: {
        body: p.text,
        buttonText: p.buttonText,
        title: p.title,
        footer: p.footer,
        sections: p.sections,
      },
      mentions: mentionJids(p.mentions),
    }
  },

  carousel(
    p: Common & {
      text?: string
      footer?: string
      cards: {
        image?: MediaSource
        video?: MediaSource
        title?: string
        body?: string
        footer?: string
        buttons: ActionButtonInput[]
      }[]
    }
  ): AnyMessageContent {
    return {
      interactive: {
        body: p.text,
        footer: p.footer,
        carousel: {
          cards: p.cards.map((card, index) => {
            if (Boolean(card.image) === Boolean(card.video)) {
              throw WhatsappError.invalid(
                `cards[${index}]: informe "image" ou "video" (um dos dois)`
              )
            }
            return {
              header: buildHeader({ title: card.title, image: card.image, video: card.video })!,
              body: card.body,
              footer: card.footer,
              buttons: buildActionButtons(card.buttons, `cards[${index}].buttons`),
            }
          }),
        },
      },
      mentions: mentionJids(p.mentions),
    }
  },

  event(p: {
    name: string
    description?: string
    startDate: string
    endDate?: string
    location?: { latitude: number; longitude: number; name?: string; address?: string }
    call?: 'audio' | 'video'
    extraGuestsAllowed?: boolean
  }): AnyMessageContent {
    const startDate = parseDate(p.startDate, 'startDate')
    const endDate = p.endDate ? parseDate(p.endDate, 'endDate') : undefined
    if (endDate && endDate <= startDate) {
      throw WhatsappError.invalid('"endDate" precisa ser depois de "startDate"')
    }
    return {
      event: {
        name: p.name,
        description: p.description,
        startDate,
        endDate,
        call: p.call,
        extraGuestsAllowed: p.extraGuestsAllowed,
        location: p.location && {
          degreesLatitude: p.location.latitude,
          degreesLongitude: p.location.longitude,
          name: p.location.name,
          address: p.location.address,
        },
      },
    }
  },
}

export type BuildableType = keyof typeof builders
