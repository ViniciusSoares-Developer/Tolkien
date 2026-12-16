<script setup lang="ts">
/** Interface language picker: saves the choice in a cookie and reloads the page. */
import { computed } from 'vue'
import type { DropdownMenuItem } from '@nuxt/ui'
import { LOCALES, changeLocale, locale, t } from '~/i18n'

withDefaults(defineProps<{ size?: 'xs' | 'sm' | 'md' }>(), { size: 'md' })

const items = computed<DropdownMenuItem[]>(() =>
  LOCALES.map((l) => ({
    label: l.label,
    type: 'checkbox' as const,
    checked: l.code === locale.value,
    onSelect: () => {
      if (l.code !== locale.value) changeLocale(l.code)
    },
  }))
)
</script>

<template>
  <UDropdownMenu :items="items" :content="{ align: 'end' }">
    <UTooltip :text="t('common.language')">
      <UButton
        icon="i-lucide-languages"
        color="neutral"
        variant="ghost"
        :size="size"
        :aria-label="t('common.language')"
      />
    </UTooltip>
  </UDropdownMenu>
</template>
