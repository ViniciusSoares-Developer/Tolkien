<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { router } from '@inertiajs/vue3'
import { urlFor } from '~/client'
import AppPage from '~/components/app_page.vue'
import HourlyChart from '~/components/hourly_chart.vue'
import Sparkline from '~/components/sparkline.vue'
import StatTile from '~/components/stat_tile.vue'
import UsageMeter from '~/components/usage_meter.vue'
import AppLayout from '~/layouts/app.vue'
import { t } from '~/i18n'
import { formatCount, formatDuration, formatHour, formatMs, formatPercent } from '~/lib/format'
import { connectionStatus, formatBytes, formatClock } from '~/lib/whatsapp'

defineOptions({ layout: AppLayout })

type Sample = {
  at: string
  processCpu: number
  systemCpu: number
  rss: number
  heapUsed: number
  systemMemoryUsed: number
  loopP99Ms: number
  loopMaxMs: number
}
type Health = { ok: boolean; latencyMs: number | null; error: string | null }
type Status = 'open' | 'connecting' | 'qr' | 'closed' | 'logged_out' | 'replaced'
type QueueName = 'history' | 'media' | 'ai' | 'callAnalysis'

const props = defineProps<{
  system: {
    current: Sample
    history: Sample[]
    sampleMs: number
    memory: {
      rss: number
      heapUsed: number
      heapTotal: number
      systemTotal: number
      systemFree: number
    }
    disk: { total: number; free: number } | null
    cores: number
    cpuModel: string | null
    platform: string
    node: string
    pid: number
    processUptimeSeconds: number
    systemUptimeSeconds: number
  }
  connections: {
    total: number
    active: number
    inactive: number
    reconnecting: number
    byStatus: Record<Status, number>
    list: {
      key: string
      name: string | null
      phone: string | null
      status: string
      active: boolean
    }[]
  }
  totals: {
    messages: number
    pendingMedia: number
    chats: number
    groups: number
    contacts: number
    calls: number
    last24h: { sent: number; received: number }
    hours: { at: string; sent: number; received: number }[]
    computedAt: string
  }
  queues:
    { name: QueueName; waiting: number; active: number; delayed: number; failed: number }[] | null
  calls: { enabled: boolean; ringing: number; active: number }
  ai: { connections: number; chats: number }
  logs: { enabled: boolean; errors: number | null; warnings: number | null }
  services: { postgres: Health; redis: Health; mongo: Health | null; openSockets: number }
}>()

/* ------------------------------ Atualização ------------------------------- */

const REFRESH_MS = 10_000
const refreshing = ref(false)
const updatedAt = ref(new Date().toISOString())

function refresh() {
  if (refreshing.value) return
  router.reload({
    onStart: () => (refreshing.value = true),
    onSuccess: () => (updatedAt.value = new Date().toISOString()),
    onFinish: () => (refreshing.value = false),
  })
}

let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  timer = setInterval(() => {
    if (!document.hidden) refresh()
  }, REFRESH_MS)
})
onBeforeUnmount(() => clearInterval(timer))

/* -------------------------------- Atalhos --------------------------------- */

const shortcuts = computed(() => [
  {
    icon: 'i-lucide-message-circle',
    title: t('dashboard.shortcuts.connectionsTitle'),
    description: t('dashboard.shortcuts.connectionsDescription'),
    to: urlFor('whatsapp.index'),
  },
  {
    icon: 'i-lucide-qr-code',
    title: t('dashboard.shortcuts.newConnectionTitle'),
    description: t('dashboard.shortcuts.newConnectionDescription'),
    to: urlFor('whatsapp.index'),
  },
  {
    icon: 'i-lucide-code-xml',
    title: t('dashboard.shortcuts.apiTitle'),
    description: t('dashboard.shortcuts.apiDescription'),
    to: urlFor('api.docs'),
  },
  {
    icon: 'i-lucide-scroll-text',
    title: t('dashboard.shortcuts.logsTitle'),
    description: t('dashboard.shortcuts.logsDescription'),
    to: urlFor('logs.index'),
  },
])

/* -------------------------------- Servidor -------------------------------- */

