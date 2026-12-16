<script setup lang="ts">
import { computed } from 'vue'
import { usePage } from '@inertiajs/vue3'
import { urlFor } from '~/client'
import MarketingLayout from '~/layouts/marketing.vue'

defineOptions({ layout: MarketingLayout })

const page = usePage()
const loggedIn = computed(() => !!page.props.user)

const features = [
  {
    icon: 'i-lucide-qr-code',
    title: 'Várias conexões',
    description: 'Conecte quantos números quiser escaneando o QR code. Cada um fica isolado.',
  },
  {
    icon: 'i-lucide-database',
    title: 'Histórico salvo',
    description: 'Mensagens, contatos, grupos, comunidades e canais guardados no PostgreSQL.',
  },
  {
    icon: 'i-lucide-image',
    title: 'Mídias em disco',
    description: 'Fotos, vídeos, áudios e documentos baixados automaticamente.',
  },
  {
    icon: 'i-lucide-check-check',
    title: 'Quem leu',
    description: 'Veja quem recebeu, leu ou ouviu cada mensagem enviada nos grupos.',
  },
  {
    icon: 'i-lucide-zap',
    title: 'Tempo real',
    description: 'As telas se atualizam sozinhas quando chegam mensagens ou mudam os status.',
  },
  {
    icon: 'i-lucide-shield-check',
    title: 'Seguro',
    description: 'Credenciais criptografadas com AES-256-GCM e acesso por chave.',
  },
]
</script>

<template>
  <UPageHero
    title="Seu WhatsApp, organizado e salvo."
    description="Gerencie várias conexões do WhatsApp, acompanhe conversas em tempo real e mantenha todo o histórico no seu próprio banco de dados."
    :links="[
      loggedIn
        ? {
            label: 'Abrir painel',
            to: urlFor('whatsapp.index'),
            trailingIcon: 'i-lucide-arrow-right',
            size: 'xl',
          }
        : {
            label: 'Entrar',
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

  <UPageSection
    title="Tudo o que acontece no WhatsApp, registrado"
    description="Do QR code ao arquivo baixado, cada evento é salvo e fica disponível no painel."
  >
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
