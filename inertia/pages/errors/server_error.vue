<script setup lang="ts">
import { Head } from '@inertiajs/vue3'
import MarketingLayout from '~/layouts/marketing.vue'
import { t } from '~/i18n'

defineOptions({ layout: MarketingLayout })
</script>

<template>
  <Head :title="t('errors.serverErrorTitle')" />
  <UContainer
    class="flex min-h-[60vh] flex-col items-center justify-center gap-4 py-20 text-center"
  >
    <p class="text-6xl font-bold text-error">500</p>
    <h1 class="text-2xl font-semibold text-highlighted">{{ t('errors.serverErrorHeading') }}</h1>
    <p class="max-w-md text-muted">
      {{ t('errors.serverErrorDescription') }}
    </p>
    <UButton to="/" :label="t('errors.backHome')" icon="i-lucide-arrow-left" class="mt-2" />
  </UContainer>
</template>
