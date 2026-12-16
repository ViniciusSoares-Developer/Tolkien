<script setup lang="ts">
/**
 * One row of a meter list: name, bar and figure. The fill carries severity
 * (accent → warning at 75% → error at 90%), always with an icon and a word
 * so it never relies on color; the track is a light step of the same color.
 */
import { computed } from 'vue'
import { t } from '~/i18n'

const props = defineProps<{
  label: string
  /** 0–100, or null when the value is not available. */
  percent: number | null
  /** Main figure (e.g. "42%"). */
  value: string
  /** Secondary detail (e.g. "6.1 GB of 16 GB"). */
  detail?: string
}>()

const severity = computed(() => {
  const p = props.percent ?? 0
  if (p >= 90)
    return {
      track: 'bg-error/20',
      fill: 'bg-error',
      icon: 'i-lucide-octagon-alert',
      word: t('dashboard.server.critical'),
      text: 'text-error',
    }
  if (p >= 75)
    return {
      track: 'bg-warning/20',
      fill: 'bg-warning',
      icon: 'i-lucide-triangle-alert',
      word: t('dashboard.server.high'),
      text: 'text-warning',
    }
  return { track: 'bg-primary/15', fill: 'bg-primary', icon: null, word: null, text: '' }
})
</script>

<template>
  <div
    class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[10rem_minmax(0,1fr)_7rem]"
  >
    <span class="truncate text-sm text-default">{{ label }}</span>
    <span class="text-end text-sm font-semibold text-highlighted sm:order-last">
      {{ value }}
    </span>
    <div class="col-span-2 sm:col-span-1">
      <div
        class="h-2 overflow-hidden rounded-full"
        :class="percent === null ? 'bg-elevated' : severity.track"
        role="meter"
        :aria-label="label"
        :aria-valuenow="percent ?? undefined"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuetext="[value, detail, severity.word].filter(Boolean).join(' · ')"
      >
        <div
          v-if="percent !== null"
          class="h-full rounded-full transition-[width] duration-500"
          :class="severity.fill"
          :style="{ width: `${Math.min(Math.max(percent, 0), 100)}%` }"
        />
      </div>
      <p v-if="detail || severity.word" class="mt-1 flex items-center gap-1 text-xs text-muted">
        <template v-if="severity.icon">
          <UIcon :name="severity.icon" class="size-3.5" :class="severity.text" />
          <span class="font-medium text-default">{{ severity.word }}</span>
          <span v-if="detail" aria-hidden="true">·</span>
        </template>
        <span v-if="detail" class="truncate">{{ detail }}</span>
      </p>
    </div>
  </div>
</template>
