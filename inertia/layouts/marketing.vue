<script setup lang="ts">
import { computed } from 'vue'
import { usePage } from '@inertiajs/vue3'
import { urlFor } from '~/client'
import Logo from '~/components/logo.vue'
import FlashMessages from '~/components/flash_messages.vue'
import LocaleSelect from '~/components/locale_select.vue'
import { t, uiLocale } from '~/i18n'

const page = usePage()
const loggedIn = computed(() => !!page.props.user)
</script>

<template>
  <UApp :locale="uiLocale">
    <UHeader :toggle="false">
      <template #title>
        <Logo />
      </template>
      <template #right>
        <LocaleSelect />
        <UColorModeButton />
        <UButton v-if="loggedIn" :to="urlFor('whatsapp.index')" :label="t('nav.openPanel')" />
        <UButton v-else :to="urlFor('session.create')" :label="t('nav.signIn')" />
      </template>
    </UHeader>

    <UMain>
      <slot />
    </UMain>

    <UFooter>
      <template #left>
        <p class="text-sm text-muted">Tolkien · {{ new Date().getFullYear() }}</p>
      </template>
    </UFooter>
    <FlashMessages />
  </UApp>
</template>
