<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { Head, router, useForm } from '@inertiajs/vue3'
import { urlFor } from '~/client'
import AppLayout from '~/layouts/app.vue'
import { channels, reloadOnce, useRealtime } from '~/lib/realtime'
import { useToast } from '@nuxt/ui/composables'
import { requestJson } from '~/lib/http'
import { callState, placeCall } from '~/lib/calls/store'
import { videoSupported } from '~/lib/calls/media'
import {
  languageLabel,
  transcribeMessage,
  translateMessage,
  translationLanguages,
} from '~/lib/message_ai'
import {
  CHAT_TYPE_ICONS,
  chatTypeLabel,
  mediaLabel,
  messageTypeLabel,
  formatBytes,
  formatDateTime,
  formatDay,
  formatTime,
  highlightSnippet,
} from '~/lib/whatsapp'
import { t } from '~/i18n'

defineOptions({ layout: AppLayout })

type Message = {
  id: string
  messageId: string
  fromMe: boolean
  sender: string
  senderJid: string | null
  type: string
  text: string | null
  /** Audio transcript (null = not transcribed; "" = no speech). */
  transcript: string | null
  status: number | null
  sentAt: string | null
  editedAt: string | null
  deletedAt: string | null
  quoted: { sender: string; text: string } | null
  media: {
    type: string
    mime: string | null
    fileName: string | null
    size: number | null
    status: string | null
    error: string | null
    url: string | null
  } | null
  views: number | null
  reactionCounts: Record<string, number> | null
  reactions: { emoji: string; sender: string }[]
  receipts: {
    name: string
    deliveredAt: string | null
    readAt: string | null
    playedAt: string | null
  }[]
  poll: { options: { name: string; votes: number; voters: string[] }[]; totalVoters: number } | null
}

const props = defineProps<{
  connection: {
    key: string
    status: string
    active: boolean
    aiConfigured: boolean
    callsEnabled: boolean
  }
  chat: {
    jid: string
    type: string
    name: string
    unreadCount: number
    aiEnabled: boolean
    description: string | null
    group: {
      isCommunity: boolean
      adminsOnlySend: boolean
      adminsOnlyEdit: boolean
      size: number | null
      createdAt: string | null
    } | null
    newsletter: {
      subscribers: number | null
      verification: string | null
      role: string | null
    } | null
    participants: { jid: string; name: string; role: string }[]
    community: { jid: string; name: string } | null
    communityGroups: { jid: string; name: string; isAnnounce: boolean }[]
    labels: { id: string; name: string | null; color: number | null }[]
  }
  messages: Message[]
  hasMore: boolean
  limit: number
  /** Message (row id) requested with ?message=, already loaded in `messages`. */
  focusId: string | null
}>()

const key = props.connection.key
const chatJid = computed(() => props.chat.jid)
const isGroup = computed(() => ['group', 'community'].includes(props.chat.type))
const canSend = computed(() => props.connection.active && props.connection.status === 'open')
const canCompose = computed(
  () =>
    canSend.value &&
    !(
      props.chat.type === 'newsletter' &&
      !['OWNER', 'ADMIN'].includes(props.chat.newsletter?.role ?? '')
    )
)
const showInfo = ref(false)

/* -------------------------------- Ligações -------------------------------- */

const toast = useToast()
const canCall = computed(
  () => canSend.value && props.connection.callsEnabled && props.chat.type === 'individual'
)
const inCall = computed(() => !!callState.current && callState.current.phase !== 'ended')
const canVideoCall = videoSupported()

function call(video: boolean) {
  placeCall(key, { jid: chatJid.value, name: props.chat.name }, { video }).catch((error: Error) =>
    toast.add({ title: t('chat.call'), description: error.message, color: 'error' })
  )
}

/* ------------------------------- IA no chat ------------------------------- */

/** Só conversas individuais e grupos (não canais, status ou listas). */
const aiAvailable = computed(() => ['individual', 'group'].includes(props.chat.type))
const savingAi = ref(false)

function toggleAi(aiEnabled: boolean) {
  router.put(
    urlFor('whatsapp.chats.ai', { key, jid: chatJid.value }),
    { aiEnabled },
    {
      preserveScroll: true,
      only: ['chat'],
      onStart: () => (savingAi.value = true),
      onFinish: () => (savingAi.value = false),
    }
  )
}

const subtitle = computed(() => {
  const parts = [chatTypeLabel(props.chat.type)]
  if (props.chat.group?.size) parts.push(t('chat.participantsCount', { n: props.chat.group.size }))
  if (props.chat.newsletter?.subscribers)
    parts.push(t('chat.subscribers', { n: props.chat.newsletter.subscribers }))
  if (props.chat.community) parts.push(props.chat.community.name)
  return parts.join(' · ')
})

/* ------------------------------ Tempo real -------------------------------- */

const scroller = ref<HTMLElement>()
const nearBottom = () => {
  const el = scroller.value
  return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 160
}
const scrollToBottom = () =>
  nextTick(() => scroller.value && (scroller.value.scrollTop = scroller.value.scrollHeight))

useRealtime(
  computed(() => channels.chat(key, chatJid.value)),
  () => {
    const stick = nearBottom()
    reloadOnce({
      only: ['messages', 'hasMore', 'chat'],
      onSuccess: () => stick && scrollToBottom(),
    })
  }
)

const chatRoute = (
  name:
    'whatsapp.chats.read' | 'whatsapp.chats.send' | 'whatsapp.chats.poll' | 'whatsapp.chats.history'
) => urlFor(name, { key, jid: chatJid.value })

onMounted(() => {
  if (props.focusId) focusMessage(props.focusId, 'auto')
  else scrollToBottom()
  if (props.chat.unreadCount > 0 && canSend.value) {
    router.post(chatRoute('whatsapp.chats.read'), {}, { preserveScroll: true, preserveState: true })
  }
})

/* ------------------------------ Paginação --------------------------------- */

