/** Helpers de exibição compartilhados pelas telas do WhatsApp. */

/** Cores semânticas do Nuxt UI */
export type StatusColor = 'success' | 'warning' | 'neutral' | 'error'

export const CONNECTION_STATUS: Record<
  string,
  { label: string; color: StatusColor; icon: string }
> = {
  open: { label: 'Conectado', color: 'success', icon: 'i-lucide-circle-check' },
  connecting: { label: 'Conectando', color: 'warning', icon: 'i-lucide-loader' },
  qr: { label: 'Aguardando QR', color: 'warning', icon: 'i-lucide-qr-code' },
  closed: { label: 'Desconectado', color: 'neutral', icon: 'i-lucide-circle-pause' },
  replaced: { label: 'Aberto em outro lugar', color: 'error', icon: 'i-lucide-monitor-x' },
  logged_out: { label: 'Deslogado', color: 'error', icon: 'i-lucide-log-out' },
}

export const connectionStatus = (status: string) =>
  CONNECTION_STATUS[status] ?? { label: status, color: 'neutral' as const, icon: 'i-lucide-circle' }

export const CHAT_TYPE_ICONS: Record<string, string> = {
  individual: 'i-lucide-user',
  group: 'i-lucide-users',
  community: 'i-lucide-network',
  newsletter: 'i-lucide-megaphone',
  status: 'i-lucide-circle-dashed',
  broadcast: 'i-lucide-radio',
}

export const CHAT_TYPES: Record<string, string> = {
  individual: 'Conversa',
  group: 'Grupo',
  community: 'Comunidade',
  newsletter: 'Canal',
  status: 'Status',
  broadcast: 'Transmissão',
}

export const CALL_STATUS: Record<string, string> = {
  offer: 'Recebendo',
  ringing: 'Tocando',
  preaccept: 'Atendendo',
  accept: 'Atendida',
  reject: 'Recusada',
  timeout: 'Perdida',
  terminate: 'Encerrada',
  transport: 'Em andamento',
  relaylatency: 'Em andamento',
}

export const MEDIA_LABELS: Record<string, string> = {
  image: '📷 Foto',
  video: '🎥 Vídeo',
  audio: '🎤 Áudio',
  document: '📄 Documento',
  sticker: '🏷️ Figurinha',
}

/** Rótulos para tipos de mensagem sem texto. */
export const MESSAGE_TYPE_LABELS: Record<string, string> = {
  system: 'Aviso do sistema',
  locationMessage: '📍 Localização',
  liveLocationMessage: '📍 Localização em tempo real',
  contactMessage: '👤 Contato',
  contactsArrayMessage: '👥 Contatos',
  pollCreationMessage: '📊 Enquete',
  pollCreationMessageV2: '📊 Enquete',
  pollCreationMessageV3: '📊 Enquete',
  eventMessage: '📅 Evento',
  groupInviteMessage: '✉️ Convite de grupo',
  callLogMesssage: '📞 Chamada',
  buttonsMessage: '🔘 Botões',
  interactiveMessage: '🔘 Mensagem interativa',
  listMessage: '📋 Lista',
  templateMessage: '🔘 Botões',
  buttonsResponseMessage: '↩️ Resposta de botão',
  listResponseMessage: '↩️ Resposta de lista',
  templateButtonReplyMessage: '↩️ Resposta de botão',
  interactiveResponseMessage: '↩️ Resposta',
  albumMessage: '🖼️ Álbum',
  pinInChatMessage: '📌 Mensagem fixada',
}

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
const time = new Intl.DateTimeFormat('pt-BR', { timeStyle: 'short' })
const day = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full' })

export const formatDateTime = (iso: string | null) => (iso ? dateTime.format(new Date(iso)) : '—')
export const formatTime = (iso: string | null) => (iso ? time.format(new Date(iso)) : '')
export const formatDay = (iso: string | null) => (iso ? day.format(new Date(iso)) : '')

/** Hora se for hoje, senão data curta. */
export function formatRelative(iso: string | null) {
  if (!iso) return ''
  const date = new Date(iso)
  const today = new Date()
  return date.toDateString() === today.toDateString()
    ? time.format(date)
    : date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' })
}

export function formatPhone(phone: string | null) {
  if (!phone) return '—'
  const br = phone.match(/^55(\d{2})(\d{4,5})(\d{4})$/)
  return br ? `+55 (${br[1]}) ${br[2]}-${br[3]}` : `+${phone}`
}

export function formatBytes(bytes: number | null) {
  if (!bytes) return ''
  const units = ['B', 'KB', 'MB', 'GB']
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  return `${value.toFixed(value < 10 && unit > 0 ? 1 : 0)} ${units[unit]}`
}

/** Iniciais para avatares. */
export function initials(name: string) {
  const clean = name.replace(/^\+/, '').trim()
  if (/^\d/.test(clean)) return '#'
  const [a, b] = clean.split(/\s+/)
  return ((a?.[0] ?? '') + (b?.[0] ?? '')).toUpperCase() || '?'
}
