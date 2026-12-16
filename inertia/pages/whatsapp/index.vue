<script setup lang="ts">
import { computed, ref } from 'vue'
import { useForm } from '@inertiajs/vue3'
import { urlFor } from '~/client'
import AppPage from '~/components/app_page.vue'
import AppLayout from '~/layouts/app.vue'
import { cacheTags, channels, reloadOnce, useRealtime } from '~/lib/realtime'
import { connectionStatus, formatDateTime, formatPhone } from '~/lib/whatsapp'
import { t } from '~/i18n'

defineOptions({ layout: AppLayout })

const props = defineProps<{
  connections: {
    key: string
    status: string
    phone: string | null
    pushName: string | null
    active: boolean
    createdAt: string
    updatedAt: string | null
    loggedOutAt: string | null
    reconnect: { attempt: number; nextAttemptAt: string | null } | null
  }[]
}>()

// Atualiza a lista quando qualquer conexão muda de status.
useRealtime(channels.connections(), () => reloadOnce({ only: ['connections'] }))

/* Nova conexão: escolhe entre importar o histórico antigo ou só mensagens novas. */
const createOpen = ref(false)
const create = useForm({ importHistory: true })
const openCreate = () => {
  create.importHistory = true
  createOpen.value = true
}
const createConnection = () =>
  create.post(urlFor('whatsapp.store'), { onSuccess: () => (createOpen.value = false) })

const historyOptions = computed(() => [
  {
    value: true,
    label: t('connections.importHistory'),
    description: t('connections.importHistoryDescription'),
    icon: 'i-lucide-history',
  },
  {
    value: false,
    label: t('connections.newOnly'),
    description: t('connections.newOnlyDescription'),
    icon: 'i-lucide-message-square-plus',
  },
])

const summary = computed(() => {
  const count = (statuses: string[]) =>
    props.connections.filter((c) => statuses.includes(c.status)).length
  return [
    {
      label: t('connections.total'),
      value: props.connections.length,
      icon: 'i-lucide-smartphone',
      color: 'text-highlighted',
    },
    {
      label: t('connections.connected'),
      value: count(['open']),
      icon: 'i-lucide-circle-check',
      color: 'text-success',
    },
    {
      label: t('connections.waiting'),
      value: count(['connecting', 'qr']),
      icon: 'i-lucide-qr-code',
      color: 'text-warning',
    },
    {
      label: t('connections.offline'),
      value: count(['closed', 'replaced', 'logged_out']),
      icon: 'i-lucide-circle-pause',
      color: 'text-muted',
    },
  ]
})
</script>

<template>
  <AppPage title="WhatsApp">
    <template #actions>
      <UButton
        icon="i-lucide-plus"
        :label="t('connections.new')"
        :loading="create.processing"
        @click="openCreate"
      />
    </template>

    <div v-if="connections.length" class="space-y-6">
      <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <UCard v-for="item in summary" :key="item.label" variant="subtle">
          <div class="flex items-center justify-between">
            <span class="text-sm text-muted">{{ item.label }}</span>
            <UIcon :name="item.icon" class="size-5" :class="item.color" />
          </div>
          <p class="mt-2 text-3xl font-semibold tabular-nums text-highlighted">{{ item.value }}</p>
        </UCard>
      </div>

      <UCard :ui="{ body: 'p-0 sm:p-0' }">
        <ul class="divide-y divide-default">
          <li v-for="c in connections" :key="c.key">
            <ULink
              :to="urlFor('whatsapp.show', { key: c.key })"
              prefetch
              cache-for="30s"
              :cache-tags="cacheTags.session(c.key)"
              class="flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-elevated/60 sm:px-6"
            >
              <UAvatar
                icon="i-lucide-smartphone"
                size="lg"
                :ui="{ root: 'bg-primary/10', icon: 'text-primary' }"
              />
              <div class="min-w-0 flex-1">
                <p class="truncate font-medium text-highlighted">
                  {{ c.pushName ?? t('connections.noName') }}
                </p>
                <p class="truncate font-mono text-xs text-muted">
                  {{ formatPhone(c.phone) }} · {{ c.key }}
                </p>
              </div>
              <div class="hidden text-right text-xs text-muted md:block">
                <p>{{ t('connections.createdAt', { date: formatDateTime(c.createdAt) }) }}</p>
                <p>{{ t('connections.updatedAt', { date: formatDateTime(c.updatedAt) }) }}</p>
              </div>
              <div class="flex flex-col items-end gap-1">
                <UBadge
                  :color="connectionStatus(c.status).color"
                  :icon="connectionStatus(c.status).icon"
                  variant="subtle"
                  :label="connectionStatus(c.status).label"
                />
                <UTooltip
                  v-if="c.reconnect"
                  :text="
                    c.reconnect.nextAttemptAt
                      ? t('connections.nextAttempt', {
                          date: formatDateTime(c.reconnect.nextAttemptAt),
                        })
                      : t('connections.tryingNow')
                  "
                >
                  <span class="flex items-center gap-1 text-xs text-info">
                    <UIcon name="i-lucide-refresh-cw" class="size-3" />
                    {{ t('connections.reconnectingAttempt', { n: c.reconnect.attempt }) }}
                  </span>
                </UTooltip>
                <UTooltip
                  v-else-if="c.status === 'open' && !c.active"
                  :text="t('connections.noSocketHint')"
                >
                  <span class="text-xs text-dimmed">{{ t('connections.noSocket') }}</span>
                </UTooltip>
              </div>
              <UIcon name="i-lucide-chevron-right" class="size-4 text-dimmed" />
            </ULink>
          </li>
        </ul>
      </UCard>
    </div>

    <UEmpty
      v-else
      icon="i-lucide-message-circle"
      :title="t('connections.emptyTitle')"
      :description="t('connections.emptyDescription')"
      :actions="[{ label: t('connections.new'), icon: 'i-lucide-plus', onClick: openCreate }]"
      class="mt-10"
    />

    <UModal
      v-model:open="createOpen"
      :title="t('connections.new')"
      :description="t('connections.createQuestion')"
    >
      <template #body>
        <div class="space-y-3" role="radiogroup" :aria-label="t('connections.historyGroup')">
          <button
            v-for="option in historyOptions"
            :key="String(option.value)"
            type="button"
            role="radio"
            :aria-checked="create.importHistory === option.value"
            class="flex w-full items-start gap-3 rounded-lg border p-4 text-left transition-colors"
            :class="
              create.importHistory === option.value
                ? 'border-primary bg-primary/5'
                : 'border-default hover:bg-elevated/60'
            "
            @click="create.importHistory = option.value"
          >
            <UIcon
              :name="option.icon"
              class="mt-0.5 size-5 shrink-0"
              :class="create.importHistory === option.value ? 'text-primary' : 'text-muted'"
            />
            <div class="space-y-0.5">
              <p class="text-sm font-medium text-highlighted">{{ option.label }}</p>
              <p class="text-sm text-muted">{{ option.description }}</p>
            </div>
          </button>
        </div>
      </template>
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            :label="t('common.cancel')"
            color="neutral"
            variant="ghost"
            @click="createOpen = false"
          />
          <UButton
            :label="t('connections.connect')"
            icon="i-lucide-qr-code"
            :loading="create.processing"
            @click="createConnection"
          />
        </div>
      </template>
    </UModal>
  </AppPage>
</template>