function loadMore() {
  const el = scroller.value
  const previousHeight = el?.scrollHeight ?? 0
  router.get(
    urlFor('whatsapp.chats.show', { key, jid: chatJid.value }),
    { limit: props.limit + 50 },
    {
      only: ['messages', 'hasMore', 'limit'],
      preserveState: true,
      preserveScroll: true,
      replace: true,
      onSuccess: () => nextTick(() => el && (el.scrollTop = el.scrollHeight - previousHeight)),
    }
  )
}

/* -------------------------------- Pesquisa -------------------------------- */

type SearchResult = {
  id: string
  messageId: string
  sender: string
  type: string
  snippet: string
  sentAt: string | null
}

const searchOpen = ref(false)
const searchQuery = ref('')
const searchResults = ref<SearchResult[]>([])
const searching = ref(false)
const searchError = ref<string | null>(null)
/** Result being shown in the conversation (-1 = none yet). */
const activeResult = ref(-1)
const showResultList = ref(true)
const searchInput = ref<{ inputRef?: HTMLInputElement }>()
const focusedId = ref<string | null>(null)
const searchTerm = computed(() => searchQuery.value.trim())
let searchTimer: ReturnType<typeof setTimeout> | undefined
let focusTimer: ReturnType<typeof setTimeout> | undefined
let searchSeq = 0

function openSearch() {
  searchOpen.value = true
  nextTick(() => searchInput.value?.inputRef?.focus())
}

function closeSearch() {
  clearTimeout(searchTimer)
  searchSeq++
  searchOpen.value = false
  searchQuery.value = ''
  searchResults.value = []
  searchError.value = null
  searching.value = false
  activeResult.value = -1
}

watch(searchQuery, () => {
  clearTimeout(searchTimer)
  activeResult.value = -1
  showResultList.value = true
  searchError.value = null
  const q = searchTerm.value
  if (q.length < 2) {
    searchSeq++
    searchResults.value = []
    searching.value = false
    return
  }
  searching.value = true
  searchTimer = setTimeout(() => runSearch(q), 300)
})

async function runSearch(q: string) {
  const seq = ++searchSeq
  try {
    const url = `${urlFor('whatsapp.chats.search', { key, jid: chatJid.value })}?q=${encodeURIComponent(q)}`
    const { data } = await requestJson<{ data: SearchResult[] }>('GET', url)
    if (seq !== searchSeq) return
    // Mais recentes primeiro: "mais antigo" avança na lista.
    searchResults.value = data.sort((a, b) => (b.sentAt ?? '').localeCompare(a.sentAt ?? ''))
  } catch (error) {
    if (seq !== searchSeq) return
    searchResults.value = []
    searchError.value = (error as Error).message
  } finally {
    if (seq === searchSeq) searching.value = false
  }
}

/** Shows result `index`; `step` moves from the current one (1 = older). */
function selectResult(index: number) {
  const total = searchResults.value.length
  if (!total) return
  activeResult.value = ((index % total) + total) % total
  showResultList.value = false
  goToMessage(searchResults.value[activeResult.value].id)
}
const stepResult = (direction: 1 | -1) =>
  selectResult(activeResult.value < 0 ? 0 : activeResult.value + direction)

/** Scrolls to the message and highlights it for a moment. */
function focusMessage(id: string, behavior: ScrollBehavior = 'smooth') {
  nextTick(() => {
    const el = document.getElementById(`msg-${id}`)
    if (!el) return
    el.scrollIntoView({ block: 'center', behavior })
    focusedId.value = id
    clearTimeout(focusTimer)
    focusTimer = setTimeout(() => (focusedId.value = null), 2500)
  })
}

/** Goes to a message, loading older messages from the server when needed. */
function goToMessage(id: string) {
  if (document.getElementById(`msg-${id}`)) return focusMessage(id)
  router.get(
    urlFor('whatsapp.chats.show', { key, jid: chatJid.value }),
    { limit: props.limit, message: id },
    {
      only: ['messages', 'hasMore', 'limit', 'focusId'],
      preserveState: true,
      preserveScroll: true,
      replace: true,
      onSuccess: () => {
        if (props.focusId === id) focusMessage(id)
        else toast.add({ title: t('chat.search.tooOld'), color: 'warning' })
      },
    }
  )
}

function fetchFromPhone() {
  router.post(
    chatRoute('whatsapp.chats.history'),
    {},
    { preserveScroll: true, preserveState: true }
  )
}

/* ------------------------------- Mensagens -------------------------------- */

const grouped = computed(() => {
  const days: { day: string; items: Message[] }[] = []
  for (const message of props.messages) {
    const day = formatDay(message.sentAt)
    const last = days.at(-1)
    if (last?.day === day) last.items.push(message)
    else days.push({ day, items: [message] })
  }
  return days
})

function fallbackText(m: Message) {
  if (m.media) return mediaLabel(m.media.type) ?? m.media.type
  return messageTypeLabel(m.type) ?? `[${m.type}]`
}

const showText = (m: Message) => Boolean(m.text) && !(m.media && m.text === m.media.fileName)

function receiptSummary(m: Message) {
  const read = m.receipts.filter((r) => r.readAt || r.playedAt).length
  const delivered = m.receipts.filter((r) => r.deliveredAt).length
  return { read, delivered }
}

function receiptLabel(r: Message['receipts'][number]) {
  if (r.playedAt) return t('chat.receipts.played', { date: formatDateTime(r.playedAt) })
  if (r.readAt) return t('chat.receipts.read', { date: formatDateTime(r.readAt) })
  if (r.deliveredAt) return t('chat.receipts.delivered', { date: formatDateTime(r.deliveredAt) })
  return ''
}

const openReceipts = ref<string | null>(null)

const pollPercent = (votes: number, total: number) => (total ? (votes / total) * 100 : 0)

/* ------------------------------ Reações ----------------------------------- */

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏']
const reactingTo = ref<string | null>(null)

function react(m: Message, emoji: string) {
  reactingTo.value = null
  router.post(
    urlFor('whatsapp.chats.react', { key, jid: chatJid.value, messageId: m.messageId }),
    { emoji },
    { preserveScroll: true, preserveState: true }
  )
}

