<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { router } from '@inertiajs/vue3'
import { urlFor } from '~/client'
import AppPage from '~/components/app_page.vue'
import AppLayout from '~/layouts/app.vue'
import { formatDateTime } from '~/lib/whatsapp'

defineOptions({ layout: AppLayout })

type Level = 'debug' | 'info' | 'warn' | 'error'
type Category =
  | 'connection'
  | 'message'
  | 'chat'
  | 'contact'
  | 'group'
  | 'call'
  | 'ai'
  | 'queue'
  | 'auth'
  | 'api'
  | 'http'
  | 'system'
type Period = '1h' | '24h' | '7d' | '30d' | 'all' | 'custom'

type LogRow = {
  id: string
  at: string
  level: Level
  category: Category
  event: string | null
  message: string
  sessionKey: string | null
  sessionName: string | null
  /** Dados extras do registro, já em JSON formatado. */
  dataJson: string | null
  http: {
    method: string
    path: string
    status: number
    durationMs: number
    ip: string | null
    userAgent: string | null
    route: string | null
  } | null
}

const props = defineProps<{
  enabled: boolean
  retentionDays: number
  error: string | null
  filters: {
    categories: Category[]
    levels: Level[]
    session: string
    q: string
    period: Period
    from: string | null
    to: string | null
  }
  connections: { key: string; name: string }[]
  logs: LogRow[]
  hasMore: boolean
  counts: {
    /** Quantidade por categoria/nível; ausente = zero. */
    categories: Record<string, number>
    levels: Record<string, number>
  }
}>()

/* --------------------------------- Rótulos -------------------------------- */

const CATEGORIES: { value: Category; label: string; icon: string }[] = [
  { value: 'connection', label: 'Conexões', icon: 'i-lucide-plug' },
  { value: 'message', label: 'Mensagens', icon: 'i-lucide-message-square' },
  { value: 'chat', label: 'Chats', icon: 'i-lucide-messages-square' },
  { value: 'contact', label: 'Contatos', icon: 'i-lucide-contact' },
  { value: 'group', label: 'Grupos', icon: 'i-lucide-users' },
  { value: 'call', label: 'Ligações', icon: 'i-lucide-phone' },
  { value: 'ai', label: 'IA', icon: 'i-lucide-bot' },
  { value: 'queue', label: 'Filas', icon: 'i-lucide-list-checks' },
  { value: 'auth', label: 'Acesso', icon: 'i-lucide-key-round' },
  { value: 'api', label: 'API', icon: 'i-lucide-code-xml' },
  { value: 'http', label: 'Painel (HTTP)', icon: 'i-lucide-globe' },
  { value: 'system', label: 'Sistema', icon: 'i-lucide-server' },
]
const categoryOf = (value: Category) => CATEGORIES.find((c) => c.value === value)!

const LEVELS: { value: Level; label: string; color: 'neutral' | 'info' | 'warning' | 'error' }[] = [
  { value: 'debug', label: 'Debug', color: 'neutral' },
  { value: 'info', label: 'Info', color: 'info' },
  { value: 'warn', label: 'Aviso', color: 'warning' },
  { value: 'error', label: 'Erro', color: 'error' },
]
const levelOf = (value: Level) => LEVELS.find((l) => l.value === value)!

const PERIODS: { value: Period; label: string }[] = [
  { value: '1h', label: 'Última hora' },
  { value: '24h', label: 'Últimas 24 horas' },
  { value: '7d', label: 'Últimos 7 dias' },
  { value: '30d', label: 'Últimos 30 dias' },
  { value: 'all', label: 'Tudo' },
  { value: 'custom', label: 'Personalizado' },
]

/* --------------------------------- Filtros -------------------------------- */

const search = ref(props.filters.q)
const customFrom = ref(toLocalInput(props.filters.from))
const customTo = ref(toLocalInput(props.filters.to))
/** Campos De/Até visíveis (período personalizado escolhido ou aplicado). */
const showCustom = ref(props.filters.period === 'custom')

function choosePeriod(value: Period) {
  showCustom.value = value === 'custom'
  if (value !== 'custom') apply({ period: value })
}

