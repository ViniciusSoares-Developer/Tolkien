<script setup lang="ts">
import { Head } from '@inertiajs/vue3'
import MarketingLayout from '~/layouts/marketing.vue'

defineOptions({ layout: MarketingLayout })
</script>

<template>
  <Head title="Erro no servidor" />
  <UContainer
    class="flex min-h-[60vh] flex-col items-center justify-center gap-4 py-20 text-center"
  >
    <p class="text-6xl font-bold text-error">500</p>
    <h1 class="text-2xl font-semibold text-highlighted">Algo deu errado</h1>
    <p class="max-w-md text-muted">
      O servidor encontrou um erro inesperado. Tente novamente em instantes; se continuar, verifique
      os logs.
    </p>
    <UButton to="/" label="Voltar ao início" icon="i-lucide-arrow-left" class="mt-2" />
  </UContainer>
</template>
