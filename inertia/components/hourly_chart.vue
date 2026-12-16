<script setup lang="ts">
/**
 * Messages per hour (one series): columns ≤ 24px with a 4px rounded top and
 * a square base, 2px apart, hairline gridlines with clean ticks. Each column
 * is its own hover/focus target (the whole height, not just the bar) and
 * its tooltip gives the total and the received/sent split.
 */
import { computed } from 'vue'
import { t } from '~/i18n'
import { formatCount, formatHour } from '~/lib/format'

const props = defineProps<{
  hours: { at: string; sent: number; received: number }[]
}>()

const totals = computed(() =>
  props.hours.map((h) => ({ ...h, total: h.sent + h.received, label: formatHour(h.at) }))
)

/** Clean top of the scale: 1, 2 or 5 × 10ⁿ, at least the data max. */
const scaleMax = computed(() => {
  const max = Math.max(...totals.value.map((h) => h.total), 0)
  if (max <= 4) return 4
  const magnitude = 10 ** Math.floor(Math.log10(max))
  const step = [1, 2, 2.5, 5, 10].find((s) => s * magnitude >= max)!
  return step * magnitude
})
const ticks = computed(() => [scaleMax.value, scaleMax.value / 2, 0])

const barLabel = (h: (typeof totals.value)[number]) =>
  t('dashboard.activity.barLabel', {
    time: h.label,
    total: formatCount(h.total),
    received: formatCount(h.received),
    sent: formatCount(h.sent),
  })
</script>

<template>
  <div class="flex gap-2" role="group" :aria-label="t('dashboard.activity.perHour')">
    <!-- Y axis ticks -->
    <div
      class="flex h-44 flex-col justify-between pb-px text-end text-[11px] text-muted tabular-nums"
    >
      <span v-for="tick in ticks" :key="tick" class="-my-1.5 leading-3">{{
        formatCount(tick)
      }}</span>
    </div>

    <div class="min-w-0 flex-1">
      <div class="relative h-44">
        <!-- Hairline grid (solid, recessive) -->
        <div class="pointer-events-none absolute inset-0 flex flex-col justify-between">
          <div v-for="tick in ticks" :key="tick" class="h-px bg-(--ui-border)" />
        </div>

        <div class="absolute inset-0 flex items-end gap-0.5">
          <UTooltip
            v-for="h in totals"
            :key="h.at"
            :content="{ side: 'top' }"
            :ui="{ content: 'h-auto flex-col items-start px-2.5 py-1.5' }"
            :delay-duration="0"
          >
            <div
              class="group/bar flex h-full flex-1 cursor-default items-end justify-center outline-none"
              tabindex="0"
              role="img"
              :aria-label="barLabel(h)"
            >
              <div
                v-if="h.total"
                class="w-full max-w-6 rounded-t-[4px] bg-primary transition-opacity group-hover/bar:opacity-80 group-focus-visible/bar:opacity-80 group-focus-visible/bar:ring-2 group-focus-visible/bar:ring-primary/50"
                :style="{ height: `${(h.total / scaleMax) * 100}%`, minHeight: '2px' }"
              />
            </div>
            <template #content>
              <div class="space-y-0.5 text-xs">
                <p class="text-muted">{{ h.label }}</p>
                <p class="font-semibold text-highlighted">
                  {{ formatCount(h.total) }}
                </p>
                <p class="text-muted">
                  ↓ {{ formatCount(h.received) }} · ↑ {{ formatCount(h.sent) }}
                </p>
              </div>
            </template>
          </UTooltip>
        </div>
      </div>

      <!-- X axis: every 6 hours -->
      <div class="mt-1.5 flex gap-0.5 text-[11px] text-muted tabular-nums">
        <span v-for="(h, index) in totals" :key="h.at" class="flex-1 text-center whitespace-nowrap">
          {{ index % 6 === 0 || index === totals.length - 1 ? h.label : '' }}
        </span>
      </div>
    </div>
  </div>
</template>