function toLocalInput(iso: string | null) {
  if (!iso) return ''
  const date = new Date(iso)
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

type FilterPatch = Partial<{
  categories: Category[]
  levels: Level[]
  session: string
  q: string
  period: Period
  from: string
  to: string
}>

function queryOf(patch: FilterPatch = {}) {
  const f = { ...props.filters, ...patch }
  const query: Record<string, string> = {}
  if (f.categories.length) query.category = f.categories.join(',')
  if (f.levels.length) query.level = f.levels.join(',')
  if (f.session) query.session = f.session
  if (f.q) query.q = f.q
  if (f.period !== '24h') query.period = f.period
  if (f.period === 'custom') {
    if (f.from) query.from = new Date(f.from).toISOString()
    if (f.to) query.to = new Date(f.to).toISOString()
  }
  return query
}

const loading = ref(false)
function apply(patch: FilterPatch) {
  router.get(urlFor('logs.index'), queryOf(patch), {
    preserveState: true,
    preserveScroll: true,
    replace: true,
    onStart: () => (loading.value = true),
    onFinish: () => (loading.value = false),
  })
}

function toggleCategory(value: Category) {
  const current = props.filters.categories
  apply({
    categories: current.includes(value) ? current.filter((c) => c !== value) : [...current, value],
  })
}

let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(search, (value) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    if (value !== props.filters.q) apply({ q: value })
  }, 400)
})

function applyCustomRange() {
  apply({ period: 'custom', from: customFrom.value, to: customTo.value })
}

const hasFilters = computed(
  () =>
    props.filters.categories.length > 0 ||
    props.filters.levels.length > 0 ||
    !!props.filters.session ||
    !!props.filters.q ||
    props.filters.period !== '24h'
)

function clearFilters() {
  search.value = ''
  showCustom.value = false
  router.get(urlFor('logs.index'), {}, { preserveScroll: true, replace: true })
}

const totalInPeriod = computed(() =>
  Object.values(props.counts.categories).reduce((sum, n) => sum + (n ?? 0), 0)
)

const connectionItems = computed(() => [
  { label: 'Todas as conexões', value: '' },
  ...props.connections.map((c) => ({ label: c.name, value: c.key })),
])

/* ------------------------------ Lista e páginas ----------------------------- */

const extra = ref<LogRow[]>([])
const extraHasMore = ref<boolean | null>(null)
const rows = computed(() => [...props.logs, ...extra.value])
const hasMore = computed(() => extraHasMore.value ?? props.hasMore)

// Filtros novos (ou atualização ao vivo) trazem a primeira página de novo.
watch(
  () => props.logs,
  () => {
    extra.value = []
    extraHasMore.value = null
  }
)

const loadingMore = ref(false)
const loadError = ref<string | null>(null)
async function loadMore() {
  const last = rows.value.at(-1)
  if (!last) return
  loadingMore.value = true
  loadError.value = null
  try {
    const params = new URLSearchParams({ ...queryOf(), before: last.id })
    const response = await fetch(`${urlFor('logs.data')}?${params}`, {
      headers: { Accept: 'application/json' },
      credentials: 'same-origin',
    })
    if (!response.ok) throw new Error(`Erro ${response.status}`)
    const data = (await response.json()) as { logs: LogRow[]; hasMore: boolean }
    extra.value.push(...data.logs)
    extraHasMore.value = data.hasMore
  } catch (error) {
    loadError.value = (error as Error).message
  } finally {
    loadingMore.value = false
  }
}