const ofTotal = (used: number, total: number) =>
  t('dashboard.server.ofTotal', { used: formatBytes(used), total: formatBytes(total) })

const meters = computed(() => {
  const { current, memory, disk } = props.system
  const systemUsed = memory.systemTotal - memory.systemFree
  return [
    {
      label: t('dashboard.server.systemCpu'),
      percent: current.systemCpu,
      value: formatPercent(current.systemCpu),
      detail: t('dashboard.server.cores', { n: props.system.cores }),
    },
    {
      label: t('dashboard.server.processCpu'),
      percent: current.processCpu,
      value: formatPercent(current.processCpu),
      detail: undefined,
    },
    {
      label: t('dashboard.server.systemMemory'),
      percent: (systemUsed / memory.systemTotal) * 100,
      value: formatPercent((systemUsed / memory.systemTotal) * 100),
      detail: ofTotal(systemUsed, memory.systemTotal),
    },
    {
      label: t('dashboard.server.processMemory'),
      percent: (memory.rss / memory.systemTotal) * 100,
      value: formatBytes(memory.rss),
      detail: t('dashboard.server.heap', {
        used: formatBytes(memory.heapUsed),
        total: formatBytes(memory.heapTotal),
      }),
    },
    disk
      ? {
          label: t('dashboard.server.disk'),
          percent: ((disk.total - disk.free) / disk.total) * 100,
          value: formatPercent(((disk.total - disk.free) / disk.total) * 100),
          detail: ofTotal(disk.total - disk.free, disk.total),
        }
      : {
          label: t('dashboard.server.disk'),
          percent: null,
          value: '—',
          detail: t('dashboard.server.unavailable'),
        },
  ]
})

const historyLabels = computed(() => props.system.history.map((s) => formatClock(s.at)))
const cpuHistory = computed(() => props.system.history.map((s) => s.processCpu))
const memoryHistory = computed(() => props.system.history.map((s) => s.rss))
const loopHistory = computed(() => props.system.history.map((s) => s.loopP99Ms))

/* -------------------------------- Conexões -------------------------------- */

const STATUS_ORDER: Status[] = ['open', 'connecting', 'qr', 'closed', 'logged_out', 'replaced']
const statusRows = computed(() => {
  const max = Math.max(...Object.values(props.connections.byStatus), 1)
  return STATUS_ORDER.map((status) => ({
    status,
    ...connectionStatus(status),
    count: props.connections.byStatus[status] ?? 0,
    width: ((props.connections.byStatus[status] ?? 0) / max) * 100,
  }))
})

/* -------------------------------- Atividade ------------------------------- */

const showTable = ref(false)

/* -------------------------------- Serviços -------------------------------- */

const healthRows = computed(() => [
  {
    label: t('dashboard.services.postgres'),
    icon: 'i-lucide-database',
    health: props.services.postgres,
  },
  { label: t('dashboard.services.redis'), icon: 'i-lucide-zap', health: props.services.redis },
  {
    label: t('dashboard.services.mongo'),
    icon: 'i-lucide-scroll-text',
    health: props.services.mongo,
  },
])

const logsErrorsUrl = computed(() => `${urlFor('logs.index')}?level=error`)
</script>

