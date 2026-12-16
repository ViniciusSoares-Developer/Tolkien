<script setup lang="ts">
import { computed } from 'vue'
import { usePage } from '@inertiajs/vue3'
import { urlFor } from '~/client'
import MarketingLayout from '~/layouts/marketing.vue'
import { t } from '~/i18n'

defineOptions({ layout: MarketingLayout })

const page = usePage()
const loggedIn = computed(() => !!page.props.user)

const features = computed(() =>
  (
    [
      ['i-lucide-qr-code', 'multi'],
      ['i-lucide-database', 'history'],
      ['i-lucide-image', 'media'],
      ['i-lucide-check-check', 'receipts'],
      ['i-lucide-zap', 'realtime'],
      ['i-lucide-shield-check', 'secure'],
    ] as const
  ).map(([icon, id]) => ({
    icon,
    title: t(`home.features.${id}.title`),
    description: t(`home.features.${id}.description`),
  }))
)
</script>

<template>
  <UPageHero
    :title="t('home.heroTitle')"
    :description="t('home.heroDescription')"
    :links="[
      loggedIn
        ? {
            label: t('nav.openPanel'),
            to: urlFor('whatsapp.index'),
            trailingIcon: 'i-lucide-arrow-right',
            size: 'xl',
          }
        : {
            label: t('nav.signIn'),
            to: urlFor('session.create'),
            trailingIcon: 'i-lucide-arrow-right',
            size: 'xl',
          },
    ]"
  >
    <template #headline>
      <UBadge variant="subtle" size="lg" icon="i-lucide-sparkles"
        >Baileys · PostgreSQL · Redis</UBadge
      >
    </template>
  </UPageHero>

  <UPageSection :title="t('home.sectionTitle')" :description="t('home.sectionDescription')">
    <UPageGrid>
      <UPageCard
        v-for="feature in features"
        :key="feature.title"
        :icon="feature.icon"
        :title="feature.title"
        :description="feature.description"
        variant="subtle"
      />
    </UPageGrid>
  </UPageSection>
</template>