const expanded = ref<Set<string>>(new Set())
function toggle(id: string) {
  const next = new Set(expanded.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  expanded.value = next
}

/* --------------------------------- Ao vivo -------------------------------- */

const live = ref(false)
let liveTimer: ReturnType<typeof setInterval> | undefined
watch(live, (on) => {
  clearInterval(liveTimer)
  if (!on) return
  liveTimer = setInterval(() => {
    // Só atualiza a primeira página (não atrapalha quem está lendo mais abaixo).
    if (extra.value.length || loading.value || document.hidden) return
    router.reload({ only: ['logs', 'counts', 'hasMore'] })
  }, 5_000)
})
onBeforeUnmount(() => {
  clearInterval(liveTimer)
  clearTimeout(searchTimer)
})

function formatTime(iso: string) {
  const date = new Date(iso)
  const today = new Date().toDateString() === date.toDateString()
  return today
    ? date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : formatDateTime(iso)
}
</script>

<template>
  <AppPage title="Logs">
    <template #actions>
      <div class="flex items-center gap-2">
        <USwitch v-model="live" label="Ao vivo" :disabled="!enabled" />
        <UButton
          icon="i-lucide-refresh-cw"
          color="neutral"
          variant="ghost"
          aria-label="Atualizar"
          :loading="loading"
          :disabled="!enabled"
          @click="router.reload({ only: ['logs', 'counts', 'hasMore'] })"
        />
      </div>
    </template>

    <UAlert
      v-if="!enabled"
      icon="i-lucide-database"
      color="warning"
      variant="subtle"
      title="Log geral desligado"
      description="Defina MONGODB_URL (e opcionalmente MONGODB_DATABASE e LOGS_RETENTION_DAYS) no .env e reinicie o servidor para gravar os logs no MongoDB."
    />

    <template v-else>
      <UAlert
        v-if="error"
        icon="i-lucide-triangle-alert"
        color="error"
        variant="subtle"
        :description="error"
      />

      <!-- Categorias -->
      <div class="flex flex-wrap gap-2">
        <UButton
          label="Todas"
          size="sm"
          :color="filters.categories.length ? 'neutral' : 'primary'"
          :variant="filters.categories.length ? 'outline' : 'solid'"
          @click="apply({ categories: [] })"
        >
          <template #trailing>
            <UBadge :label="String(totalInPeriod)" size="sm" variant="subtle" color="neutral" />
          </template>
        </UButton>
        <UButton
          v-for="c in CATEGORIES"
          :key="c.value"
          :label="c.label"
          :icon="c.icon"
          size="sm"
          :color="filters.categories.includes(c.value) ? 'primary' : 'neutral'"
          :variant="filters.categories.includes(c.value) ? 'solid' : 'outline'"
          :class="{ 'opacity-60': !counts.categories[c.value] }"
          @click="toggleCategory(c.value)"
        >
          <template #trailing>
            <UBadge
              :label="String(counts.categories[c.value] ?? 0)"
              size="sm"
              variant="subtle"
              color="neutral"
            />
          </template>
        </UButton>
      </div>

      <!-- Filtros -->
      <div class="flex flex-wrap items-end gap-3">
        <UFormField label="Buscar" class="min-w-64 flex-1">
          <UInput
            v-model="search"
            icon="i-lucide-search"
            placeholder="Mensagem, evento, caminho ou conexão"
            class="w-full"
          />
        </UFormField>
        <UFormField label="Nível">
          <USelectMenu
            :model-value="filters.levels"
            :items="
              LEVELS.map((l) => ({
                label: `${l.label} (${counts.levels[l.value] ?? 0})`,
                value: l.value,
              }))
            "
            value-key="value"
            multiple
            placeholder="Todos"
            class="w-48"
            @update:model-value="(value: Level[]) => apply({ levels: value })"
          />
        </UFormField>
        <UFormField label="Conexão">
          <USelect
            :model-value="filters.session"
            :items="connectionItems"
            class="w-52"
            @update:model-value="(value: string) => apply({ session: value })"
          />
        </UFormField>
        <UFormField label="Período">
          <USelect
            :model-value="filters.period"
            :items="PERIODS"
            class="w-48"
            @update:model-value="choosePeriod"
          />
        </UFormField>
        <UButton
          v-if="hasFilters"
          label="Limpar filtros"
          icon="i-lucide-x"
          color="neutral"
          variant="ghost"
          @click="clearFilters"
        />
      </div>

      <div v-if="showCustom" class="flex flex-wrap items-end gap-3">
        <UFormField label="De">
          <UInput v-model="customFrom" type="datetime-local" class="w-56" />
        </UFormField>
        <UFormField label="Até">
          <UInput v-model="customTo" type="datetime-local" class="w-56" />
        </UFormField>
        <UButton
          label="Aplicar intervalo"
          icon="i-lucide-calendar-range"
          color="neutral"
          variant="outline"
          :disabled="!customFrom && !customTo"
          @click="applyCustomRange"
        />
      </div>
      <p class="-mt-2 text-xs text-muted">Registros guardados por {{ retentionDays }} dias.</p>

      <!-- Registros -->
      <UCard class="min-w-0" :ui="{ body: 'p-0 sm:p-0', root: 'overflow-y-auto' }">
        <ul v-if="rows.length" class="divide-y divide-default">
          <li v-for="log in rows" :key="log.id" class="min-w-0">
            <button
              type="button"
              class="flex w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-elevated/50"
              :aria-expanded="expanded.has(log.id)"
              @click="toggle(log.id)"
            >
              <span class="w-36 shrink-0 font-mono text-xs text-muted tabular-nums">
                {{ formatTime(log.at) }}
              </span>
              <UBadge
                :label="levelOf(log.level).label"
                :color="levelOf(log.level).color"
                variant="subtle"
                size="sm"
                class="w-14 shrink-0 justify-center"
              />
              <span class="flex w-32 shrink-0 items-center gap-1.5 text-xs text-muted">
                <UIcon :name="categoryOf(log.category).icon" class="size-3.5" />
                {{ categoryOf(log.category).label }}
              </span>
              <span class="min-w-0 flex-1">
                <span class="block truncate text-sm text-highlighted">{{ log.message }}</span>
                <span
                  v-if="log.event || log.sessionName"
                  class="block truncate font-mono text-xs text-dimmed"
                >
                  {{ log.event }}{{ log.event && log.sessionName ? ' · ' : ''
                  }}{{ log.sessionName }}
                </span>
              </span>
              <UIcon
                :name="expanded.has(log.id) ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
                class="mt-0.5 size-4 shrink-0 text-dimmed"
              />
            </button>
            <div v-if="expanded.has(log.id)" class="min-w-0 space-y-3 bg-elevated/30 px-4 py-3">
              <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-xs">
                <dt class="text-muted">Data</dt>
                <dd class="font-mono break-all">{{ formatDateTime(log.at) }} ({{ log.at }})</dd>
                <template v-if="log.sessionKey">
                  <dt class="text-muted">Conexão</dt>
                  <dd class="font-mono break-all">
                    {{ log.sessionName ?? '' }}
                    <span class="text-dimmed">{{ log.sessionKey }}</span>
                  </dd>
                </template>
                <template v-if="log.http">
                  <dt class="text-muted">Requisição</dt>
                  <dd class="font-mono break-all">
                    {{ log.http.method }} {{ log.http.path }} → {{ log.http.status }} em
                    {{ log.http.durationMs }} ms
                  </dd>
                  <template v-if="log.http.route">
                    <dt class="text-muted">Rota</dt>
                    <dd class="font-mono break-all">{{ log.http.route }}</dd>
                  </template>
                  <template v-if="log.http.ip">
                    <dt class="text-muted">IP</dt>
                    <dd class="font-mono break-all">{{ log.http.ip }}</dd>
                  </template>
                  <template v-if="log.http.userAgent">
                    <dt class="text-muted">Navegador</dt>
                    <dd class="font-mono break-all">{{ log.http.userAgent }}</dd>
                  </template>
                </template>
              </dl>
              <pre
                v-if="log.dataJson"
                class="max-h-96 w-full max-w-full overflow-auto rounded-md bg-default p-3 font-mono text-xs"
                >{{ log.dataJson }}</pre>
            </div>
          </li>
        </ul>
        <UEmpty
          v-else
          icon="i-lucide-scroll-text"
          title="Nenhum registro"
          :description="
            hasFilters
              ? 'Nada encontrado com estes filtros.'
              : 'Os eventos aparecem aqui conforme acontecem.'
          "
          variant="naked"
          class="py-12"
        />
      </UCard>

      <div v-if="rows.length" class="flex items-center justify-center gap-3">
        <UButton
          v-if="hasMore"
          label="Carregar mais"
          icon="i-lucide-chevrons-down"
          color="neutral"
          variant="outline"
          :loading="loadingMore"
          @click="loadMore"
        />
        <p v-else class="text-sm text-muted">Fim dos registros deste filtro.</p>
        <p v-if="loadError" class="text-sm text-error">{{ loadError }}</p>
      </div>
    </template>
  </AppPage>
</template>
