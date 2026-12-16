<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { router, useForm } from '@inertiajs/vue3'
import QRCode from 'qrcode'
import type { DropdownMenuItem, TabsItem } from '@nuxt/ui'
import { urlFor } from '~/client'
import AppPage from '~/components/app_page.vue'
import CallRecordingPlayer from '~/components/call_recording_player.vue'
import AppLayout from '~/layouts/app.vue'
import { cacheTags, channels, reloadOnce, useRealtime } from '~/lib/realtime'
import { useToast } from '@nuxt/ui/composables'
import {
  callState,
  deleteRecording,
  fetchCallAnalysis,
  placeCall,
  recordingUrl,
  requestAnalysis,
  type CallAnalysis,
  type RecordingTrack,
} from '~/lib/calls/store'
import { videoSupported } from '~/lib/calls/media'
import {
  CALL_STATUS,
  CHAT_TYPE_ICONS,
  CHAT_TYPES,
  MEDIA_LABELS,
  MESSAGE_TYPE_LABELS,
  connectionStatus,
  formatDateTime,
  formatPhone,
  formatRelative,
} from '~/lib/whatsapp'

defineOptions({ layout: AppLayout })

type Tab = 'chats' | 'calls' | 'labels' | 'blocked' | 'requests'
type Action = 'reconnect' | 'close' | 'logout' | 'purge'
type AiProvider = 'anthropic' | 'openai' | 'compatible' | 'local'
type AiSettings = {
  provider: AiProvider
  model: string
  hasApiKey: boolean
  baseUrl: string | null
  host: string | null
  port: number | null
  systemPrompt: string | null
  contextMessages: number
  maxTokens: number
  transcriptionModel: string | null
  transcriptionBaseUrl: string | null
  hasTranscriptionApiKey: boolean
  callAnalysisPrompt: string | null
  updatedAt: string | null
}

const props = defineProps<{
  connection: {
    key: string
    status: string
    phone: string | null
    pushName: string | null
    active: boolean
    createdAt: string
    loggedOutAt: string | null
    keepDeletedMessages: boolean
    keepDataOnLogout: boolean
    skipMediaTypes: string[]
    importHistory: boolean
    recordCalls: boolean
    analyzeCallRecordings: boolean
    qr: string | null
    reconnect: { attempt: number; nextAttemptAt: string | null } | null
  }
  stats: Record<string, number>
  ai: AiSettings | null
  messageResults: {
    id: string
    messageId: string
    chatJid: string
    chatName: string
    fromMe: boolean
    sender: string
    type: string
    snippet: string
    sentAt: string | null
  }[]
  tab: Tab
  filters: { type: string; q: string }
  chats: {
    jid: string
    type: string
    name: string
    unreadCount: number
    archived: boolean
    pinned: boolean
    muted: boolean
    lastMessageAt: string | null
    communityJid: string | null
    aiEnabled: boolean
    lastMessage: {
      text: string | null
      type: string
      mediaType: string | null
      fromMe: boolean
    } | null
  }[]
  calls: {
    id: string
    direction: 'incoming' | 'outgoing'
    from: string
    peerJid: string
    durationSeconds: number | null
    endReason: string | null
    group: string | null
    isVideo: boolean
    isGroup: boolean
    status: string
    startedAt: string | null
    acceptedAt: string | null
    endedAt: string | null
    recordingStatus: 'recording' | 'saved' | 'failed' | null
    recordingDurationSeconds: number | null
    recordingSize: number | null
    recordingHasVideo: boolean
    analysisStatus: 'pending' | 'processing' | 'done' | 'failed' | null
  }[]
  labels: {
    id: string
    name: string | null
    color: number | null
    chats: number
    messages: number
  }[]
  blocked: { jid: string; name: string; since: string | null }[]
  requests: {
    groupJid: string
    group: string
    participantJid: string
    participant: string
    method: string | null
    status: string
    at: string | null
  }[]
}>()

const key = computed(() => props.connection.key)
const status = computed(() => connectionStatus(props.connection.status))
const waitingQr = computed(
  () => props.connection.active && ['qr', 'connecting'].includes(props.connection.status)
)

/* ------------------------------- Tempo real ------------------------------- */

const liveQr = ref<string | null>(props.connection.qr)
watch(
  () => props.connection.qr,
  (qr) => (liveQr.value = qr)
)

useRealtime(channels.session(props.connection.key), async (event) => {
  if (event.type === 'qr') {
    liveQr.value = await QRCode.toDataURL(event.qr, { margin: 1, width: 280 })
  } else if (event.type === 'status') {
    reloadOnce({ only: ['connection', 'stats'] })
  } else if (event.type === 'chats') {
    reloadOnce({ only: ['chats', 'stats', 'labels', 'calls'] })
  }
})

/* --------------------------------- Ações ---------------------------------- */

const busy = ref(false)
const confirming = ref<Action | null>(null)
const confirmations: Partial<
  Record<Action | 'logoutWipe', { title: string; description: string; label: string }>
> = {
  logout: {
    title: 'Desconectar o aparelho?',
    description: 'O histórico continua salvo, mas será preciso escanear o QR code de novo.',
    label: 'Deslogar',
  },
  logoutWipe: {
    title: 'Desconectar o aparelho e apagar os dados?',
    description:
      '“Manter dados ao deslogar” está desligada: mensagens, contatos, grupos e mídias desta conexão serão apagados. Isso não pode ser desfeito.',
    label: 'Deslogar e apagar',
  },
  purge: {
    title: 'Excluir a conexão e todos os dados?',
    description:
      'Mensagens, contatos, grupos e mídias desta conexão serão apagados. Isso não pode ser desfeito.',
    label: 'Excluir tudo',
  },
}
const pending = computed(() => {
  if (confirming.value === 'logout' && !props.connection.keepDataOnLogout) {
    return confirmations.logoutWipe
  }
  return confirming.value ? confirmations[confirming.value] : undefined
})

function act(action: Action, confirmed = false) {
  if (confirmations[action] && !confirmed) {
    confirming.value = action
    return
  }
  router.post(
    urlFor('whatsapp.action', { key: key.value }),
    { action },
    {
      onStart: () => (busy.value = true),
      onFinish: () => {
        busy.value = false
        confirming.value = null
      },
    }
  )
}

const menu = computed<DropdownMenuItem[][]>(() => [
  [
    ...(props.connection.status === 'logged_out'
      ? []
      : [{ label: 'Deslogar aparelho', icon: 'i-lucide-log-out', onSelect: () => act('logout') }]),
    {
      label: 'Excluir tudo',
      icon: 'i-lucide-trash-2',
      color: 'error',
      onSelect: () => act('purge'),
    },
  ],
])

/* ------------------------------ Configurações ------------------------------ */

type Setting =
  | 'keepDeletedMessages'
  | 'keepDataOnLogout'
  | 'importHistory'
  | 'recordCalls'
  | 'analyzeCallRecordings'

