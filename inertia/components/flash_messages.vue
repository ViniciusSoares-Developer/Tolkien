<script setup lang="ts">
/**
 * Mostra as mensagens de flash do servidor (session.flash success/error)
 * como toasts do Nuxt UI.
 */
import { watch } from 'vue'
import { usePage } from '@inertiajs/vue3'
import { useToast } from '@nuxt/ui/composables'

const page = usePage()
const toast = useToast()

watch(
  () => page.flash,
  (flash) => {
    if (flash?.success) {
      toast.add({ title: flash.success, color: 'success', icon: 'i-lucide-circle-check' })
    }
    if (flash?.error) {
      toast.add({ title: flash.error, color: 'error', icon: 'i-lucide-circle-alert' })
    }
  },
  { immediate: true }
)
</script>

<template>
  <span hidden />
</template>
