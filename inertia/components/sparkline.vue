<script setup lang="ts">
/**
 * Small trend line for a stat tile: 2px line in the de-emphasis gray, the
 * current point in the accent color. Hover (or arrow keys) shows the value
 * and time of the nearest point, with a hairline crosshair.
 */
import { computed, ref } from 'vue'

const props = withDefaults(
  defineProps<{
    values: number[]
    labels: string[]
    format: (value: number) => string
    /** Accessible name of the chart (what is plotted). */
    label: string
    /** Fixed top of the scale (e.g. 100 for percentages); default: the data max. */
    max?: number
    height?: number
  }>(),
  { max: undefined, height: 36 }
)

const PAD = 3
const top = computed(() => Math.max(props.max ?? 0, ...props.values, 1e-9))
const x = (index: number) =>
  props.values.length < 2 ? 50 : (index / (props.values.length - 1)) * 100
const y = (value: number) => PAD + (1 - value / top.value) * (props.height - PAD * 2)

const points = computed(() => props.values.map((v, i) => `${x(i)},${y(v)}`).join(' '))

const hover = ref<number | null>(null)
const shown = computed(() => hover.value ?? props.values.length - 1)

function onMove(event: PointerEvent) {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const ratio = Math.min(Math.max((event.clientX - box.left) / box.width, 0), 1)
  hover.value = Math.round(ratio * (props.values.length - 1))
}

function onKey(event: KeyboardEvent) {
  const last = props.values.length - 1
  const current = hover.value ?? last
  if (event.key === 'ArrowLeft') hover.value = Math.max(current - 1, 0)
  else if (event.key === 'ArrowRight') hover.value = Math.min(current + 1, last)
  else return
  event.preventDefault()
}
</script>

<template>
  <div
    v-if="values.length"
    class="relative w-full touch-none outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
    :style="{ height: `${height}px` }"
    role="img"
    tabindex="0"
    :aria-label="`${label}: ${format(values[shown])}, ${labels[shown]}`"
    @pointermove="onMove"
    @pointerleave="hover = null"
    @keydown="onKey"
    @blur="hover = null"
  >
    <svg
      class="absolute inset-0 size-full overflow-visible text-dimmed"
      :viewBox="`0 0 100 ${height}`"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <polyline
        :points="points"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linejoin="round"
        stroke-linecap="round"
        vector-effect="non-scaling-stroke"
      />
    </svg>

    <!-- Crosshair at the hovered point -->
    <div
      v-if="hover !== null"
      class="pointer-events-none absolute inset-y-0 w-px bg-accented"
      :style="{ left: `${x(hover)}%` }"
    />

    <!-- Current (or hovered) point: accent dot with a surface ring -->
    <span
      class="pointer-events-none absolute size-2 -translate-1/2 rounded-full bg-primary ring-2 ring-(--ui-bg)"
      :style="{ left: `${x(shown)}%`, top: `${y(values[shown])}px` }"
    />

    <div
      v-if="hover !== null"
      class="pointer-events-none absolute bottom-full z-10 mb-1.5 -translate-x-1/2 rounded-md bg-inverted px-2 py-1 text-xs whitespace-nowrap text-inverted shadow-sm"
      :style="{ left: `clamp(2.5rem, ${x(hover)}%, calc(100% - 2.5rem))` }"
    >
      <strong class="font-semibold">{{ format(values[hover]) }}</strong>
      <span class="ms-1.5 opacity-75">{{ labels[hover] }}</span>
    </div>
  </div>
</template>