/* ------------------------- Transcrição e tradução ------------------------- */

const aiConfigured = computed(() => props.connection.aiConfigured)

/** Transcrições feitas nesta tela (antes de a lista recarregar). */
const transcripts = reactive<Record<string, string>>({})
const transcribing = reactive<Record<string, boolean>>({})
const transcriptOf = (m: Message) => transcripts[m.id] ?? m.transcript

async function transcribe(m: Message) {
  transcribing[m.id] = true
  try {
    transcripts[m.id] = await transcribeMessage(key, chatJid.value, m.messageId)
  } catch (error) {
    toast.add({
      title: t('chat.transcript.failed'),
      description: (error as Error).message,
      color: 'error',
    })
  } finally {
    delete transcribing[m.id]
  }
}

type Translation = { language: string; text: string | null }
const translations = reactive<Record<string, Translation>>({})
/** Mensagem com o menu de idiomas aberto (mantém as ações visíveis). */
const languageMenu = ref<string | null>(null)

const canTranslate = (m: Message) =>
  aiConfigured.value && !m.deletedAt && !m.poll && (showText(m) || Boolean(transcriptOf(m)))

async function translate(m: Message, code: string) {
  const language = languageLabel(code)
  translations[m.id] = { language, text: null }
  try {
    const { text } = await translateMessage(key, chatJid.value, m.messageId, code)
    // Só aplica se o pedido ainda é o atual (o usuário pode ter trocado de idioma).
    if (translations[m.id]?.language === language) translations[m.id] = { language, text }
  } catch (error) {
    delete translations[m.id]
    toast.add({
      title: t('chat.translation.failed'),
      description: (error as Error).message,
      color: 'error',
    })
  }
}

const translateItems = (m: Message) =>
  translationLanguages().map((l) => ({ label: l.label, onSelect: () => translate(m, l.code) }))

function groupedReactions(m: Message) {
  const map = new Map<string, string[]>()
  for (const r of m.reactions) map.set(r.emoji, [...(map.get(r.emoji) ?? []), r.sender])
  for (const [emoji, count] of Object.entries(m.reactionCounts ?? {})) {
    if (!map.has(emoji))
      map.set(
        emoji,
        Array.from({ length: count }, () => '')
      )
  }
  return [...map].map(([emoji, senders]) => ({
    emoji,
    count: senders.length,
    title: senders.filter(Boolean).join(', '),
  }))
}

/* ------------------------------- Envio ------------------------------------ */

const replyTo = ref<Message | null>(null)
const fileInput = ref<HTMLInputElement>()
const form = useForm<{
  text: string
  quotedId: string | undefined
  file: File | null
  asDocument: boolean
}>({
  text: '',
  quotedId: undefined,
  file: null,
  asDocument: false,
})

function pickFile(event: Event) {
  form.file = (event.target as HTMLInputElement).files?.[0] ?? null
}
function clearFile() {
  form.file = null
  if (fileInput.value) fileInput.value.value = ''
}

function send() {
  if (!form.text.trim() && !form.file) return
  form.quotedId = replyTo.value?.messageId
  form.post(chatRoute('whatsapp.chats.send'), {
    forceFormData: true,
    preserveScroll: true,
    preserveState: true,
    onSuccess: () => {
      form.reset()
      clearFile()
      replyTo.value = null
      scrollToBottom()
    },
  })
}

/* ------------------------------- Enquete ---------------------------------- */

const showPoll = ref(false)
const poll = useForm({ name: '', options: ['', ''], multiple: false })

function sendPoll() {
  poll
    .transform((data) => ({ ...data, options: data.options.filter((o) => o.trim()) }))
    .post(chatRoute('whatsapp.chats.poll'), {
      preserveScroll: true,
      preserveState: true,
      onSuccess: () => {
        poll.reset()
        showPoll.value = false
        scrollToBottom()
      },
    })
}

watch(
  () => props.chat.jid,
  () => {
    replyTo.value = null
    scrollToBottom()
  }
)

const roleLabel = (role: string) =>
  role === 'superadmin' ? t('chat.roles.superadmin') : role === 'admin' ? t('chat.roles.admin') : ''
</script>

