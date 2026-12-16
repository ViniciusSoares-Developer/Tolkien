<script setup lang="ts">
import { urlFor } from '~/client'
import AppPage from '~/components/app_page.vue'
import AppLayout from '~/layouts/app.vue'

defineOptions({ layout: AppLayout })

const shortcuts = [
  {
    icon: 'i-lucide-message-circle',
    title: 'Conexões do WhatsApp',
    description: 'Veja os números conectados, o status de cada um e as conversas.',
    to: urlFor('whatsapp.index'),
  },
  {
    icon: 'i-lucide-qr-code',
    title: 'Nova conexão',
    description: 'Conecte outro número escaneando o QR code com o celular.',
    to: urlFor('whatsapp.index'),
  },
]
</script>

<template>
  <AppPage title="Início">
    <div class="space-y-6">
      <div>
        <h2 class="text-xl font-semibold text-highlighted">Bem-vindo ao Tolkien</h2>
        <p class="mt-1 text-sm text-muted">Escolha por onde começar.</p>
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
