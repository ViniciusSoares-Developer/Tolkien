<script setup lang="ts">
/**
 * Layout do painel (área logada): sidebar recolhível com a navegação,
 * alternância de tema e saída. Cada página renderiza um <AppPage>.
 */
import { computed } from 'vue'
import { router, usePage } from '@inertiajs/vue3'
import type { NavigationMenuItem } from '@nuxt/ui'
import { urlFor } from '~/client'
import Logo from '~/components/logo.vue'
import FlashMessages from '~/components/flash_messages.vue'
import CallWidget from '~/components/call_widget.vue'

const page = usePage()
const user = computed(() => page.props.user)

const navigation = computed<NavigationMenuItem[]>(() => [
  { label: 'Início', icon: 'i-lucide-house', to: urlFor('dashboard'), exact: true },
  {
    label: 'WhatsApp',
    icon: 'i-lucide-message-circle',
    to: urlFor('whatsapp.index'),
    prefetch: true,
    cacheFor: '30s',
  },
  { label: 'API', icon: 'i-lucide-code-xml', to: urlFor('api.docs') },
  { label: 'Logs', icon: 'i-lucide-scroll-text', to: urlFor('logs.index') },
])

function logout() {
  router.post(urlFor('session.destroy'))
}
</script>

<template>
  <UApp :toaster="{ position: 'top-right' }">
    <UDashboardGroup unit="rem" storage="local">
      <UDashboardSidebar
        collapsible
        resizable
        :default-size="15"
        :min-size="12"
        :max-size="20"
        class="bg-elevated/40"
        :ui="{ footer: 'border-t border-default' }"
      >
        <template #header="{ collapsed }">
          <Logo :collapsed="collapsed" class="px-1" />
        </template>

        <template #default="{ collapsed }">
          <UNavigationMenu
            :collapsed="collapsed"
            :items="navigation"
            orientation="vertical"
            tooltip
          />
        </template>

        <template #footer="{ collapsed }">
          <div class="flex w-full items-center gap-2" :class="collapsed ? 'flex-col' : ''">
            <UUser
              v-if="!collapsed"
              :name="user?.fullName ?? 'Administrador'"
              :description="`v${page.props.appVersion}`"
              :avatar="{ icon: 'i-lucide-user', size: 'sm' }"
              size="sm"
              class="min-w-0 flex-1"
            />
            <UColorModeButton size="sm" />
            <UTooltip text="Sair">
              <UButton
                icon="i-lucide-log-out"
                color="neutral"
                variant="ghost"
                size="sm"
                aria-label="Sair"
                @click="logout"
              />
            </UTooltip>
          </div>
        </template>
      </UDashboardSidebar>

      <slot />
    </UDashboardGroup>
    <FlashMessages />
    <CallWidget />
  </UApp>
</template>
