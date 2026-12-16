<script setup lang="ts">
/** Code block with a label and a copy button. */
import { ref } from 'vue'
import { t } from '~/i18n'

const props = withDefaults(defineProps<{ code: string; label?: string }>(), { label: undefined })
const copied = ref(false)

async function copy() {
  await navigator.clipboard.writeText(props.code)
  copied.value = true
  setTimeout(() => (copied.value = false), 1500)
}
</script>

<template>
  <div class="group relative overflow-hidden rounded-lg bg-neutral-950 ring-1 ring-neutral-800">
    <div
      v-if="label"
      class="flex items-center justify-between border-b border-neutral-800 px-3 py-1.5 text-xs text-neutral-400"
    >
      <span>{{ label }}</span>
    </div>
    <UButton
      :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
      :color="copied ? 'success' : 'neutral'"
      variant="ghost"
      size="xs"
      class="absolute top-1 right-1 text-neutral-400 hover:text-white"
      :aria-label="copied ? t('common.copied') : t('common.copy')"
      @click="copy"
    />
    <pre
      class="max-h-[28rem] overflow-auto p-4 font-mono text-xs leading-relaxed text-neutral-100"
    ><code>{{ code }}</code></pre>
  </div>
</template>
