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
import LocaleSelect from '~/components/locale_select.vue'
import { t, uiLocale } from '~/i18n'

const page = usePage()

const navigation = computed<NavigationMenuItem[]>(() => [
  { label: t('nav.home'), icon: 'i-lucide-house', to: urlFor('dashboard'), exact: true },
  {
    label: 'WhatsApp',
    icon: 'i-lucide-message-circle',
    to: urlFor('whatsapp.index'),
    prefetch: true,
    cacheFor: '30s',
  },
  { label: 'API', icon: 'i-lucide-code-xml', to: urlFor('api.docs') },
  { label: t('nav.logs'), icon: 'i-lucide-scroll-text', to: urlFor('logs.index') },
])

function logout() {
  router.post(urlFor('session.destroy'))
}
</script>

<template>
  <UApp :toaster="{ position: 'top-right' }" :locale="uiLocale">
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
            <span v-if="!collapsed" class="text-xs text-muted min-w-0 flex-1">
              {{ page.props.appVersion }}
            </span>
            <LocaleSelect size="sm" />
            <UColorModeButton size="sm" />
            <UTooltip :text="t('nav.logout')">
              <UButton
                icon="i-lucide-log-out"
                color="neutral"
                variant="ghost"
                size="sm"
                :aria-label="t('nav.logout')"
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
