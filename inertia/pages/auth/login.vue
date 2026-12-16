<script setup lang="ts">
import { Head, useForm } from '@inertiajs/vue3'
import { urlFor } from '~/client'
import AuthLayout from '~/layouts/auth.vue'
import { t } from '~/i18n'

defineOptions({ layout: AuthLayout })

const form = useForm({ accessKey: '' })

function submit() {
  form.post(urlFor('session.store'), { onFinish: () => form.reset('accessKey') })
}
</script>

<template>
  <Head :title="t('auth.signIn')" />
  <div class="space-y-8">
    <div class="space-y-2">
      <h1 class="text-2xl font-semibold tracking-tight text-highlighted">{{ t('auth.signIn') }}</h1>
      <p class="text-sm text-muted">{{ t('auth.intro') }}</p>
    </div>

    <form class="space-y-5" @submit.prevent="submit">
      <UFormField
        :label="t('auth.accessKey')"
        name="accessKey"
        :error="form.errors.accessKey"
        :help="t('auth.accessKeyHelp')"
      >
        <UInput
          v-model="form.accessKey"
          type="password"
          icon="i-lucide-key-round"
          placeholder="••••••••••••"
          autocomplete="current-password"
          autofocus
          size="lg"
          class="w-full"
        />
      </UFormField>

      <UButton
        type="submit"
        :label="t('auth.signIn')"
        size="lg"
        block
        :loading="form.processing"
        :disabled="!form.accessKey"
      />
    </form>
  </div>
</template>
