<script setup lang="ts">
/**
 * Stat tile: label, the value, an optional hint line and an optional trend
 * (default slot, e.g. a Sparkline). With `to`, the whole tile is a link.
 */
withDefaults(
  defineProps<{
    label: string
    value: string
    hint?: string
    icon?: string
    to?: string
  }>(),
  { hint: undefined, icon: undefined, to: undefined }
)
</script>

<template>
  <div
    class="relative flex min-w-0 flex-col gap-1 rounded-lg bg-default p-4 ring-1 ring-default"
    :class="{
      'transition focus-within:ring-2 focus-within:ring-primary hover:bg-elevated/50 hover:ring-accented':
        to,
    }"
  >
    <!-- Stretched link: the whole tile is clickable, the content stays plain text -->
    <ULink
      v-if="to"
      :to="to"
      raw
      class="absolute inset-0 rounded-lg outline-none"
      :aria-label="`${label}: ${value}`"
    />
    <p class="flex items-center gap-1.5 text-sm text-muted">
      <UIcon v-if="icon" :name="icon" class="size-4 shrink-0" />
      <span class="truncate">{{ label }}</span>
    </p>
    <p class="truncate text-2xl font-semibold text-highlighted">{{ value }}</p>
    <p v-if="hint" class="line-clamp-2 text-xs text-muted">{{ hint }}</p>
    <div v-if="$slots.default" class="mt-2">
      <slot />
    </div>
  </div>
</template>