const settingItems: { key: Setting; label: string; description: string }[] = [
  {
    key: 'importHistory',
    label: 'Coletar histórico antigo',
    description:
      'Ao parear, importa as mensagens antigas que estão no celular. Desligada, só as mensagens a partir da conexão são salvas (chats e contatos continuam sendo importados). Vale para o próximo pareamento.',
  },
  {
    key: 'keepDeletedMessages',
    label: 'Manter mensagem deletada',
    description:
      'Quando alguém apaga uma mensagem para todos, o texto e a mídia continuam salvos (marcados como apagados). Desligada, fica só o aviso “Mensagem apagada”.',
  },
  {
    key: 'keepDataOnLogout',
    label: 'Manter dados ao deslogar',
    description:
      'Ao deslogar (por aqui, pela API ou pelo celular), contatos, chats, mensagens e mídias continuam salvos. Desligada, tudo é apagado e só a conexão fica.',
  },
]

const callSettingItems: { key: Setting; label: string; description: string }[] = [
  {
    key: 'recordCalls',
    label: 'Gravar ligações',
    description:
      'Grava as ligações feitas ou atendidas por esta tela e salva em disco no servidor: o áudio (você num canal, o contato no outro) e, nas ligações de vídeo, a imagem de cada lado. Ligações atendidas no celular não são gravadas.',
  },
  {
    key: 'analyzeCallRecordings',
    label: 'Analisar gravações com IA',
    description:
      'Quando uma gravação é salva, a IA transcreve o áudio e escreve um resumo com assuntos, tom, pedidos e próximos passos. Usa o provedor de IA da conexão e a transcrição configurada nele.',
  },
]

const savingSetting = ref<Setting | 'skipMediaTypes' | null>(null)

const MEDIA_KIND_ITEMS = [
  { label: 'Imagens', value: 'image' },
  { label: 'Vídeos', value: 'video' },
  { label: 'Áudios', value: 'audio' },
  { label: 'Documentos', value: 'document' },
  { label: 'Figurinhas', value: 'sticker' },
]

function saveSkipMedia(skipMediaTypes: string[]) {
  router.put(
    urlFor('whatsapp.settings', { key: key.value }),
    { skipMediaTypes },
    {
      preserveScroll: true,
      only: ['connection'],
      onStart: () => (savingSetting.value = 'skipMediaTypes'),
      onFinish: () => (savingSetting.value = null),
    }
  )
}

function toggleSetting(setting: Setting, value: boolean) {
  router.put(
    urlFor('whatsapp.settings', { key: key.value }),
    { [setting]: value },
    {
      preserveScroll: true,
      only: ['connection'],
      onStart: () => (savingSetting.value = setting),
      onFinish: () => (savingSetting.value = null),
    }
  )
}

/* ------------------------------------ IA ------------------------------------ */

const AI_PROVIDERS: { label: string; value: AiProvider; description: string }[] = [
  { label: 'Claude (Anthropic)', value: 'anthropic', description: 'API da Anthropic.' },
  { label: 'ChatGPT (OpenAI)', value: 'openai', description: 'API da OpenAI.' },
  {
    label: 'Outra API compatível',
    value: 'compatible',
    description: 'Qualquer API no formato da OpenAI (OpenRouter, Groq, DeepSeek…).',
  },
  {
    label: 'IA local',
    value: 'local',
    description: 'Servidor na sua rede no formato da OpenAI (Ollama, LM Studio, vLLM…).',
  },
]
const MODEL_HINTS: Record<AiProvider, string> = {
  anthropic: 'claude-opus-5-5',
  openai: 'Nome do modelo na OpenAI',
  compatible: 'Nome do modelo no provedor',
  local: 'ex.: llama3.1 (Ollama)',
}

const aiOpen = ref(false)
const aiForm = useForm({
  provider: (props.ai?.provider ?? 'anthropic') as AiProvider,
  model: props.ai?.model ?? 'claude-opus-5-5',
  apiKey: '',
  baseUrl: props.ai?.baseUrl ?? '',
  host: props.ai?.host ?? 'localhost',
  port: props.ai?.port ?? 11434,
  systemPrompt: props.ai?.systemPrompt ?? '',
  contextMessages: props.ai?.contextMessages ?? 20,
  maxTokens: props.ai?.maxTokens ?? 1024,
  transcriptionModel: props.ai?.transcriptionModel ?? '',
  transcriptionBaseUrl: props.ai?.transcriptionBaseUrl ?? '',
  transcriptionApiKey: '',
  callAnalysisPrompt: props.ai?.callAnalysisPrompt ?? '',
})
const needsKey = computed(() => ['anthropic', 'openai'].includes(aiForm.provider))
const providerLabel = (value: string) => AI_PROVIDERS.find((p) => p.value === value)?.label ?? value

watch(
  () => aiForm.provider,
  (provider, previous) => {
    // Sugere o modelo padrão da Anthropic só ao trocar para ela sem modelo próprio.
    if (provider === 'anthropic' && (!aiForm.model || previous)) {
      aiForm.model = props.ai?.provider === 'anthropic' ? props.ai.model : 'claude-opus-5-5'
    } else if (previous === 'anthropic' && aiForm.model.startsWith('claude-')) {
      aiForm.model = ''
    }
  }
)

function saveAi() {
  aiForm
    .transform((data) => ({
      provider: data.provider,
      model: data.model,
      // Vazio mantém a chave salva
      apiKey: data.apiKey || undefined,
      baseUrl: data.provider === 'compatible' ? data.baseUrl : undefined,
      host: data.provider === 'local' ? data.host : undefined,
      port: data.provider === 'local' ? Number(data.port) : undefined,
      systemPrompt: data.systemPrompt || null,
      contextMessages: Number(data.contextMessages),
      maxTokens: Number(data.maxTokens),
      transcriptionModel: data.transcriptionModel || null,
      transcriptionBaseUrl: data.transcriptionBaseUrl || null,
      // Vazio mantém a chave salva
      transcriptionApiKey: data.transcriptionApiKey || undefined,
      callAnalysisPrompt: data.callAnalysisPrompt || null,
    }))
    .put(urlFor('whatsapp.ai.save', { key: key.value }), {
      preserveScroll: true,
      onSuccess: () => {
        aiForm.apiKey = ''
        aiForm.transcriptionApiKey = ''
        if (!Object.keys(aiForm.errors).length) aiOpen.value = false
      },
    })
}

const aiBusy = ref(false)
function testAi() {
  router.post(
    urlFor('whatsapp.ai.test', { key: key.value }),
    {},
    {
      preserveScroll: true,
      onStart: () => (aiBusy.value = true),
      onFinish: () => (aiBusy.value = false),
    }
  )
}
function removeAi() {
  router.delete(urlFor('whatsapp.ai.delete', { key: key.value }), { preserveScroll: true })
}

/** Divide o trecho da busca nas partes destacadas («...») e normais. */
function highlight(snippet: string) {
  return snippet
    .split(/(«[^»]*»)/)
    .filter(Boolean)
    .map((part) =>
      part.startsWith('«') && part.endsWith('»')
        ? { text: part.slice(1, -1), mark: true }
        : { text: part, mark: false }
    )
}

