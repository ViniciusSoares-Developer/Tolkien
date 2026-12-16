<script setup lang="ts">
/** Parameter table of an endpoint. */
import { t } from '~/i18n'
import type { Field } from '~/lib/api_docs'

defineProps<{ title: string; fields: Field[] }>()
</script>

<template>
  <div class="space-y-2">
    <h4 class="text-xs font-medium tracking-wide text-muted uppercase">{{ title }}</h4>
    <div class="overflow-hidden rounded-lg ring-1 ring-default">
      <table class="w-full text-sm">
        <tbody class="divide-y divide-default">
          <tr v-for="f in fields" :key="f.name" class="align-top">
            <td class="w-1/3 px-3 py-2">
              <div class="flex flex-wrap items-center gap-1.5">
                <code class="font-mono text-[13px] font-medium text-highlighted">{{ f.name }}</code>
                <UBadge
                  v-if="f.required"
                  :label="t('apiDocs.endpoint.required')"
                  color="error"
                  variant="soft"
                  size="sm"
                />
              </div>
              <span class="font-mono text-xs text-muted">{{ f.type }}</span>
            </td>
            <td class="px-3 py-2 text-muted">{{ f.description }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
