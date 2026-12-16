<script setup lang="ts">
/**
 * Moldura de uma página do painel: título na barra superior, ações à
 * direita, barra de ferramentas opcional e o conteúdo com rolagem.
 * Passe `flush` para o conteúdo ocupar o painel inteiro (sem padding).
 */
import { Head } from '@inertiajs/vue3'

withDefaults(defineProps<{ title: string; description?: string; flush?: boolean }>(), {
  description: undefined,
  flush: false,
})
</script>

<template>
  <Head :title="title" />
  <UDashboardPanel :ui="flush ? { body: 'p-0 sm:p-0 gap-0 sm:gap-0' } : undefined">
    <template #header>
      <UDashboardNavbar :title="title">
        <template #leading>
          <UDashboardSidebarCollapse />
          <slot name="leading" />
        </template>
        <template #right>
          <slot name="actions" />
        </template>
      </UDashboardNavbar>
      <UDashboardToolbar v-if="$slots.toolbar">
        <slot name="toolbar" />
      </UDashboardToolbar>
    </template>

    <template #body>
      <p v-if="description" class="-mt-1 text-sm text-muted">{{ description }}</p>
      <slot />
    </template>
  </UDashboardPanel>
</template>
