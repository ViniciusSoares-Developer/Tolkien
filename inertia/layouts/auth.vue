<script setup lang="ts">
import Logo from '~/components/logo.vue'
import FlashMessages from '~/components/flash_messages.vue'
import LocaleSelect from '~/components/locale_select.vue'
import { t, uiLocale } from '~/i18n'
</script>

<template>
  <UApp :toaster="{ position: 'top-center' }" :locale="uiLocale">
    <div class="relative grid min-h-svh lg:grid-cols-2">
      <div class="absolute top-4 right-4 z-10 flex items-center gap-1">
        <LocaleSelect />
        <UColorModeButton />
      </div>

      <!-- Formulário -->
      <div class="flex flex-col p-6 sm:p-10">
        <ULink to="/" class="self-start">
          <Logo />
        </ULink>
        <div class="flex flex-1 items-center justify-center py-10">
          <div class="w-full max-w-sm">
            <slot />
          </div>
        </div>
      </div>

      <!-- Painel da marca -->
      <aside
        class="relative hidden overflow-hidden bg-primary lg:flex lg:flex-col lg:justify-end lg:p-12"
      >
        <div
          class="pointer-events-none absolute inset-0 opacity-25"
          style="
            background-image:
              radial-gradient(circle at 20% 20%, white 0, transparent 40%),
              radial-gradient(circle at 80% 60%, white 0, transparent 35%);
          "
        />
        <div class="relative max-w-md text-white">
          <UIcon name="i-lucide-messages-square" class="mb-6 size-10 opacity-90" />
          <p class="text-2xl font-semibold leading-snug">
            {{ t('auth.brandTitle') }}
          </p>
          <p class="mt-3 text-white/75">
            {{ t('auth.brandDescription') }}
          </p>
        </div>
      </aside>
    </div>
    <FlashMessages />
  </UApp>
</template>