<template>
  <Head :title="chat.name" />

  <UDashboardPanel :ui="{ body: 'p-0 sm:p-0 gap-0 sm:gap-0 overflow-hidden' }">
    <template #header>
      <UDashboardNavbar>
        <template #leading>
          <UDashboardSidebarCollapse />
          <UButton
            :to="urlFor('whatsapp.show', { key })"
            icon="i-lucide-arrow-left"
            color="neutral"
            variant="ghost"
            size="sm"
            :aria-label="t('common.back')"
          />
          <UAvatar
            :alt="chat.name"
            :icon="chat.type === 'individual' ? undefined : CHAT_TYPE_ICONS[chat.type]"
          />
          <div class="ms-1 min-w-0">
            <p class="truncate font-semibold text-highlighted">{{ chat.name }}</p>
            <p class="truncate text-xs text-muted">{{ subtitle }}</p>
          </div>
        </template>
        <template #right>
          <UTooltip
            v-if="aiAvailable"
            :text="
              connection.aiConfigured || chat.aiEnabled
                ? t('chat.aiHint')
                : t('chat.aiNotConfigured')
            "
          >
            <label class="me-2 flex cursor-pointer items-center gap-2 text-sm text-muted">
              <UIcon name="i-lucide-bot" class="size-4" :class="chat.aiEnabled && 'text-primary'" />
              <span class="hidden sm:inline">{{ t('chat.aiUsage') }}</span>
              <USwitch
                :model-value="chat.aiEnabled"
                :loading="savingAi"
                :disabled="savingAi || (!connection.aiConfigured && !chat.aiEnabled)"
                :aria-label="t('chat.aiUsage')"
                @update:model-value="toggleAi"
              />
            </label>
          </UTooltip>
          <template v-if="canCall">
            <UTooltip :text="t('chat.voiceCall')">
              <UButton
                icon="i-lucide-phone"
                color="neutral"
                variant="ghost"
                :aria-label="t('chat.voiceCall')"
                :disabled="inCall"
                @click="call(false)"
              />
            </UTooltip>
            <UTooltip v-if="canVideoCall" :text="t('chat.videoCall')">
              <UButton
                icon="i-lucide-video"
                color="neutral"
                variant="ghost"
                :aria-label="t('chat.videoCall')"
                :disabled="inCall"
                @click="call(true)"
              />
            </UTooltip>
          </template>
          <UTooltip :text="t('chat.search.open')">
            <UButton
              icon="i-lucide-search"
              color="neutral"
              :variant="searchOpen ? 'soft' : 'ghost'"
              :aria-label="t('chat.search.open')"
              @click="searchOpen ? closeSearch() : openSearch()"
            />
          </UTooltip>
          <UTooltip v-if="canSend" :text="t('chat.fetchOlderHint')">
            <UButton
              icon="i-lucide-history"
              color="neutral"
              variant="ghost"
              :aria-label="t('chat.fetchOlderHint')"
              @click="fetchFromPhone"
            />
          </UTooltip>
          <UTooltip :text="t('chat.info')">
            <UButton
              icon="i-lucide-info"
              color="neutral"
              variant="ghost"
              :aria-label="t('chat.info')"
              @click="showInfo = true"
            />
          </UTooltip>
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div class="flex h-full min-h-0 flex-col">
        <!-- Pesquisa na conversa -->
        <div v-if="searchOpen" class="border-b border-default bg-default px-3 py-2 sm:px-6">
          <div class="flex items-center gap-1">
            <UInput
              ref="searchInput"
              v-model="searchQuery"
              icon="i-lucide-search"
              :loading="searching"
              :placeholder="t('chat.search.placeholder')"
              :aria-label="t('chat.search.open')"
              class="min-w-0 flex-1"
              @keydown.enter.prevent="stepResult($event.shiftKey ? -1 : 1)"
              @keydown.esc.prevent="closeSearch"
            />
            <span
              v-if="searchResults.length"
              class="px-1 text-xs whitespace-nowrap text-muted tabular-nums"
            >
              <template v-if="activeResult >= 0">
                {{ activeResult + 1 }}/{{ searchResults.length }}
              </template>
              <template v-else>{{ t('chat.search.count', { n: searchResults.length }) }}</template>
            </span>
            <UTooltip :text="t('chat.search.older')">
              <UButton
                icon="i-lucide-chevron-up"
                color="neutral"
                variant="ghost"
                size="sm"
                :aria-label="t('chat.search.older')"
                :disabled="!searchResults.length"
                @click="stepResult(1)"
              />
            </UTooltip>
            <UTooltip :text="t('chat.search.newer')">
              <UButton
                icon="i-lucide-chevron-down"
                color="neutral"
                variant="ghost"
                size="sm"
                :aria-label="t('chat.search.newer')"
                :disabled="!searchResults.length"
                @click="stepResult(-1)"
              />
            </UTooltip>
            <UTooltip v-if="searchResults.length && !showResultList" :text="t('chat.search.list')">
              <UButton
                icon="i-lucide-list"
                color="neutral"
                variant="ghost"
                size="sm"
                :aria-label="t('chat.search.list')"
                @click="showResultList = true"
              />
            </UTooltip>
            <UTooltip :text="t('chat.search.close')">
              <UButton
                icon="i-lucide-x"
                color="neutral"
                variant="ghost"
                size="sm"
                :aria-label="t('chat.search.close')"
                @click="closeSearch"
              />
            </UTooltip>
          </div>

          <p v-if="searchError" class="mt-2 text-xs text-error">{{ searchError }}</p>
          <p v-else-if="searchTerm.length < 2" class="mt-2 text-xs text-dimmed">
            {{ t('chat.search.hint') }}
          </p>
          <p v-else-if="!searching && !searchResults.length" class="mt-2 text-xs text-muted">
            {{ t('chat.search.none') }}
          </p>
          <ul
            v-else-if="showResultList && searchResults.length"
            class="mt-2 max-h-64 divide-y divide-default overflow-y-auto rounded-md ring-1 ring-default"
          >
            <li v-for="(r, i) in searchResults" :key="r.id">
              <button
                type="button"
                class="block w-full px-3 py-2 text-start transition-colors hover:bg-elevated/60"
                :class="i === activeResult && 'bg-elevated'"
                @click="selectResult(i)"
              >
                <div class="flex items-center justify-between gap-3 text-xs">
                  <span class="truncate font-medium text-highlighted">{{ r.sender }}</span>
                  <span class="shrink-0 text-dimmed">{{ formatDateTime(r.sentAt) }}</span>
                </div>
                <p class="mt-0.5 line-clamp-2 text-sm text-muted">
                  <template v-for="(part, j) in highlightSnippet(r.snippet)" :key="j">
                    <mark
                      v-if="part.mark"
                      class="rounded-sm bg-primary/20 px-0.5 text-highlighted"
                      >{{ part.text }}</mark
                    >
                    <template v-else>{{ part.text }}</template>
                  </template>
                </p>
              </button>
            </li>
          </ul>
        </div>

        <!-- Mensagens -->
        <div
          ref="scroller"
          class="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto bg-elevated/40 px-3 py-4 sm:px-6"
        >
          <div v-if="hasMore" class="flex justify-center pb-2">
            <UButton
              :label="t('chat.loadOlder')"
              icon="i-lucide-chevrons-up"
              color="neutral"
              variant="outline"
              size="sm"
              @click="loadMore"
            />
          </div>
          <div v-else-if="messages.length && canSend" class="flex justify-center pb-2">
            <UButton
              :label="t('chat.fetchOlder')"
              icon="i-lucide-history"
              color="neutral"
              variant="ghost"
              size="sm"
              @click="fetchFromPhone"
            />
          </div>

          <UEmpty
            v-if="!messages.length"
            icon="i-lucide-message-square-dashed"
            :title="t('chat.empty')"
            variant="naked"
            class="m-auto"
          />

          <template v-for="group in grouped" :key="group.day">
            <div class="sticky top-0 z-10 my-2 flex justify-center">
              <span
                class="rounded-full bg-default px-3 py-0.5 text-xs text-muted shadow-xs ring-1 ring-default"
              >
                {{ group.day }}
              </span>
            </div>

            <template v-for="m in group.items" :key="m.id">
              <div
                v-if="m.type === 'system'"
                :id="`msg-${m.id}`"
                class="mx-auto max-w-[80%] rounded-full bg-default px-3 py-1 text-center text-xs text-muted ring-1 ring-default"
              >
                {{ m.text ?? t('chat.groupNotice') }}
              </div>

              <div
                v-else
                :id="`msg-${m.id}`"
                class="group/msg flex max-w-[85%] items-start gap-1 sm:max-w-[75%]"
                :class="m.fromMe ? 'flex-row-reverse self-end' : 'self-start'"
              >
                <div
                  class="flex min-w-24 flex-col gap-1 rounded-xl px-3 pt-2 pb-1.5 shadow-xs ring-1"
                  :class="[
                    m.fromMe
                      ? 'rounded-tr-sm bg-primary-50 ring-primary-200 dark:bg-primary-950 dark:ring-primary-900'
                      : 'rounded-tl-sm bg-default ring-default',
                    focusedId === m.id && 'ring-2 ring-primary transition-shadow',
                  ]"
                >
                  <p v-if="isGroup && !m.fromMe" class="text-xs font-semibold text-primary">
                    {{ m.sender }}
                  </p>

                  <!-- Citação -->
                  <div
                    v-if="m.quoted"
                    class="flex flex-col rounded-md border-s-3 border-primary bg-elevated/70 px-2 py-1 text-xs"
                  >
                    <strong class="text-highlighted">{{ m.quoted.sender }}</strong>
                    <span class="line-clamp-2 text-muted">{{ m.quoted.text }}</span>
                  </div>

                  <!-- Mídia -->
                  <div v-if="m.media">
                    <template v-if="m.media.url">
                      <a
                        v-if="m.media.type === 'image'"
                        :href="m.media.url"
                        target="_blank"
                        rel="noopener"
                      >
                        <img
                          :src="m.media.url"
                          :alt="m.media.fileName ?? t('chat.image')"
                          loading="lazy"
                          class="max-h-80 max-w-full rounded-lg sm:max-w-80"
                        />
                      </a>
                      <img
                        v-else-if="m.media.type === 'sticker'"
                        :src="m.media.url"
                        :alt="t('chat.sticker')"
                        loading="lazy"
                        class="max-w-36"
                      />
                      <video
                        v-else-if="m.media.type === 'video'"
                        :src="m.media.url"
                        controls
                        preload="metadata"
                        class="max-h-80 max-w-full rounded-lg sm:max-w-80"
                      />
                      <audio
                        v-else-if="m.media.type === 'audio'"
                        :src="m.media.url"
                        controls
                        preload="none"
                        class="w-64 max-w-full sm:w-72"
                      />
                      <a
                        v-else
                        :href="m.media.url + '?download=1'"
                        class="flex items-center gap-3 rounded-lg bg-elevated/70 px-3 py-2 text-sm hover:bg-elevated"
                      >
                        <UIcon name="i-lucide-file-down" class="size-5 shrink-0 text-primary" />
                        <span class="min-w-0">
                          <span class="block truncate">{{
                            m.media.fileName ?? t('chat.document')
                          }}</span>
                          <span class="block text-xs text-muted">
                            {{ formatBytes(m.media.size) }}
                          </span>
                        </span>
                      </a>
                    </template>
                    <div v-else class="flex items-center gap-1.5 py-1 text-xs text-muted">
                      <UIcon
                        :name="
                          m.media.status === 'pending'
                            ? 'i-lucide-loader'
                            : m.media.status === 'failed'
                              ? 'i-lucide-triangle-alert'
                              : 'i-lucide-cloud-off'
                        "
                        class="size-3.5"
                        :class="{
                          'animate-spin': m.media.status === 'pending',
                          'text-error': m.media.status === 'failed',
                        }"
                      />
                      {{ mediaLabel(m.media.type) }} ·
                      <template v-if="m.media.status === 'pending'">{{
                        t('chat.media.downloading')
                      }}</template>
                      <template v-else-if="m.media.status === 'skipped'">{{
                        t('chat.media.skipped')
                      }}</template>
                      <UTooltip
                        v-else-if="m.media.status === 'failed'"
                        :text="m.media.error ?? t('chat.media.unknownError')"
                      >
                        <span class="underline decoration-dotted">{{
                          t('chat.media.failed')
                        }}</span>
                      </UTooltip>
                      <template v-if="m.media.size"> · {{ formatBytes(m.media.size) }}</template>
                    </div>
                  </div>

                  <!-- Transcrição do áudio -->
                  <template v-if="m.media?.type === 'audio' && !m.deletedAt">
                    <div
                      v-if="transcriptOf(m) !== null"
                      class="max-w-72 rounded-md bg-elevated/70 px-2 py-1.5 text-sm"
                    >
                      <p class="mb-0.5 flex items-center gap-1 text-xs text-muted">
                        <UIcon name="i-lucide-captions" class="size-3.5" />
                        {{ t('chat.transcript.title') }}
                      </p>
                      <p v-if="transcriptOf(m)" class="break-words whitespace-pre-wrap">
                        {{ transcriptOf(m) }}
                      </p>
                      <p v-else class="text-muted italic">{{ t('chat.transcript.empty') }}</p>
                    </div>
                    <UTooltip
                      v-else-if="m.media.url"
                      :text="t('chat.transcript.notConfigured')"
                      :disabled="aiConfigured"
                    >
                      <UButton
                        icon="i-lucide-captions"
                        :label="
                          transcribing[m.id]
                            ? t('chat.transcript.loading')
                            : t('chat.transcript.action')
                        "
                        :loading="transcribing[m.id]"
                        :disabled="!aiConfigured"
                        color="neutral"
                        variant="soft"
                        size="xs"
                        class="self-start"
                        @click="transcribe(m)"
                      />
                    </UTooltip>
                  </template>

                  <!-- Enquete -->
                  <div v-if="m.poll" class="flex min-w-60 flex-col gap-2.5">
                    <p class="flex items-center gap-1.5 font-semibold text-highlighted">
                      <UIcon name="i-lucide-chart-bar" class="size-4 text-primary" />
                      {{ m.text }}
                    </p>
                    <div v-for="o in m.poll.options" :key="o.name" class="space-y-1">
                      <div class="flex justify-between gap-3 text-sm">
                        <span>{{ o.name }}</span>
                        <span class="tabular-nums text-muted">{{ o.votes }}</span>
                      </div>
                      <UProgress
                        :model-value="pollPercent(o.votes, m.poll.totalVoters)"
                        size="sm"
                      />
                      <p v-if="o.voters.length" class="text-xs text-muted">
                        {{ o.voters.join(', ') }}
                      </p>
                    </div>
                    <p class="text-xs text-muted">
                      {{ t('chat.poll.voters', { n: m.poll.totalVoters }) }}
                    </p>
                  </div>

                  <!-- Texto -->
                  <p
                    v-else-if="showText(m)"
                    class="text-sm break-words whitespace-pre-wrap"
                    :class="{ 'line-through opacity-60': m.deletedAt }"
                  >
                    {{ m.text }}
                  </p>
                  <p v-else-if="!m.media" class="text-sm text-muted italic">
                    {{ fallbackText(m) }}
                  </p>

                  <!-- Tradução -->
                  <div
                    v-if="translations[m.id]"
                    class="rounded-md border-s-3 border-info bg-elevated/70 px-2 py-1.5 text-sm"
                  >
                    <div class="flex items-center justify-between gap-2 text-xs text-muted">
                      <span class="flex items-center gap-1">
                        <UIcon
                          :name="
                            translations[m.id].text === null
                              ? 'i-lucide-loader'
                              : 'i-lucide-languages'
                          "
                          class="size-3.5"
                          :class="{ 'animate-spin': translations[m.id].text === null }"
                        />
                        {{
                          translations[m.id].text === null
                            ? t('chat.translation.loading', {
                                language: translations[m.id].language,
                              })
                            : t('chat.translation.title', { language: translations[m.id].language })
                        }}
                      </span>
                      <UButton
                        icon="i-lucide-x"
                        color="neutral"
                        variant="link"
                        size="xs"
                        class="-me-1 p-0"
                        :aria-label="t('chat.translation.hide')"
                        @click="delete translations[m.id]"
                      />
                    </div>
                    <p
                      v-if="translations[m.id].text"
                      class="mt-0.5 break-words whitespace-pre-wrap"
                    >
                      {{ translations[m.id].text }}
                    </p>
                  </div>

                  <!-- Rodapé da bolha -->
                  <div class="flex items-center justify-end gap-1.5 text-[11px] text-muted">
                    <span v-if="m.deletedAt" class="italic">{{ t('chat.deleted') }}</span>
                    <UTooltip v-if="m.editedAt" :text="formatDateTime(m.editedAt)">
                      <span class="italic">{{ t('chat.edited') }}</span>
                    </UTooltip>
                    <span v-if="m.views" class="inline-flex items-center gap-0.5">
                      <UIcon name="i-lucide-eye" class="size-3" /> {{ m.views }}
                    </span>
                    <span>{{ formatTime(m.sentAt) }}</span>
                    <template v-if="m.fromMe">
                      <UIcon
                        v-if="!m.status || m.status <= 1"
                        name="i-lucide-clock"
                        class="size-3"
                      />
                      <UIcon v-else-if="m.status === 2" name="i-lucide-check" class="size-3.5" />
                      <UIcon
                        v-else
                        name="i-lucide-check-check"
                        class="size-3.5"
                        :class="{ 'text-sky-500': m.status >= 4 }"
                      />
                    </template>
                  </div>

                  <!-- Reações -->
                  <div
                    v-if="m.reactions.length || m.reactionCounts"
                    class="-mb-0.5 flex flex-wrap gap-1"
                  >
                    <UTooltip
                      v-for="r in groupedReactions(m)"
                      :key="r.emoji"
                      :text="r.title"
                      :disabled="!r.title"
                    >
                      <span class="rounded-full bg-elevated px-1.5 text-sm ring-1 ring-default">
                        {{ r.emoji }}
                        <small v-if="r.count > 1" class="text-xs text-muted">{{ r.count }}</small>
                      </span>
                    </UTooltip>
                  </div>

                  <!-- Quem leu (grupos) -->
                  <div v-if="m.receipts.length" class="text-xs">
                    <button
                      type="button"
                      class="inline-flex items-center gap-1 text-muted hover:text-default"
                      @click="openReceipts = openReceipts === m.id ? null : m.id"
                    >
                      <UIcon name="i-lucide-check-check" class="size-3.5 text-sky-500" />
                      {{
                        t('chat.receipts.summary', {
                          read: receiptSummary(m).read,
                          delivered: receiptSummary(m).delivered,
                        })
                      }}
                      <UIcon
                        name="i-lucide-chevron-down"
                        class="size-3 transition-transform"
                        :class="{ 'rotate-180': openReceipts === m.id }"
                      />
                    </button>
                    <ul
                      v-if="openReceipts === m.id"
                      class="mt-1.5 space-y-1 border-t border-default pt-1.5"
                    >
                      <li v-for="r in m.receipts" :key="r.name" class="flex justify-between gap-4">
                        <span class="truncate">{{ r.name }}</span>
                        <span class="shrink-0 text-muted">{{ receiptLabel(r) }}</span>
                      </li>
                    </ul>
                  </div>
                </div>

                <!-- Ações da mensagem -->
                <div
                  v-if="!m.deletedAt && (canSend || canTranslate(m))"
                  class="flex flex-col opacity-0 transition-opacity group-hover/msg:opacity-100 focus-within:opacity-100"
                  :class="{ 'opacity-100': reactingTo === m.id || languageMenu === m.id }"
                >
                  <UButton
                    v-if="canSend"
                    icon="i-lucide-reply"
                    color="neutral"
                    variant="ghost"
                    size="xs"
                    :aria-label="t('chat.reply')"
                    @click="replyTo = m"
                  />
                  <UPopover
                    v-if="canSend"
                    :open="reactingTo === m.id"
                    :content="{ side: 'top' }"
                    @update:open="(open: boolean) => (reactingTo = open ? m.id : null)"
                  >
                    <UButton
                      icon="i-lucide-smile-plus"
                      color="neutral"
                      variant="ghost"
                      size="xs"
                      :aria-label="t('chat.react')"
                    />
                    <template #content>
                      <div class="flex items-center gap-0.5 p-1">
                        <button
                          v-for="e in QUICK_REACTIONS"
                          :key="e"
                          type="button"
                          class="grid size-8 place-items-center rounded-full text-lg transition hover:scale-110 hover:bg-elevated"
                          @click="react(m, e)"
                        >
                          {{ e }}
                        </button>
                        <UButton
                          icon="i-lucide-x"
                          color="neutral"
                          variant="ghost"
                          size="xs"
                          :aria-label="t('chat.removeReaction')"
                          @click="react(m, '')"
                        />
                      </div>
                    </template>
                  </UPopover>
                  <UDropdownMenu
                    v-if="canTranslate(m)"
                    :items="translateItems(m)"
                    :content="{ side: 'top' }"
                    @update:open="(open: boolean) => (languageMenu = open ? m.id : null)"
                  >
                    <UButton
                      icon="i-lucide-languages"
                      color="neutral"
                      variant="ghost"
                      size="xs"
                      :aria-label="t('chat.translation.action')"
                    />
                  </UDropdownMenu>
                </div>
              </div>
            </template>
          </template>
        </div>

        <!-- Composer -->
        <div
          v-if="canCompose"
          class="space-y-2 border-t border-default bg-default px-3 py-3 sm:px-4"
        >
          <div
            v-if="replyTo"
            class="flex items-center gap-3 rounded-md border-s-3 border-primary bg-elevated/60 px-3 py-1.5 text-sm"
          >
            <div class="min-w-0 flex-1">
              <p class="font-medium text-highlighted">
                {{ t('chat.replyingTo', { name: replyTo.sender }) }}
              </p>
              <p class="truncate text-muted">{{ replyTo.text ?? fallbackText(replyTo) }}</p>
            </div>
            <UButton
              icon="i-lucide-x"
              color="neutral"
              variant="ghost"
              size="xs"
              :aria-label="t('chat.cancelReply')"
              @click="replyTo = null"
            />
          </div>

          <div
            v-if="form.file"
            class="flex flex-wrap items-center gap-3 rounded-md bg-elevated/60 px-3 py-1.5 text-sm"
          >
            <UIcon name="i-lucide-paperclip" class="size-4 text-muted" />
            <span class="min-w-0 truncate">{{ form.file.name }}</span>
            <span class="text-muted">{{ formatBytes(form.file.size) }}</span>
            <UCheckbox v-model="form.asDocument" :label="t('chat.asDocument')" size="sm" />
            <UButton
              icon="i-lucide-x"
              color="neutral"
              variant="ghost"
              size="xs"
              class="ms-auto"
              :aria-label="t('chat.removeAttachment')"
              @click="clearFile"
            />
          </div>

          <!-- Enquete -->
          <form
            v-if="showPoll"
            class="space-y-2 rounded-lg p-3 ring-1 ring-default"
            @submit.prevent="sendPoll"
          >
            <UInput
              v-model="poll.name"
              :placeholder="t('chat.poll.question')"
              required
              class="w-full"
            />
            <div v-for="(_, i) in poll.options" :key="i" class="flex items-center gap-2">
              <UInput
                v-model="poll.options[i]"
                :placeholder="t('chat.poll.optionN', { n: i + 1 })"
                class="flex-1"
              />
              <UButton
                v-if="poll.options.length > 2"
                icon="i-lucide-x"
                color="neutral"
                variant="ghost"
                size="sm"
                :aria-label="t('chat.poll.removeOption')"
                @click="poll.options.splice(i, 1)"
              />
            </div>
            <div class="flex flex-wrap items-center gap-3">
              <UButton
                v-if="poll.options.length < 12"
                :label="t('chat.poll.option')"
                icon="i-lucide-plus"
                color="neutral"
                variant="ghost"
                size="sm"
                @click="poll.options.push('')"
              />
              <UCheckbox v-model="poll.multiple" :label="t('chat.poll.multiple')" size="sm" />
              <div class="ms-auto flex gap-2">
                <UButton
                  :label="t('common.cancel')"
                  color="neutral"
                  variant="ghost"
                  size="sm"
                  @click="showPoll = false"
                />
                <UButton
                  type="submit"
                  :label="t('chat.poll.send')"
                  size="sm"
                  :loading="poll.processing"
                />
              </div>
            </div>
            <p v-if="poll.errors.options" class="text-sm text-error">{{ poll.errors.options }}</p>
          </form>

          <div class="flex items-end gap-1.5">
            <input ref="fileInput" type="file" hidden @change="pickFile" />
            <UTooltip :text="t('chat.attach')">
              <UButton
                icon="i-lucide-paperclip"
                color="neutral"
                variant="ghost"
                :aria-label="t('chat.attach')"
                @click="fileInput?.click()"
              />
            </UTooltip>
            <UTooltip :text="t('chat.poll.create')">
              <UButton
                icon="i-lucide-chart-bar"
                color="neutral"
                :variant="showPoll ? 'soft' : 'ghost'"
                :aria-label="t('chat.poll.create')"
                @click="showPoll = !showPoll"
              />
            </UTooltip>
            <UTextarea
              v-model="form.text"
              :rows="1"
              :maxrows="6"
              autoresize
              :placeholder="t('chat.composerPlaceholder')"
              class="flex-1"
              @keydown.enter.exact.prevent="send"
            />
            <UButton
              icon="i-lucide-send-horizontal"
              :aria-label="t('chat.send')"
              :loading="form.processing"
              :disabled="!form.text.trim() && !form.file"
              @click="send"
            />
          </div>
          <p v-if="form.errors.file" class="text-sm text-error">{{ form.errors.file }}</p>
          <p v-if="form.errors.text" class="text-sm text-error">{{ form.errors.text }}</p>
        </div>
        <div
          v-else-if="!canSend"
          class="flex items-center gap-2 border-t border-default bg-default px-4 py-3 text-sm text-muted"
        >
          <UIcon name="i-lucide-wifi-off" class="size-4" />
          {{ t('chat.offline') }}
        </div>
      </div>
    </template>
  </UDashboardPanel>

  <!-- Painel de informações -->
  <USlideover v-model:open="showInfo" :title="t('chat.info')" :description="subtitle">
    <template #body>
      <div class="space-y-6 text-sm">
        <div class="flex flex-col items-center gap-2 text-center">
          <UAvatar
            :alt="chat.name"
            :icon="chat.type === 'individual' ? undefined : CHAT_TYPE_ICONS[chat.type]"
            size="3xl"
          />
          <p class="text-base font-semibold text-highlighted">{{ chat.name }}</p>
          <p class="font-mono text-xs break-all text-muted">{{ chat.jid }}</p>
        </div>

        <p v-if="chat.description" class="whitespace-pre-wrap">{{ chat.description }}</p>

        <section v-if="chat.labels.length" class="space-y-2">
          <h3 class="text-xs font-medium tracking-wide text-muted uppercase">
            {{ t('connection.tabs.labels') }}
          </h3>
          <div class="flex flex-wrap gap-1.5">
            <UBadge
              v-for="l in chat.labels"
              :key="l.id"
              :label="l.name ?? t('connection.labels.fallback', { id: l.id })"
              color="neutral"
              variant="subtle"
            />
          </div>
        </section>

        <section v-if="chat.group" class="space-y-2">
          <h3 class="text-xs font-medium tracking-wide text-muted uppercase">
            {{ t('chat.group.settings') }}
          </h3>
          <p class="flex items-center gap-2">
            <UIcon name="i-lucide-message-square" class="size-4 text-muted" />
            {{ chat.group.adminsOnlySend ? t('chat.group.adminsSend') : t('chat.group.allSend') }}
          </p>
          <p class="flex items-center gap-2">
            <UIcon name="i-lucide-pencil" class="size-4 text-muted" />
            {{ chat.group.adminsOnlyEdit ? t('chat.group.adminsEdit') : t('chat.group.allEdit') }}
          </p>
          <p v-if="chat.group.createdAt" class="flex items-center gap-2 text-muted">
            <UIcon name="i-lucide-calendar" class="size-4" />
            {{ t('chat.group.createdOn', { date: formatDateTime(chat.group.createdAt) }) }}
          </p>
        </section>

        <section v-if="chat.community" class="space-y-2">
          <h3 class="text-xs font-medium tracking-wide text-muted uppercase">
            {{ t('whatsapp.chatTypes.community') }}
          </h3>
          <ULink
            :to="urlFor('whatsapp.chats.show', { key, jid: chat.community.jid })"
            class="flex items-center gap-2 font-medium text-primary"
          >
            <UIcon name="i-lucide-network" class="size-4" />
            {{ chat.community.name }}
          </ULink>
        </section>

        <section v-if="chat.communityGroups.length" class="space-y-2">
          <h3 class="text-xs font-medium tracking-wide text-muted uppercase">
            {{ t('chat.communityGroups', { n: chat.communityGroups.length }) }}
          </h3>
          <ULink
            v-for="g in chat.communityGroups"
            :key="g.jid"
            :to="urlFor('whatsapp.chats.show', { key, jid: g.jid })"
            class="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-elevated"
          >
            <UIcon
              :name="g.isAnnounce ? 'i-lucide-megaphone' : 'i-lucide-users'"
              class="size-4 text-muted"
            />
            {{ g.name }}
          </ULink>
        </section>

        <section v-if="chat.newsletter" class="space-y-2">
          <h3 class="text-xs font-medium tracking-wide text-muted uppercase">
            {{ t('whatsapp.chatTypes.newsletter') }}
          </h3>
          <p>{{ t('chat.subscribers', { n: chat.newsletter.subscribers ?? '—' }) }}</p>
          <p
            v-if="chat.newsletter.verification === 'VERIFIED'"
            class="flex items-center gap-1.5 text-primary"
          >
            <UIcon name="i-lucide-badge-check" class="size-4" /> {{ t('chat.verified') }}
          </p>
          <p v-if="chat.newsletter.role" class="text-muted">
            {{ t('chat.yourRole', { role: chat.newsletter.role }) }}
          </p>
        </section>

        <section v-if="chat.participants.length" class="space-y-2">
          <h3 class="text-xs font-medium tracking-wide text-muted uppercase">
            {{ t('chat.participants', { n: chat.participants.length }) }}
          </h3>
          <ul class="space-y-1">
            <li
              v-for="p in chat.participants"
              :key="p.jid"
              class="flex items-center gap-2.5 rounded-md px-1 py-1"
            >
              <UAvatar :alt="p.name" size="sm" />
              <span class="min-w-0 flex-1 truncate">{{ p.name }}</span>
              <UBadge
                v-if="roleLabel(p.role)"
                :label="roleLabel(p.role)"
                size="sm"
                variant="subtle"
              />
            </li>
          </ul>
        </section>
      </div>
    </template>
  </USlideover>
</template>
