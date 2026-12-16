<script setup lang="ts">
import { computed } from 'vue'
import { urlFor } from '~/client'
import AppPage from '~/components/app_page.vue'
import AppLayout from '~/layouts/app.vue'
import { t } from '~/i18n'

defineOptions({ layout: AppLayout })

const shortcuts = computed(() => [
  {
    icon: 'i-lucide-message-circle',
    title: t('dashboard.connectionsTitle'),
    description: t('dashboard.connectionsDescription'),
    to: urlFor('whatsapp.index'),
  },
  {
    icon: 'i-lucide-qr-code',
    title: t('dashboard.newConnectionTitle'),
    description: t('dashboard.newConnectionDescription'),
    to: urlFor('whatsapp.index'),
  },
])
</script>

<template>
  <AppPage :title="t('nav.home')">
    <div class="space-y-6">
      <div>
        <h2 class="text-xl font-semibold text-highlighted">{{ t('dashboard.welcome') }}</h2>
        <p class="mt-1 text-sm text-muted">{{ t('dashboard.pickStart') }}</p>
      </div>
      <UPageGrid class="lg:grid-cols-2">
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
    </div>
  </AppPage>
</template>
