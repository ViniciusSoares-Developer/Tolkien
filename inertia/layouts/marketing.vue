<script setup lang="ts">
import { computed } from 'vue'
import { usePage } from '@inertiajs/vue3'
import { urlFor } from '~/client'
import Logo from '~/components/logo.vue'
import FlashMessages from '~/components/flash_messages.vue'

const page = usePage()
const loggedIn = computed(() => !!page.props.user)
</script>

<template>
  <UApp>
    <UHeader :toggle="false">
      <template #title>
        <Logo />
      </template>
      <template #right>
        <UColorModeButton />
        <UButton v-if="loggedIn" :to="urlFor('whatsapp.index')" label="Abrir painel" />
        <UButton v-else :to="urlFor('session.create')" label="Entrar" />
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
