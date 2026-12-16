import { getInteractiveResponse, type WAMessage } from 'baileys'

/** Tipos de mensagem que são resposta a botões, lista ou mensagem interativa. */
export const REPLY_TYPES = new Set([
  'buttonsResponseMessage',
  'listResponseMessage',
  'templateButtonReplyMessage',
  'interactiveResponseMessage',
])

export type InteractiveReply = {
  kind: 'buttons' | 'list' | 'template' | 'native_flow'
  id: string | null
  text: string
  quotedId: string | null
}

/** Opção escolhida numa resposta a botões, lista ou mensagem interativa. */
export function interactiveReply(message: WAMessage | undefined): InteractiveReply | null {
  const reply = message ? getInteractiveResponse(message) : undefined
  if (!reply) return null
  return {
    kind: reply.type,
    id: reply.id ?? null,
    text: 'text' in reply ? reply.text : reply.title,
    quotedId: reply.quotedId ?? null,
  }
}
