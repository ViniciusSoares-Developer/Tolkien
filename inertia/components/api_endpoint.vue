<script setup lang="ts">
/** One documented endpoint: description, parameters, examples and response. */
import { computed, ref } from 'vue'
import CodeBlock from '~/components/code_block.vue'
import ApiFields from '~/components/api_fields.vue'
import { t } from '~/i18n'
import { curlExample, fetchExample, type Endpoint } from '~/lib/api_docs'

const props = defineProps<{ endpoint: Endpoint; baseUrl: string }>()

const METHOD_COLORS = {
  GET: 'info',
  POST: 'primary',
  PUT: 'warning',
  PATCH: 'warning',
  DELETE: 'error',
} as const

const variantType = ref(props.endpoint.variants?.[0]?.type)
const variant = computed(() => props.endpoint.variants?.find((v) => v.type === variantType.value))
const example = computed(() => variant.value?.example ?? props.endpoint.example)

const language = ref('curl')
const languages = [
  { label: 'cURL', value: 'curl', icon: 'i-lucide-terminal' },
  { label: 'JavaScript', value: 'js', icon: 'i-lucide-braces' },
]
const code = computed(() =>
  language.value === 'curl'
    ? curlExample(props.baseUrl, props.endpoint, example.value)
    : fetchExample(props.baseUrl, props.endpoint, example.value)
)

const response = computed(() => {
  const r = props.endpoint.response
  if (r.body === undefined) return null
  if (variant.value && r.status === 201) {
    const body = structuredClone(r.body) as { data: Record<string, unknown> }
    body.data.type = variant.value.type
    return JSON.stringify(body, null, 2)
  }
  return JSON.stringify(r.body, null, 2)
})

const variantTabs = computed(
  () => props.endpoint.variants?.map((v) => ({ label: v.title, value: v.type })) ?? []
)
</script>

<template>
  <UCard :id="endpoint.id" class="scroll-mt-20" :ui="{ header: 'space-y-2' }">
    <template #header>
      <div class="flex flex-wrap items-center gap-2">
        <UBadge
          :label="endpoint.method"
          :color="METHOD_COLORS[endpoint.method]"
          variant="solid"
          class="font-mono"
        />
        <code class="font-mono text-sm font-medium break-all text-highlighted">
          {{ endpoint.path }}
        </code>
      </div>
      <h3 class="text-base font-semibold text-highlighted">{{ endpoint.title }}</h3>
      <p class="text-sm text-muted">{{ endpoint.description }}</p>
    </template>

    <div class="space-y-6">
      <ApiFields
        v-if="endpoint.pathParams"
        :title="t('apiDocs.endpoint.pathParams')"
        :fields="endpoint.pathParams"
      />
      <ApiFields
        v-if="endpoint.query"
        :title="t('apiDocs.endpoint.query')"
        :fields="endpoint.query"
      />
      <ApiFields v-if="endpoint.body" :title="t('apiDocs.endpoint.body')" :fields="endpoint.body" />

      <!-- Tipos de mensagem -->
      <div v-if="endpoint.variants" class="space-y-4">
        <h4 class="text-xs font-medium tracking-wide text-muted uppercase">
          {{ t('apiDocs.endpoint.messageTypes', { field: 'type' }) }}
        </h4>
        <div class="flex flex-wrap gap-1.5">
          <UButton
            v-for="tab in variantTabs"
            :key="tab.value"
            :label="tab.label"
            size="sm"
            :color="variantType === tab.value ? 'primary' : 'neutral'"
            :variant="variantType === tab.value ? 'solid' : 'outline'"
            @click="variantType = tab.value"
          />
        </div>
        <div v-if="variant" class="space-y-4 rounded-lg bg-elevated/40 p-4 ring-1 ring-default">
          <div class="flex flex-wrap items-center gap-2">
            <UBadge
              :label="`type: ${variant.type}`"
              color="neutral"
              variant="subtle"
              class="font-mono"
            />
            <span class="text-sm text-muted">{{ variant.description }}</span>
          </div>
          <ApiFields :title="t('apiDocs.endpoint.fields')" :fields="variant.fields" />
        </div>
      </div>

      <!-- Exemplo -->
      <div class="grid gap-4 xl:grid-cols-2">
        <div class="min-w-0 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <h4 class="text-xs font-medium tracking-wide text-muted uppercase">
              {{ t('apiDocs.endpoint.example') }}
            </h4>
            <UTabs
              v-model="language"
              :items="languages"
              :content="false"
              size="xs"
              variant="pill"
              color="neutral"
            />
          </div>
          <CodeBlock :code="code" />
        </div>
        <div class="min-w-0 space-y-2">
          <div class="flex h-7 items-center gap-2">
            <h4 class="text-xs font-medium tracking-wide text-muted uppercase">
              {{ t('apiDocs.endpoint.response') }}
            </h4>
            <UBadge
              :label="String(endpoint.response.status)"
              :color="endpoint.response.status < 300 ? 'success' : 'error'"
              variant="subtle"
              size="sm"
              class="font-mono"
            />
          </div>
          <CodeBlock v-if="response" :code="response" />
          <p v-if="endpoint.response.note" class="text-sm text-muted">
            {{ endpoint.response.note }}
          </p>
        </div>
      </div>

      <ul v-if="endpoint.notes" class="space-y-1.5 text-sm text-muted">
        <li v-for="note in endpoint.notes" :key="note" class="flex gap-2">
          <UIcon name="i-lucide-info" class="mt-0.5 size-4 shrink-0 text-primary" />
          <span>{{ note }}</span>
        </li>
      </ul>
    </div>
  </UCard>
</template>