/* ---------------------------- Abas e filtros ------------------------------ */

const tabs = computed<TabsItem[]>(() => [
  { label: 'Chats', value: 'chats', icon: 'i-lucide-messages-square' },
  {
    label: 'Chamadas',
    value: 'calls',
    icon: 'i-lucide-phone',
    badge: props.stats.calls || undefined,
  },
  {
    label: 'Etiquetas',
    value: 'labels',
    icon: 'i-lucide-tag',
    badge: props.stats.labels || undefined,
  },
  {
    label: 'Bloqueados',
    value: 'blocked',
    icon: 'i-lucide-ban',
    badge: props.stats.blocked || undefined,
  },
  {
    label: 'Pedidos de entrada',
    value: 'requests',
    icon: 'i-lucide-user-plus',
    badge: props.stats.requests || undefined,
  },
])

const activeTab = computed({
  get: () => props.tab as string,
  set: (tab: string) =>
    router.get(urlFor('whatsapp.show', { key: key.value }), { tab }, { preserveScroll: true }),
})

const typeFilters = [
  { label: 'Todos', value: 'all' },
  { label: 'Conversas', value: 'individual' },
  { label: 'Grupos', value: 'group' },
  { label: 'Comunidades', value: 'community' },
  { label: 'Canais', value: 'newsletter' },
  { label: 'Status', value: 'status' },
]

const search = ref(props.filters.q)
let searchTimer: ReturnType<typeof setTimeout> | undefined

function applyFilters(next: Partial<{ type: string; q: string }>) {
  router.get(
    urlFor('whatsapp.show', { key: key.value }),
    { tab: 'chats', type: props.filters.type, q: search.value, ...next },
    {
      preserveState: true,
      preserveScroll: true,
      replace: true,
      only: ['chats', 'filters', 'messageResults'],
    }
  )
}
watch(search, (q) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => applyFilters({ q }), 300)
})

const filtered = computed(() => Boolean(props.filters.q) || props.filters.type !== 'all')

const statCards = computed(() => [
  { label: 'Conversas', value: props.stats.individual, icon: 'i-lucide-user' },
  { label: 'Grupos', value: props.stats.group, icon: 'i-lucide-users' },
  { label: 'Comunidades', value: props.stats.community, icon: 'i-lucide-network' },
  { label: 'Canais', value: props.stats.newsletter, icon: 'i-lucide-megaphone' },
  { label: 'Contatos', value: props.stats.contacts, icon: 'i-lucide-contact' },
  { label: 'Mensagens', value: props.stats.messages, icon: 'i-lucide-message-square-text' },
  { label: 'Mídias na fila', value: props.stats.pendingMedia, icon: 'i-lucide-download' },
])

const qrSteps = [
  'Abra o WhatsApp no celular.',
  'Toque em Mais opções (ou Configurações) e depois em Dispositivos conectados.',
  'Toque em Conectar um dispositivo e aponte a câmera para este código.',
]

function preview(chat: (typeof props.chats)[number]) {
  const m = chat.lastMessage
  if (!m) return ''
  const body =
    m.text || (m.mediaType ? MEDIA_LABELS[m.mediaType] : MESSAGE_TYPE_LABELS[m.type]) || ''
  return (m.fromMe ? 'Você: ' : '') + body
}

const missedCall = (callStatus: string) => ['timeout', 'reject'].includes(callStatus)

/* ------------------------- Ligações (aba Chamadas) ------------------------ */

type CallRow = (typeof props.calls)[number]

const toast = useToast()
const canVideoCall = videoSupported()
const canCallBack = computed(
  () =>
    props.connection.active &&
    props.connection.status === 'open' &&
    (!callState.current || callState.current.phase === 'ended')
)

function callIcon(c: CallRow) {
  if (c.isVideo) return 'i-lucide-video'
  if (c.direction === 'outgoing') return 'i-lucide-phone-outgoing'
  return missedCall(c.status) ? 'i-lucide-phone-missed' : 'i-lucide-phone-incoming'
}

function formatCallDuration(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = String(seconds % 60).padStart(2, '0')
  return `${m}:${s}`
}

function callBack(c: CallRow, video: boolean) {
  placeCall(props.connection.key, { jid: c.peerJid, name: c.from }, { video }).catch(
    (error: Error) => toast.add({ title: 'Ligação', description: error.message, color: 'error' })
  )
}

/* ------------------------- Gravações das ligações ------------------------- */

const ANALYSIS_STATUS: Record<
  string,
  { label: string; color: 'neutral' | 'info' | 'success' | 'error' }
> = {
  pending: { label: 'Análise na fila', color: 'neutral' },
  processing: { label: 'Analisando…', color: 'info' },
  done: { label: 'Analisada', color: 'success' },
  failed: { label: 'Análise falhou', color: 'error' },
}

const recordingOf = ref<CallRow | null>(null)
const recordingDetails = ref<CallAnalysis | null>(null)
const recordingBusy = ref(false)
const confirmDeleteRecording = ref(false)