<template>
  <AppPage :title="t('nav.home')">
    <template #actions>
      <span class="hidden text-xs text-muted sm:inline">
        {{ t('dashboard.updatedAt', { time: formatClock(updatedAt) }) }}
      </span>
      <UButton
        icon="i-lucide-refresh-cw"
        color="neutral"
        variant="ghost"
        :loading="refreshing"
        :aria-label="t('dashboard.refresh')"
        @click="refresh"
      />
    </template>

    <div class="space-y-10 pb-8">
      <!-- Boas-vindas e atalhos -->
      <section class="space-y-4">
        <div>
          <h2 class="text-xl font-semibold text-highlighted">{{ t('dashboard.welcome') }}</h2>
          <p class="mt-1 text-sm text-muted">{{ t('dashboard.overview') }}</p>
        </div>
        <UPageGrid class="sm:grid-cols-2 xl:grid-cols-4">
          <UPageCard
            v-for="s in shortcuts"
            :key="s.title"
            :icon="s.icon"
            :title="s.title"
            :description="s.description"
            :to="s.to"
            variant="subtle"
            spotlight
            spotlight-color="primary"
          />
        </UPageGrid>
      </section>

      <!-- Servidor -->
      <section class="space-y-4">
        <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 class="flex items-center gap-2 text-lg font-semibold text-highlighted">
            <UIcon name="i-lucide-server" class="size-5 text-primary" />
            {{ t('dashboard.sections.server') }}
          </h2>
          <p class="text-xs text-muted">
            {{ system.platform }} · Node {{ system.node }} ·
            {{ t('dashboard.server.pid', { pid: system.pid }) }}
            <template v-if="system.cpuModel"> · {{ system.cpuModel }}</template>
          </p>
        </div>

        <div class="grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <UCard :ui="{ body: 'space-y-5' }">
            <template #header>
              <h3 class="text-sm font-medium text-highlighted">
                {{ t('dashboard.server.usage') }}
              </h3>
            </template>
            <UsageMeter
              v-for="m in meters"
              :key="m.label"
              :label="m.label"
              :percent="m.percent"
              :value="m.value"
              :detail="m.detail"
            />
          </UCard>

          <div class="grid gap-4 sm:grid-cols-2">
            <StatTile
              :label="t('dashboard.server.cpuTrend')"
              icon="i-lucide-cpu"
              :value="formatPercent(system.current.processCpu)"
              :hint="t('dashboard.server.last5min')"
            >
              <Sparkline
                :values="cpuHistory"
                :labels="historyLabels"
                :format="formatPercent"
                :label="t('dashboard.server.cpuTrend')"
              />
            </StatTile>
            <StatTile
              :label="t('dashboard.server.memoryTrend')"
              icon="i-lucide-memory-stick"
              :value="formatBytes(system.memory.rss)"
              :hint="t('dashboard.server.last5min')"
            >
              <Sparkline
                :values="memoryHistory"
                :labels="historyLabels"
                :format="(v) => formatBytes(v)"
                :label="t('dashboard.server.memoryTrend')"
              />
            </StatTile>
            <StatTile
              :label="t('dashboard.server.eventLoop')"
              icon="i-lucide-gauge"
              :value="formatMs(system.current.loopP99Ms)"
              :hint="
                t('dashboard.server.eventLoopMax', { max: formatMs(system.current.loopMaxMs) })
              "
            >
              <Sparkline
                :values="loopHistory"
                :labels="historyLabels"
                :format="formatMs"
                :label="t('dashboard.server.eventLoop')"
              />
            </StatTile>
            <StatTile
              :label="t('dashboard.server.uptime')"
              icon="i-lucide-timer"
              :value="formatDuration(system.processUptimeSeconds)"
              :hint="
                t('dashboard.server.machineUptime', {
                  time: formatDuration(system.systemUptimeSeconds),
                })
              "
            />
          </div>
        </div>
      </section>

      <!-- Conexões -->
      <section class="space-y-4">
        <h2 class="flex items-center gap-2 text-lg font-semibold text-highlighted">
          <UIcon name="i-lucide-smartphone" class="size-5 text-primary" />
          {{ t('dashboard.sections.connections') }}
        </h2>

        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile
            :label="t('dashboard.connections.total')"
            icon="i-lucide-layers"
            :value="formatCount(connections.total)"
            :hint="t('dashboard.connections.totalHint')"
            :to="urlFor('whatsapp.index')"
          />
          <StatTile
            :label="t('dashboard.connections.active')"
            icon="i-lucide-plug"
            :value="formatCount(connections.active)"
            :hint="t('dashboard.connections.activeHint')"
          />
          <StatTile
            :label="t('dashboard.connections.inactive')"
            icon="i-lucide-unplug"
            :value="formatCount(connections.inactive)"
            :hint="t('dashboard.connections.inactiveHint')"
          />
          <StatTile
            :label="t('dashboard.connections.reconnecting')"
            icon="i-lucide-refresh-ccw"
            :value="formatCount(connections.reconnecting)"
            :hint="t('dashboard.connections.reconnectingHint')"
          />
        </div>

        <div class="grid gap-4 xl:grid-cols-2">
          <!-- Por status: barras numa cor só, nome com ícone (nunca só cor) -->
          <UCard>
            <template #header>
              <h3 class="text-sm font-medium text-highlighted">
                {{ t('dashboard.connections.byStatus') }}
              </h3>
            </template>
            <ul class="space-y-3">
              <li
                v-for="row in statusRows"
                :key="row.status"
                class="grid grid-cols-[minmax(0,12rem)_minmax(0,1fr)_2.5rem] items-center gap-3"
              >
                <span class="flex items-center gap-1.5 truncate text-sm">
                  <UIcon :name="row.icon" class="size-4 shrink-0 text-muted" />
                  {{ row.label }}
                </span>
                <div class="h-2 rounded-full bg-elevated">
                  <div
                    v-if="row.count"
                    class="h-full rounded-full bg-primary transition-[width] duration-500"
                    :style="{ width: `${row.width}%` }"
                  />
                </div>
                <span class="text-end text-sm font-semibold text-highlighted tabular-nums">
                  {{ row.count }}
                </span>
              </li>
            </ul>
          </UCard>

          <UCard :ui="{ body: 'p-0 sm:p-0' }">
            <template #header>
              <div class="flex items-center justify-between gap-2">
                <h3 class="text-sm font-medium text-highlighted">
                  {{ t('dashboard.connections.list') }}
                </h3>
                <UButton
                  :label="t('dashboard.connections.viewAll')"
                  :to="urlFor('whatsapp.index')"
                  trailing-icon="i-lucide-arrow-right"
                  color="neutral"
                  variant="link"
                  size="xs"
                />
              </div>
            </template>
            <ul v-if="connections.list.length" class="divide-y divide-default">
              <li v-for="c in connections.list" :key="c.key">
                <ULink
                  :to="urlFor('whatsapp.show', { key: c.key })"
                  raw
                  class="flex items-center gap-3 px-4 py-2.5 hover:bg-elevated/50"
                >
                  <UTooltip
                    :text="
                      c.active
                        ? t('dashboard.connections.socketOpen')
                        : t('dashboard.connections.socketClosed')
                    "
                  >
                    <UIcon
                      :name="c.active ? 'i-lucide-plug' : 'i-lucide-unplug'"
                      class="size-4 shrink-0"
                      :class="c.active ? 'text-success' : 'text-dimmed'"
                    />
                  </UTooltip>
                  <span class="min-w-0 flex-1">
                    <span class="block truncate text-sm text-highlighted">
                      {{ c.name ?? t('dashboard.connections.unnamed') }}
                    </span>
                    <span class="block truncate font-mono text-xs text-dimmed">
                      {{ c.phone ? `+${c.phone}` : c.key }}
                    </span>
                  </span>
                  <UBadge
                    :label="connectionStatus(c.status).label"
                    :icon="connectionStatus(c.status).icon"
                    :color="connectionStatus(c.status).color"
                    variant="subtle"
                    size="sm"
                  />
                </ULink>
              </li>
            </ul>
            <p v-else class="px-4 py-8 text-center text-sm text-muted">
              {{ t('dashboard.connections.none') }}
            </p>
          </UCard>
        </div>
      </section>

      <!-- Atividade -->
      <section class="space-y-4">
        <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 class="flex items-center gap-2 text-lg font-semibold text-highlighted">
            <UIcon name="i-lucide-activity" class="size-5 text-primary" />
            {{ t('dashboard.sections.activity') }}
          </h2>
          <p class="text-xs text-muted">
            {{ t('dashboard.activity.countsAt', { time: formatClock(totals.computedAt) }) }}
          </p>
        </div>

        <div class="grid gap-4 sm:grid-cols-3 xl:grid-cols-6">
          <StatTile
            :label="t('dashboard.activity.messages')"
            icon="i-lucide-messages-square"
            :value="formatCount(totals.messages)"
            :hint="t('dashboard.activity.messagesHint')"
          />
          <StatTile
            :label="t('dashboard.activity.received')"
            icon="i-lucide-arrow-down-left"
            :value="formatCount(totals.last24h.received)"
          />
          <StatTile
            :label="t('dashboard.activity.sent')"
            icon="i-lucide-arrow-up-right"
            :value="formatCount(totals.last24h.sent)"
          />
          <StatTile
            :label="t('dashboard.activity.chats')"
            icon="i-lucide-message-circle"
            :value="formatCount(totals.chats)"
            :hint="t('dashboard.activity.chatsHint', { n: formatCount(totals.groups) })"
          />
          <StatTile
            :label="t('dashboard.activity.contacts')"
            icon="i-lucide-contact"
            :value="formatCount(totals.contacts)"
          />
          <StatTile
            :label="t('dashboard.activity.pendingMedia')"
            icon="i-lucide-cloud-download"
            :value="formatCount(totals.pendingMedia)"
            :hint="t('dashboard.activity.pendingMediaHint')"
          />
        </div>

        <UCard>
          <template #header>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 class="text-sm font-medium text-highlighted">
                  {{ t('dashboard.activity.perHour') }}
                </h3>
                <p class="text-xs text-muted">{{ t('dashboard.activity.perHourHint') }}</p>
              </div>
              <UButton
                :label="
                  showTable ? t('dashboard.activity.showChart') : t('dashboard.activity.showTable')
                "
                :icon="showTable ? 'i-lucide-chart-column' : 'i-lucide-table'"
                color="neutral"
                variant="outline"
                size="xs"
                @click="showTable = !showTable"
              />
            </div>
          </template>
          <HourlyChart v-if="!showTable" :hours="totals.hours" />
          <div v-else class="max-h-72 overflow-auto">
            <table class="w-full text-sm">
              <thead class="sticky top-0 bg-default text-left text-xs text-muted">
                <tr>
                  <th class="py-1.5 pe-3 font-medium">{{ t('dashboard.activity.hour') }}</th>
                  <th class="py-1.5 pe-3 text-end font-medium">
                    {{ t('dashboard.activity.received') }}
                  </th>
                  <th class="py-1.5 pe-3 text-end font-medium">
                    {{ t('dashboard.activity.sent') }}
                  </th>
                  <th class="py-1.5 text-end font-medium">{{ t('dashboard.activity.total') }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-default tabular-nums">
                <tr v-for="h in totals.hours" :key="h.at">
                  <td class="py-1 pe-3">{{ formatHour(h.at) }}</td>
                  <td class="py-1 pe-3 text-end">{{ formatCount(h.received) }}</td>
                  <td class="py-1 pe-3 text-end">{{ formatCount(h.sent) }}</td>
                  <td class="py-1 text-end font-medium text-highlighted">
                    {{ formatCount(h.received + h.sent) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </UCard>
      </section>

      <!-- Serviços -->
      <section class="space-y-4">
        <h2 class="flex items-center gap-2 text-lg font-semibold text-highlighted">
          <UIcon name="i-lucide-heart-pulse" class="size-5 text-primary" />
          {{ t('dashboard.sections.services') }}
        </h2>

        <div class="grid gap-4 sm:grid-cols-3">
          <StatTile
            :label="t('dashboard.services.calls')"
            icon="i-lucide-phone"
            :value="calls.enabled ? formatCount(calls.active) : '—'"
            :hint="
              calls.enabled
                ? t('dashboard.services.callsHint', { n: calls.ringing })
                : t('dashboard.services.callsDisabled')
            "
          />
          <StatTile
            :label="t('dashboard.services.ai')"
            icon="i-lucide-bot"
            :value="formatCount(ai.connections)"
            :hint="t('dashboard.services.aiHint', { n: formatCount(ai.chats) })"
          />
          <StatTile
            :label="t('dashboard.services.logs')"
            icon="i-lucide-circle-alert"
            :value="logs.enabled ? formatCount(logs.errors) : '—'"
            :hint="
              !logs.enabled
                ? t('dashboard.services.logsDisabled')
                : logs.errors === null
                  ? t('dashboard.services.logsUnavailable')
                  : t('dashboard.services.logsHint', { n: formatCount(logs.warnings) })
            "
            :to="logs.enabled ? logsErrorsUrl : undefined"
          />
        </div>

        <div class="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <UCard :ui="{ body: 'p-0 sm:p-0' }">
            <template #header>
              <h3 class="text-sm font-medium text-highlighted">
                {{ t('dashboard.services.health') }}
              </h3>
            </template>
            <ul class="divide-y divide-default">
              <li
                v-for="row in healthRows"
                :key="row.label"
                class="flex items-center gap-3 px-4 py-2.5"
              >
                <UIcon :name="row.icon" class="size-4 shrink-0 text-muted" />
                <span class="min-w-0 flex-1 truncate text-sm">{{ row.label }}</span>
                <template v-if="!row.health">
                  <UBadge
                    :label="t('dashboard.services.disabled')"
                    icon="i-lucide-circle-minus"
                    color="neutral"
                    variant="subtle"
                    size="sm"
                  />
                </template>
                <template v-else-if="row.health.ok">
                  <span class="text-xs text-muted tabular-nums">
                    {{ t('dashboard.services.latency', { ms: row.health.latencyMs }) }}
                  </span>
                  <UBadge
                    :label="t('dashboard.services.online')"
                    icon="i-lucide-circle-check"
                    color="success"
                    variant="subtle"
                    size="sm"
                  />
                </template>
                <UTooltip v-else :text="row.health.error ?? ''">
                  <UBadge
                    :label="t('dashboard.services.offline')"
                    icon="i-lucide-circle-x"
                    color="error"
                    variant="subtle"
                    size="sm"
                  />
                </UTooltip>
              </li>
              <li class="flex items-center gap-3 px-4 py-2.5">
                <UIcon name="i-lucide-message-circle" class="size-4 shrink-0 text-muted" />
                <span class="min-w-0 flex-1 truncate text-sm">{{
                  t('dashboard.services.sockets')
                }}</span>
                <span class="text-sm font-semibold text-highlighted">
                  {{ t('dashboard.services.socketsValue', { n: services.openSockets }) }}
                </span>
              </li>
            </ul>
          </UCard>

          <UCard :ui="{ body: 'p-0 sm:p-0' }">
            <template #header>
              <h3 class="text-sm font-medium text-highlighted">
                {{ t('dashboard.services.queues') }}
              </h3>
            </template>
            <div v-if="queues" class="overflow-x-auto">
              <table class="w-full text-sm">
                <thead class="bg-elevated/50 text-left text-xs text-muted">
                  <tr>
                    <th class="px-4 py-2 font-medium">{{ t('dashboard.services.queue') }}</th>
                    <th class="px-3 py-2 text-end font-medium">
                      {{ t('dashboard.services.waiting') }}
                    </th>
                    <th class="px-3 py-2 text-end font-medium">
                      {{ t('dashboard.services.running') }}
                    </th>
                    <th class="px-3 py-2 text-end font-medium">
                      {{ t('dashboard.services.delayed') }}
                    </th>
                    <th class="px-4 py-2 text-end font-medium">
                      {{ t('dashboard.services.failed') }}
                    </th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-default tabular-nums">
                  <tr v-for="q in queues" :key="q.name">
                    <td class="px-4 py-2">{{ t(`dashboard.services.queueNames.${q.name}`) }}</td>
                    <td class="px-3 py-2 text-end">{{ formatCount(q.waiting) }}</td>
                    <td class="px-3 py-2 text-end">{{ formatCount(q.active) }}</td>
                    <td class="px-3 py-2 text-end">{{ formatCount(q.delayed) }}</td>
                    <td class="px-4 py-2 text-end">
                      <span
                        v-if="q.failed"
                        class="inline-flex items-center gap-1 font-medium text-highlighted"
                      >
                        <UIcon name="i-lucide-circle-x" class="size-3.5 text-error" />
                        {{ formatCount(q.failed) }}
                      </span>
                      <span v-else>0</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-else class="px-4 py-6 text-sm text-muted">
              {{ t('dashboard.services.queuesUnavailable') }}
            </p>
          </UCard>
        </div>
      </section>
    </div>
  </AppPage>
</template>
