<script setup lang="ts">
/** Marca do Tolkien: ícone na cor primária + nome (opcional). */
withDefaults(defineProps<{ collapsed?: boolean; size?: 'sm' | 'md' }>(), {
  collapsed: false,
  size: 'md',
})
</script>

<template>
  <span class="inline-flex items-center gap-2.5 font-semibold text-highlighted">
    <span
      class="grid place-items-center rounded-lg bg-primary text-inverted shadow-sm"
      :class="size === 'sm' ? 'size-7' : 'size-8'"
    >
      <UIcon name="i-lucide-message-circle" :class="size === 'sm' ? 'size-4' : 'size-4.5'" />
    </span>
    <span v-if="!collapsed" class="tracking-tight" :class="size === 'sm' ? 'text-sm' : 'text-base'">
      Tolkien
    </span>
  </span>
</template>