function formatBytes(bytes: number | null) {
  if (!bytes) return ''
  const mb = bytes / 1024 / 1024
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`
}

/** Vídeo gravado de um lado, no formato do player (só depois de carregar os detalhes). */
function videoTrack(side: RecordingTrack) {
  const c = recordingOf.value
  const info = recordingDetails.value?.recordingVideo?.[side]
  if (!c || !info) return null
  return { url: recordingUrl(key.value, c.id, { track: side }), offsetMs: info.offsetMs }
}

const downloadItems = computed<DropdownMenuItem[]>(() => {
  const c = recordingOf.value
  if (!c) return []
  const video = recordingDetails.value?.recordingVideo ?? {}
  const item = (label: string, track: 'audio' | RecordingTrack, size?: number | null) => ({
    label: size ? `${label} (${formatBytes(size)})` : label,
    icon: track === 'audio' ? 'i-lucide-file-audio' : 'i-lucide-file-video',
    href: recordingUrl(key.value, c.id, { track, download: true }),
    external: true,
  })
  return [
    item('Áudio (WAV)', 'audio', c.recordingSize),
    ...(video.peer ? [item('Vídeo do contato (MP4)', 'peer', video.peer.size)] : []),
    ...(video.local ? [item('Seu vídeo (MP4)', 'local', video.local.size)] : []),
  ]
})

async function loadRecording(c: CallRow) {
  try {
    recordingDetails.value = await fetchCallAnalysis(key.value, c.id)
  } catch (error) {
    toast.add({ title: 'Gravação', description: (error as Error).message, color: 'error' })
  }
}

function openRecording(c: CallRow) {
  recordingOf.value = c
  recordingDetails.value = null
  confirmDeleteRecording.value = false
  void loadRecording(c)
}

async function analyzeRecording() {
  const c = recordingOf.value
  if (!c) return
  recordingBusy.value = true
  try {
    await requestAnalysis(key.value, c.id)
    await loadRecording(c)
    toast.add({ title: 'Análise na fila', description: 'A transcrição pode levar alguns minutos.' })
  } catch (error) {
    toast.add({ title: 'Análise', description: (error as Error).message, color: 'error' })
  } finally {
    recordingBusy.value = false
  }
}

async function removeRecording() {
  const c = recordingOf.value
  if (!c) return
  recordingBusy.value = true
  try {
    await deleteRecording(key.value, c.id)
    recordingOf.value = null
    router.reload({ only: ['calls'] })
  } catch (error) {
    toast.add({ title: 'Gravação', description: (error as Error).message, color: 'error' })
  } finally {
    recordingBusy.value = false
  }
}

// A lista recarrega em tempo real; com o modal aberto, atualiza a análise junto.
watch(
  () => props.calls,
  (calls) => {
    const open = recordingOf.value
    if (!open) return
    const fresh = calls.find((c) => c.id === open.id)
    if (!fresh) return
    const changed =
      fresh.analysisStatus !== open.analysisStatus || fresh.recordingStatus !== open.recordingStatus
    recordingOf.value = fresh
    if (changed) void loadRecording(fresh)
  }
)

const JOIN_METHODS: Record<string, string> = {
  invite_link: 'Link de convite',
  linked_group_join: 'Pela comunidade',
  non_admin_add: 'Adicionado por membro',
}
const JOIN_STATUS: Record<string, { label: string; color: 'warning' | 'neutral' | 'error' }> = {
  created: { label: 'Pendente', color: 'warning' },
  revoked: { label: 'Cancelado', color: 'neutral' },
  rejected: { label: 'Recusado', color: 'error' },
}

const labelColor = (color: number | null) => `hsl(${((color ?? 0) * 37) % 360} 65% 48%)`
</script>

<template>
  <AppPage :title="connection.pushName ?? 'Conexão'">
    <template #leading>
      <UButton
        :to="urlFor('whatsapp.index')"
        icon="i-lucide-arrow-left"
        color="neutral"
        variant="ghost"
        size="sm"
        aria-label="Voltar"
      />
    </template>

    <template #actions>
      <UBadge :color="status.color" :icon="status.icon" variant="subtle" :label="status.label" />
      <UButton
        v-if="!connection.active"
        :label="connection.status === 'logged_out' ? 'Parear de novo' : 'Reconectar'"
        icon="i-lucide-plug"
        :loading="busy"
        @click="act('reconnect')"
      />
      <UButton
        v-else
        label="Fechar"
        icon="i-lucide-power-off"
        color="neutral"
        variant="outline"
        :loading="busy"
        @click="act('close')"
      />
      <UDropdownMenu :items="menu" :content="{ align: 'end' }">
        <UButton
          icon="i-lucide-ellipsis-vertical"
          color="neutral"
          variant="ghost"
          aria-label="Mais ações"
        />
      </UDropdownMenu>
    </template>

    <div class="space-y-6">
      <!-- Identificação -->
      <div class="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted">
        <span class="inline-flex items-center gap-1.5">
          <UIcon name="i-lucide-phone" class="size-4" />
          {{ formatPhone(connection.phone) }}
        </span>
        <span class="inline-flex items-center gap-1.5 font-mono text-xs">
          <UIcon name="i-lucide-key-round" class="size-4" />
          {{ connection.key }}
        </span>
        <span class="inline-flex items-center gap-1.5">
          <UIcon name="i-lucide-calendar" class="size-4" />
          Criada em {{ formatDateTime(connection.createdAt) }}
        </span>
      </div>

      <!-- QR code -->
      <UCard v-if="waitingQr" class="ring-primary/30">
        <div class="flex flex-col items-center gap-8 md:flex-row">
          <div
            class="grid size-64 shrink-0 place-items-center rounded-xl bg-white p-3 ring-1 ring-default"
          >
            <img
              v-if="liveQr"
              :src="liveQr"
              alt="QR code para conectar o WhatsApp"
              class="size-full"
            />
            <div v-else class="flex flex-col items-center gap-2 text-sm text-neutral-500">
              <UIcon name="i-lucide-loader" class="size-6 animate-spin" />
              Gerando QR code…
            </div>
          </div>
          <div class="space-y-4">
            <div>
              <h2 class="text-lg font-semibold text-highlighted">Conecte o WhatsApp</h2>
              <p class="text-sm text-muted">O código é renovado sozinho a cada poucos segundos.</p>
            </div>
            <ol class="space-y-3 text-sm">
              <li v-for="(step, i) in qrSteps" :key="i" class="flex gap-3">
                <span
                  class="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
                >
                  {{ i + 1 }}
                </span>
                <span class="pt-0.5">{{ step }}</span>
              </li>
            </ol>
          </div>
        </div>
      </UCard>

      <UAlert
        v-if="connection.reconnect"
        color="info"
        variant="subtle"
        icon="i-lucide-refresh-cw"
        title="Reconectando automaticamente"
        :description="
          connection.reconnect.nextAttemptAt
            ? `A conexão caiu. Tentativa ${connection.reconnect.attempt}, a próxima às ${formatDateTime(connection.reconnect.nextAttemptAt)}. As esperas aumentam aos poucos, até 5 minutos.`
            : `A conexão caiu. Tentativa ${connection.reconnect.attempt} em andamento…`
        "
      />

      <UAlert
        v-if="connection.status === 'logged_out'"
        color="warning"
        variant="subtle"
        icon="i-lucide-info"
        title="Conexão deslogada"
        :description="`Deslogada em ${formatDateTime(connection.loggedOutAt)}. ${connection.keepDataOnLogout ? 'O histórico continua salvo' : 'Os dados da conexão foram apagados'}; use “Parear de novo” para ler um novo QR code.`"
      />

      <!-- Configurações -->
      <UCard :ui="{ body: 'p-0 sm:p-0' }">
        <template #header>
          <div class="flex items-center gap-2 font-medium text-highlighted">
            <UIcon name="i-lucide-settings-2" class="size-4" />
            Retenção de dados
          </div>
        </template>
        <ul class="divide-y divide-default">
          <li
            v-for="item in settingItems"
            :key="item.key"
            class="flex items-start justify-between gap-6 px-4 py-3 sm:px-6"
          >
            <div class="space-y-0.5">
              <p class="text-sm font-medium text-highlighted">{{ item.label }}</p>
              <p class="text-sm text-muted">{{ item.description }}</p>
            </div>
            <USwitch
              :model-value="connection[item.key]"
              :loading="savingSetting === item.key"
              :disabled="savingSetting !== null"
              :aria-label="item.label"
              @update:model-value="(value: boolean) => toggleSetting(item.key, value)"
            />
          </li>
          <li class="space-y-3 px-4 py-3 sm:px-6">
            <div class="space-y-0.5">
              <p class="text-sm font-medium text-highlighted">Não baixar mídias</p>
              <p class="text-sm text-muted">
                Marque os tipos que não devem ser baixados para o servidor. A mensagem continua
                salva (com legenda e nome do arquivo), só o arquivo não é baixado. Vale para as
                próximas mídias e para as que ainda estão na fila.
              </p>
            </div>
            <UCheckboxGroup
              :model-value="connection.skipMediaTypes"
              :items="MEDIA_KIND_ITEMS"
              orientation="horizontal"
              :disabled="savingSetting !== null"
              :ui="{ fieldset: 'flex-wrap gap-x-5 gap-y-2' }"
              @update:model-value="(value: unknown[]) => saveSkipMedia(value as string[])"
            />
          </li>
        </ul>
      </UCard>

      <!-- Gravação e análise de ligações -->
      <UCard :ui="{ body: 'p-0 sm:p-0' }">
        <template #header>
          <div class="flex items-center gap-2 font-medium text-highlighted">
            <UIcon name="i-lucide-mic" class="size-4" />
            Ligações
          </div>
        </template>
        <ul class="divide-y divide-default">
          <li
            v-for="item in callSettingItems"
            :key="item.key"
            class="flex items-start justify-between gap-6 px-4 py-3 sm:px-6"
          >
            <div class="space-y-0.5">
              <p class="text-sm font-medium text-highlighted">{{ item.label }}</p>
              <p class="text-sm text-muted">{{ item.description }}</p>
              <p
                v-if="
                  item.key === 'analyzeCallRecordings' &&
                  connection.analyzeCallRecordings &&
                  !connection.recordCalls
                "
                class="text-sm text-warning"
              >
                Só funciona com “Gravar ligações” ligada.
              </p>
              <p
                v-if="
                  item.key === 'analyzeCallRecordings' && connection.analyzeCallRecordings && !ai
                "
                class="text-sm text-warning"
              >
                Configure o provedor de IA abaixo para as análises rodarem.
              </p>
            </div>
            <USwitch
              :model-value="connection[item.key]"
              :loading="savingSetting === item.key"
              :disabled="savingSetting !== null"
              :aria-label="item.label"
              @update:model-value="(value: boolean) => toggleSetting(item.key, value)"
            />
          </li>
        </ul>
        <UAlert
          v-if="connection.recordCalls"
          icon="i-lucide-shield-alert"
          color="warning"
          variant="subtle"
          class="rounded-none border-t border-default"
          title="Avise antes de gravar"
          description="Gravar uma conversa envolve dados pessoais (LGPD). Informe a outra pessoa no início da ligação e use as gravações só para a finalidade informada. As gravações ficam na pasta de mídias do servidor e são apagadas com os dados da conexão."
        />
      </UCard>

      <!-- Inteligência artificial -->
      <UCard>
        <template #header>
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-2 font-medium text-highlighted">
              <UIcon name="i-lucide-bot" class="size-4" />
              Inteligência artificial
            </div>
            <div class="flex gap-2">
              <UButton
                v-if="ai"
                label="Testar"
                icon="i-lucide-flask-conical"
                color="neutral"
                variant="outline"
                size="sm"
                :loading="aiBusy"
                @click="testAi"
              />
              <UButton
                :label="ai ? 'Editar' : 'Configurar'"
                icon="i-lucide-settings"
                size="sm"
                @click="aiOpen = true"
              />
            </div>
          </div>
        </template>
        <p v-if="ai" class="text-sm text-muted">
          <span class="font-medium text-highlighted">{{ providerLabel(ai.provider) }}</span>
          · modelo <span class="font-mono">{{ ai.model }}</span>
          <template v-if="ai.provider === 'local'">
            · <span class="font-mono">{{ ai.host }}:{{ ai.port }}</span>
          </template>
          <template v-else-if="ai.provider === 'compatible'">
            · <span class="font-mono">{{ ai.baseUrl }}</span>
          </template>
          · últimas {{ ai.contextMessages }} mensagens como contexto. Ligue a
          <strong>Utilização de IA</strong> em cada chat que a IA deve responder.
        </p>
        <p v-else class="text-sm text-muted">
          Nenhum provedor configurado. Configure o Claude, o ChatGPT, outra API compatível ou uma IA
          local para responder automaticamente os chats com “Utilização de IA” ligada.
        </p>
      </UCard>

      <!-- Estatísticas -->
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        <UCard v-for="s in statCards" :key="s.label" variant="subtle" :ui="{ body: 'sm:p-4' }">
          <div class="flex items-center gap-2 text-xs text-muted">
            <UIcon :name="s.icon" class="size-3.5" />
            {{ s.label }}
          </div>
          <p class="mt-1.5 text-2xl font-semibold tabular-nums text-highlighted">
            {{ s.value ?? 0 }}
          </p>
        </UCard>
      </div>

      <!-- Abas -->
      <UTabs v-model="activeTab" :items="tabs" :content="false" variant="link" class="w-full" />

      <!-- Chats -->
      <section v-if="tab === 'chats'" class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap gap-1.5">
            <UButton
              v-for="f in typeFilters"
              :key="f.value"
              :label="f.label"
              size="sm"
              :color="filters.type === f.value ? 'primary' : 'neutral'"
              :variant="filters.type === f.value ? 'solid' : 'outline'"
              @click="applyFilters({ type: f.value })"
            />
          </div>
          <UInput
            v-model="search"
            icon="i-lucide-search"
            placeholder="Buscar chats e mensagens"
            class="w-full sm:w-72"
          />
        </div>

        <UCard :ui="{ body: 'p-0 sm:p-0' }">
          <ul v-if="chats.length" class="divide-y divide-default">
            <li v-for="chat in chats" :key="chat.jid">
              <ULink
                :to="urlFor('whatsapp.chats.show', { key: connection.key, jid: chat.jid })"
                prefetch
                cache-for="30s"
                :cache-tags="cacheTags.chat(connection.key, chat.jid)"
                class="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-elevated/60"
              >
                <UAvatar
                  :alt="chat.name"
                  :icon="chat.type === 'individual' ? undefined : CHAT_TYPE_ICONS[chat.type]"
                />
                <div class="min-w-0 flex-1">
                  <div class="flex items-center justify-between gap-3">
                    <span class="truncate font-medium text-highlighted">{{ chat.name }}</span>
                    <span
                      class="shrink-0 text-xs"
                      :class="chat.unreadCount ? 'font-medium text-primary' : 'text-dimmed'"
                    >
                      {{ formatRelative(chat.lastMessageAt) }}
                    </span>
                  </div>
                  <div class="flex items-center justify-between gap-3">
                    <span class="truncate text-sm text-muted">{{ preview(chat) }}</span>
                    <span class="flex shrink-0 items-center gap-1.5">
                      <UBadge
                        v-if="chat.type !== 'individual'"
                        :label="CHAT_TYPES[chat.type] ?? chat.type"
                        color="neutral"
                        variant="soft"
                        size="sm"
                      />
                      <UIcon
                        v-if="chat.aiEnabled"
                        name="i-lucide-bot"
                        class="size-3.5 text-primary"
                        aria-label="IA ligada"
                      />
                      <UIcon v-if="chat.pinned" name="i-lucide-pin" class="size-3.5 text-dimmed" />
                      <UIcon
                        v-if="chat.muted"
                        name="i-lucide-bell-off"
                        class="size-3.5 text-dimmed"
                      />
                      <UBadge
                        v-if="chat.unreadCount"
                        :label="String(chat.unreadCount)"
                        size="sm"
                        class="rounded-full"
                      />
                    </span>
                  </div>
                </div>
              </ULink>
            </li>
          </ul>
          <UEmpty
            v-else
            icon="i-lucide-messages-square"
            :title="filtered ? 'Nenhum chat encontrado' : 'Nenhum chat sincronizado ainda'"
            :description="
              filtered
                ? 'Tente outro filtro ou busca.'
                : 'As conversas aparecem aqui assim que o WhatsApp sincronizar.'
            "
            variant="naked"
            class="py-12"
          />
        </UCard>

        <!-- Mensagens encontradas (busca textual) -->
        <UCard v-if="filters.q.length >= 2" :ui="{ body: 'p-0 sm:p-0' }">
          <template #header>
            <div class="flex items-center gap-2 font-medium text-highlighted">
              <UIcon name="i-lucide-text-search" class="size-4" />
              Mensagens com “{{ filters.q }}”
              <UBadge :label="String(messageResults.length)" color="neutral" variant="soft" />
            </div>
          </template>
          <ul v-if="messageResults.length" class="divide-y divide-default">
            <li v-for="r in messageResults" :key="r.id">
              <ULink
                :to="urlFor('whatsapp.chats.show', { key: connection.key, jid: r.chatJid })"
                class="block px-4 py-3 transition-colors hover:bg-elevated/60"
              >
                <div class="flex items-center justify-between gap-3 text-sm">
                  <span class="truncate font-medium text-highlighted">{{ r.chatName }}</span>
                  <span class="shrink-0 text-xs text-dimmed">{{ formatDateTime(r.sentAt) }}</span>
                </div>
                <p class="mt-0.5 line-clamp-2 text-sm text-muted">
                  <span class="text-toned">{{ r.sender }}:</span>
                  <template v-for="(part, i) in highlight(r.snippet)" :key="i">
                    <mark v-if="part.mark" class="rounded bg-primary/15 px-0.5 text-highlighted">{{
                      part.text
                    }}</mark>
                    <template v-else>{{ part.text }}</template>
                  </template>
                </p>
              </ULink>
            </li>
          </ul>
          <p v-else class="px-4 py-6 text-center text-sm text-muted">
            Nenhuma mensagem encontrada. A busca entende plural e conjugação (“boletos” acha
            “boleto”); use aspas para frase exata e -palavra para excluir.
          </p>
        </UCard>
      </section>

      <!-- Chamadas -->
      <UCard v-else-if="tab === 'calls'" :ui="{ body: 'p-0 sm:p-0' }">
        <ul v-if="calls.length" class="divide-y divide-default">
          <li v-for="c in calls" :key="c.id" class="flex items-center gap-3 px-4 py-3">
            <div
              class="grid size-9 shrink-0 place-items-center rounded-full"
              :class="
                missedCall(c.status) ? 'bg-error/10 text-error' : 'bg-primary/10 text-primary'
              "
            >
              <UIcon :name="callIcon(c)" class="size-4" />
            </div>
            <div class="min-w-0 flex-1">
              <p class="truncate font-medium text-highlighted">{{ c.from }}</p>
              <p class="truncate text-sm text-muted">
                {{ c.direction === 'outgoing' ? 'Feita' : 'Recebida' }} ·
                {{ c.isVideo ? 'Vídeo' : 'Voz' }}{{ c.group ? ` · em ${c.group}` : ''
                }}{{ c.durationSeconds ? ` · ${formatCallDuration(c.durationSeconds)}` : '' }}
              </p>
            </div>
            <UTooltip v-if="c.recordingStatus === 'recording'" text="Gravando">
              <UIcon name="i-lucide-circle-dot" class="size-4 animate-pulse text-error" />
            </UTooltip>
            <UButton
              v-else-if="c.recordingStatus"
              :icon="
                c.recordingStatus === 'failed'
                  ? 'i-lucide-mic-off'
                  : c.recordingHasVideo
                    ? 'i-lucide-clapperboard'
                    : 'i-lucide-audio-lines'
              "
              :label="c.analysisStatus ? ANALYSIS_STATUS[c.analysisStatus]?.label : 'Gravação'"
              :color="
                c.recordingStatus === 'failed'
                  ? 'error'
                  : c.analysisStatus
                    ? (ANALYSIS_STATUS[c.analysisStatus]?.color ?? 'neutral')
                    : 'neutral'
              "
              variant="soft"
              size="xs"
              @click="openRecording(c)"
            />
            <div v-if="canCallBack && !c.isGroup" class="flex gap-1">
              <UTooltip text="Ligar (voz)">
                <UButton
                  icon="i-lucide-phone"
                  color="neutral"
                  variant="ghost"
                  size="sm"
                  aria-label="Ligar (voz)"
                  @click="callBack(c, false)"
                />
              </UTooltip>
              <UTooltip v-if="canVideoCall" text="Ligar (vídeo)">
                <UButton
                  icon="i-lucide-video"
                  color="neutral"
                  variant="ghost"
                  size="sm"
                  aria-label="Ligar (vídeo)"
                  @click="callBack(c, true)"
                />
              </UTooltip>
            </div>
            <div class="text-right">
              <UBadge
                :label="CALL_STATUS[c.status] ?? c.status"
                :color="missedCall(c.status) ? 'error' : c.acceptedAt ? 'success' : 'neutral'"
                variant="subtle"
              />
              <p class="mt-1 text-xs text-dimmed">{{ formatDateTime(c.startedAt) }}</p>
            </div>
          </li>
        </ul>
        <UEmpty
          v-else
          icon="i-lucide-phone"
          title="Nenhuma chamada registrada"
          variant="naked"
          class="py-12"
        />
      </UCard>

      <!-- Etiquetas -->
      <UCard v-else-if="tab === 'labels'" :ui="{ body: 'p-0 sm:p-0' }">
        <ul v-if="labels.length" class="divide-y divide-default">
          <li v-for="l in labels" :key="l.id" class="flex items-center gap-3 px-4 py-3">
            <span class="size-3 rounded-full" :style="{ background: labelColor(l.color) }" />
            <span class="flex-1 font-medium text-highlighted">
              {{ l.name ?? `Etiqueta ${l.id}` }}
            </span>
            <span class="text-sm text-muted">{{ l.chats }} chats · {{ l.messages }} mensagens</span>
          </li>
        </ul>
        <UEmpty
          v-else
          icon="i-lucide-tag"
          title="Nenhuma etiqueta"
          description="Etiquetas existem apenas no WhatsApp Business."
          variant="naked"
          class="py-12"
        />
      </UCard>

      <!-- Bloqueados -->
      <UCard v-else-if="tab === 'blocked'" :ui="{ body: 'p-0 sm:p-0' }">
        <ul v-if="blocked.length" class="divide-y divide-default">
          <li v-for="b in blocked" :key="b.jid" class="flex items-center gap-3 px-4 py-3">
            <UAvatar :alt="b.name" />
            <div class="min-w-0 flex-1">
              <p class="truncate font-medium text-highlighted">{{ b.name }}</p>
              <p class="truncate font-mono text-xs text-muted">{{ b.jid }}</p>
            </div>
            <span class="text-xs text-dimmed">{{ formatDateTime(b.since) }}</span>
          </li>
        </ul>
        <UEmpty
          v-else
          icon="i-lucide-ban"
          title="Nenhum contato bloqueado"
          variant="naked"
          class="py-12"
        />
      </UCard>

      <!-- Pedidos de entrada -->
      <UCard v-else-if="tab === 'requests'" :ui="{ body: 'p-0 sm:p-0' }">
        <ul v-if="requests.length" class="divide-y divide-default">
          <li
            v-for="r in requests"
            :key="r.groupJid + r.participantJid"
            class="flex items-center gap-3 px-4 py-3"
          >
            <UAvatar :alt="r.participant" />
            <div class="min-w-0 flex-1">
              <p class="truncate font-medium text-highlighted">{{ r.participant }}</p>
              <p class="truncate text-sm text-muted">
                {{ r.group }} · {{ JOIN_METHODS[r.method ?? ''] ?? '—' }}
              </p>
            </div>
            <div class="text-right">
              <UBadge
                :label="JOIN_STATUS[r.status]?.label ?? r.status"
                :color="JOIN_STATUS[r.status]?.color ?? 'neutral'"
                variant="subtle"
              />
              <p class="mt-1 text-xs text-dimmed">{{ formatDateTime(r.at) }}</p>
            </div>
          </li>
        </ul>
        <UEmpty
          v-else
          icon="i-lucide-user-plus"
          title="Nenhum pedido de entrada"
          variant="naked"
          class="py-12"
        />
      </UCard>
    </div>

    <!-- Provedor de IA -->
    <UModal
      v-model:open="aiOpen"
      title="Provedor de IA"
      description="Usado nos chats com “Utilização de IA” ligada."
      :ui="{ content: 'sm:max-w-xl' }"
    >
      <template #body>
        <form id="ai-form" class="space-y-4" @submit.prevent="saveAi">
          <UFormField label="Provedor" :error="aiForm.errors.provider">
            <URadioGroup
              v-model="aiForm.provider"
              :items="AI_PROVIDERS"
              variant="table"
              class="w-full"
            />
          </UFormField>

          <UFormField label="Modelo" required :error="aiForm.errors.model">
            <UInput
              v-model="aiForm.model"
              :placeholder="MODEL_HINTS[aiForm.provider]"
              class="w-full font-mono"
            />
          </UFormField>

          <UFormField
            v-if="aiForm.provider === 'compatible'"
            label="URL base da API"
            required
            hint="termina em /v1"
            :error="aiForm.errors.baseUrl"
          >
            <UInput
              v-model="aiForm.baseUrl"
              placeholder="https://openrouter.ai/api/v1"
              class="w-full font-mono"
            />
          </UFormField>

          <div v-if="aiForm.provider === 'local'" class="grid grid-cols-3 gap-3">
            <UFormField label="HOST" required class="col-span-2" :error="aiForm.errors.host">
              <UInput v-model="aiForm.host" placeholder="localhost" class="w-full font-mono" />
            </UFormField>
            <UFormField label="PORT" required :error="aiForm.errors.port">
              <UInput
                v-model.number="aiForm.port"
                type="number"
                min="1"
                max="65535"
                class="w-full font-mono"
              />
            </UFormField>
            <p class="col-span-3 -mt-2 text-xs text-muted">
              Chamamos <span class="font-mono">http://HOST:PORT/v1/chat/completions</span>. Ollama
              usa a porta 11434; LM Studio, 1234.
            </p>
          </div>

          <UFormField
            label="Chave da API"
            :required="needsKey && !ai?.hasApiKey"
            :hint="needsKey ? undefined : 'opcional'"
            :help="
              ai?.hasApiKey ? 'Já existe uma chave salva. Deixe vazio para mantê-la.' : undefined
            "
            :error="aiForm.errors.apiKey"
          >
            <UInput
              v-model="aiForm.apiKey"
              type="password"
              autocomplete="off"
              :placeholder="ai?.hasApiKey ? '••••••••' : ''"
              class="w-full"
            />
          </UFormField>

          <UFormField
            label="Instruções para a IA"
            hint="opcional"
            help="Quem a IA é, o que pode responder e o tom. Vazio usa uma instrução padrão em português."
            :error="aiForm.errors.systemPrompt"
          >
            <UTextarea v-model="aiForm.systemPrompt" :rows="4" autoresize class="w-full" />
          </UFormField>

          <div class="grid grid-cols-2 gap-3">
            <UFormField label="Mensagens de contexto" :error="aiForm.errors.contextMessages">
              <UInput
                v-model.number="aiForm.contextMessages"
                type="number"
                min="1"
                max="100"
                class="w-full"
              />
            </UFormField>
            <UFormField label="Limite de tokens da resposta" :error="aiForm.errors.maxTokens">
              <UInput
                v-model.number="aiForm.maxTokens"
                type="number"
                min="64"
                max="16000"
                class="w-full"
              />
            </UFormField>
          </div>

          <USeparator label="Análise de ligações" />
          <p class="text-sm text-muted">
            A gravação é transcrita num endpoint
            <span class="font-mono">/audio/transcriptions</span>
            no formato da OpenAI (OpenAI, Groq, servidor Whisper local…) e o texto é analisado pelo
            modelo acima.
            <template v-if="aiForm.provider === 'anthropic'">
              A Anthropic não transcreve áudio: informe a URL de transcrição.
            </template>
            <template v-else> Vazio usa o endereço e a chave do provedor. </template>
          </p>
          <div class="grid grid-cols-2 gap-3">
            <UFormField
              label="URL da transcrição"
              class="col-span-2"
              :error="aiForm.errors.transcriptionBaseUrl"
            >
              <UInput
                v-model="aiForm.transcriptionBaseUrl"
                placeholder="https://api.openai.com/v1"
                class="w-full font-mono"
              />
            </UFormField>
            <UFormField
              label="Modelo de transcrição"
              hint="padrão: whisper-1"
              :error="aiForm.errors.transcriptionModel"
            >
              <UInput
                v-model="aiForm.transcriptionModel"
                placeholder="whisper-1"
                class="w-full font-mono"
              />
            </UFormField>
            <UFormField
              label="Chave da transcrição"
              hint="opcional"
              :help="
                ai?.hasTranscriptionApiKey
                  ? 'Já existe uma chave salva. Deixe vazio para mantê-la.'
                  : 'Com uma URL própria, a chave do provedor não é enviada para ela.'
              "
              :error="aiForm.errors.transcriptionApiKey"
            >
              <UInput
                v-model="aiForm.transcriptionApiKey"
                type="password"
                autocomplete="off"
                :placeholder="ai?.hasTranscriptionApiKey ? '••••••••' : ''"
                class="w-full"
              />
            </UFormField>
          </div>
          <UFormField
            label="Instruções para a análise"
            hint="opcional"
            help="O que a IA deve tirar de cada ligação. Vazio usa resumo, assuntos, tom, pedidos, próximos passos e resultado."
            :error="aiForm.errors.callAnalysisPrompt"
          >
            <UTextarea v-model="aiForm.callAnalysisPrompt" :rows="3" autoresize class="w-full" />
          </UFormField>
        </form>
      </template>
      <template #footer>
        <div class="flex w-full items-center justify-between gap-2">
          <UButton
            v-if="ai"
            label="Remover"
            icon="i-lucide-trash-2"
            color="error"
            variant="ghost"
            @click="(removeAi(), (aiOpen = false))"
          />
          <span v-else />
          <div class="flex gap-2">
            <UButton label="Cancelar" color="neutral" variant="outline" @click="aiOpen = false" />
            <UButton type="submit" form="ai-form" label="Salvar" :loading="aiForm.processing" />
          </div>
        </div>
      </template>
    </UModal>

    <!-- Gravação e análise de uma ligação -->
    <UModal
      :open="!!recordingOf"
      :title="recordingOf ? `Ligação com ${recordingOf.from}` : ''"
      :description="
        recordingOf
          ? `${recordingOf.direction === 'outgoing' ? 'Feita' : 'Recebida'} em ${formatDateTime(recordingOf.startedAt)}`
          : ''
      "
      :ui="{ content: 'sm:max-w-2xl' }"
      @update:open="(open: boolean) => !open && (recordingOf = null)"
    >
      <template #body>
        <div v-if="recordingOf" class="space-y-5">
          <UAlert
            v-if="recordingOf.recordingStatus === 'failed'"
            color="error"
            variant="subtle"
            icon="i-lucide-mic-off"
            title="A gravação falhou"
            description="O arquivo não pôde ser salvo. Veja os logs do servidor."
          />
          <div v-else-if="recordingOf.recordingStatus === 'saved'" class="space-y-2">
            <CallRecordingPlayer
              :key="recordingOf.id"
              :audio-url="recordingUrl(connection.key, recordingOf.id)"
              :peer="videoTrack('peer')"
              :local="videoTrack('local')"
            />
            <p class="text-xs text-muted">
              <template v-if="recordingDetails?.recordingVideo">
                Vídeo do contato com o seu no canto; o som vem da gravação de áudio.
              </template>
              Áudio estéreo: você no canal esquerdo, o contato no direito.
              {{
                recordingOf.recordingDurationSeconds !== null
                  ? `${formatCallDuration(recordingOf.recordingDurationSeconds)} · `
                  : ''
              }}{{ formatBytes(recordingOf.recordingSize) }}
            </p>
          </div>

          <div class="space-y-2">
            <div class="flex items-center justify-between gap-3">
              <p class="text-sm font-medium text-highlighted">Análise da IA</p>
              <UBadge
                v-if="recordingDetails?.analysisStatus"
                :label="ANALYSIS_STATUS[recordingDetails.analysisStatus]?.label"
                :color="ANALYSIS_STATUS[recordingDetails.analysisStatus]?.color"
                variant="subtle"
              />
            </div>
            <div v-if="!recordingDetails" class="flex items-center gap-2 text-sm text-muted">
              <UIcon name="i-lucide-loader-circle" class="size-4 animate-spin" /> Carregando…
            </div>
            <template v-else>
              <UAlert
                v-if="recordingDetails.analysisError"
                color="error"
                variant="subtle"
                icon="i-lucide-triangle-alert"
                :description="recordingDetails.analysisError"
              />
              <p
                v-if="recordingDetails.analysis"
                class="whitespace-pre-wrap rounded-md bg-elevated p-3 text-sm"
              >
                {{ recordingDetails.analysis }}
              </p>
              <p
                v-else-if="
                  recordingDetails.analysisStatus === 'pending' ||
                  recordingDetails.analysisStatus === 'processing'
                "
                class="text-sm text-muted"
              >
                A gravação está sendo transcrita e analisada. Esta janela atualiza sozinha.
              </p>
              <p v-else-if="!recordingDetails.analysisStatus" class="text-sm text-muted">
                Esta gravação ainda não foi analisada.
              </p>
              <details v-if="recordingDetails.transcript" class="text-sm">
                <summary class="cursor-pointer font-medium text-highlighted">Transcrição</summary>
                <p
                  class="mt-2 max-h-80 overflow-y-auto whitespace-pre-wrap rounded-md bg-elevated p-3 font-mono text-xs"
                >
                  {{ recordingDetails.transcript }}
                </p>
              </details>
            </template>
          </div>
        </div>
      </template>
      <template #footer>
        <div v-if="recordingOf" class="flex w-full flex-wrap items-center justify-between gap-2">
          <div class="flex gap-2">
            <template v-if="confirmDeleteRecording">
              <UButton
                label="Apagar mesmo"
                color="error"
                :loading="recordingBusy"
                @click="removeRecording"
              />
              <UButton
                label="Cancelar"
                color="neutral"
                variant="ghost"
                @click="confirmDeleteRecording = false"
              />
            </template>
            <UButton
              v-else
              label="Apagar gravação"
              icon="i-lucide-trash-2"
              color="error"
              variant="ghost"
              :disabled="recordingOf.recordingStatus === 'recording'"
              @click="confirmDeleteRecording = true"
            />
          </div>
          <div v-if="recordingOf.recordingStatus === 'saved'" class="flex gap-2">
            <UDropdownMenu :items="downloadItems">
              <UButton
                label="Baixar"
                icon="i-lucide-download"
                trailing-icon="i-lucide-chevron-down"
                color="neutral"
                variant="outline"
              />
            </UDropdownMenu>
            <UButton
              :label="recordingDetails?.analysisStatus ? 'Analisar de novo' : 'Analisar com IA'"
              icon="i-lucide-sparkles"
              :loading="recordingBusy"
              :disabled="
                !ai ||
                recordingDetails?.analysisStatus === 'pending' ||
                recordingDetails?.analysisStatus === 'processing'
              "
              @click="analyzeRecording"
            />
          </div>
        </div>
      </template>
    </UModal>

    <!-- Confirmação -->
    <UModal
      :open="!!confirming"
      :title="pending?.title"
      :description="pending?.description"
      @update:open="(open: boolean) => !open && (confirming = null)"
    >
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton label="Cancelar" color="neutral" variant="outline" @click="confirming = null" />
          <UButton
            :label="pending?.label"
            color="error"
            :loading="busy"
            @click="confirming && act(confirming, true)"
          />
        </div>
      </template>
    </UModal>
  </AppPage>
</template>
