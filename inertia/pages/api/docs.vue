<script setup lang="ts">
import { computed } from 'vue'
import AppPage from '~/components/app_page.vue'
import ApiEndpoint from '~/components/api_endpoint.vue'
import CodeBlock from '~/components/code_block.vue'
import RichText from '~/components/rich_text.vue'
import AppLayout from '~/layouts/app.vue'
import { t } from '~/i18n'
import { EXAMPLE_KEY, apiDocs } from '~/lib/api_docs'

defineOptions({ layout: AppLayout })

const props = defineProps<{
  baseUrl: string
  configured: boolean
  pubsub: { enabled: boolean; prefix: string }
}>()

const METHOD_TEXT = {
  GET: 'text-info',
  POST: 'text-primary',
  PUT: 'text-warning',
  PATCH: 'text-warning',
  DELETE: 'text-error',
} as const

/** Content in the current language (switches with the locale). */
const docs = computed(() => apiDocs())

const quickStart = computed(() =>
  [
    `export API_KEY="${t('apiDocs.intro.quickStartKey')}"`,
    ``,
    t('apiDocs.intro.quickStartCreate'),
    `curl -X POST "${props.baseUrl}/connections" \\`,
    `  -H "Authorization: Bearer $API_KEY"`,
    ``,
    t('apiDocs.intro.quickStartQr'),
    `#    ${props.baseUrl}/connections/{key}/qr?format=png`,
    ``,
    t('apiDocs.intro.quickStartSend'),
    `curl -X POST "${props.baseUrl}/connections/${EXAMPLE_KEY}/messages" \\`,
    `  -H "Authorization: Bearer $API_KEY" \\`,
    `  -H "Content-Type: application/json" \\`,
    `  -d '{ "type": "text", "to": "5511988887777", "text": "${t('apiDocs.intro.quickStartText')}" }'`,
  ].join('\n')
)

const errorExample = computed(() =>
  JSON.stringify(
    {
      error: {
        code: 'validation_error',
        message: t('apiDocs.errors.exampleMessage'),
        details: [{ field: 'to', rule: 'required', message: 'The to field must be defined' }],
      },
    },
    null,
    2
  )
)
</script>

<template>
  <AppPage :title="t('apiDocs.title')">
    <div class="mx-auto flex max-w-7xl gap-8">
      <!-- Table of contents -->
      <nav
        class="sticky top-0 hidden max-h-[calc(100vh-6rem)] w-60 shrink-0 self-start overflow-y-auto lg:block"
      >
        <ul class="space-y-5 text-sm">
          <li>
            <a href="#inicio" class="font-medium text-highlighted hover:text-primary">{{
              t('apiDocs.nav.gettingStarted')
            }}</a>
            <ul class="mt-2 space-y-1.5 border-s border-default ps-3 text-muted">
              <li>
                <a href="#autenticacao" class="hover:text-highlighted">{{
                  t('apiDocs.nav.auth')
                }}</a>
              </li>
              <li>
                <a href="#erros" class="hover:text-highlighted">{{ t('apiDocs.nav.errors') }}</a>
              </li>
            </ul>
          </li>
          <li>
            <a href="#tempo-real" class="font-medium text-highlighted hover:text-primary">
              {{ t('apiDocs.nav.realtime') }}
            </a>
          </li>
          <li v-for="section in docs.sections" :key="section.id">
            <a :href="`#${section.id}`" class="font-medium text-highlighted hover:text-primary">
              {{ section.title }}
            </a>
            <ul class="mt-2 space-y-1.5 border-s border-default ps-3">
              <li v-for="e in section.endpoints" :key="e.id">
                <a
                  :href="`#${e.id}`"
                  class="flex items-center gap-2 text-muted hover:text-highlighted"
                >
                  <span
                    class="w-12 shrink-0 font-mono text-[10px] font-semibold"
                    :class="METHOD_TEXT[e.method]"
                  >
                    {{ e.method }}
                  </span>
                  <span class="truncate">{{ e.title }}</span>
                </a>
              </li>
            </ul>
          </li>
          <li>
            <a href="#ligacoes-ws" class="font-medium text-highlighted hover:text-primary">
              {{ t('apiDocs.nav.callSocket') }}
            </a>
          </li>
        </ul>
      </nav>

      <div class="min-w-0 flex-1 space-y-12 pb-16">
        <!-- Introduction -->
        <section id="inicio" class="scroll-mt-20 space-y-6">
          <div class="space-y-2">
            <h1 class="text-2xl font-semibold text-highlighted">
              {{ t('apiDocs.intro.title') }}
            </h1>
            <p class="max-w-3xl text-muted">{{ t('apiDocs.intro.description') }}</p>
          </div>

          <UAlert
            v-if="!configured"
            color="warning"
            variant="subtle"
            icon="i-lucide-triangle-alert"
            :title="t('apiDocs.intro.disabledTitle')"
            :description="t('apiDocs.intro.disabledDescription')"
          />

          <div class="grid gap-4 md:grid-cols-2">
            <UCard>
              <p class="text-xs font-medium tracking-wide text-muted uppercase">
                {{ t('apiDocs.intro.baseUrl') }}
              </p>
              <div class="mt-2 flex items-center gap-2">
                <code class="min-w-0 flex-1 truncate font-mono text-sm text-highlighted">{{
                  baseUrl
                }}</code>
                <UBadge
                  :label="configured ? t('apiDocs.intro.active') : t('apiDocs.intro.off')"
                  :color="configured ? 'success' : 'warning'"
                  variant="subtle"
                />
              </div>
            </UCard>
            <UCard>
              <p class="text-xs font-medium tracking-wide text-muted uppercase">
                {{ t('apiDocs.intro.version') }}
              </p>
              <p class="mt-2 text-sm text-highlighted">
                {{ t('apiDocs.intro.versionDescription') }}
              </p>
            </UCard>
          </div>

          <CodeBlock :code="quickStart" :label="t('apiDocs.intro.quickStart')" />
        </section>

        <!-- Authentication -->
        <section id="autenticacao" class="scroll-mt-20 space-y-4">
          <h2 class="flex items-center gap-2 text-xl font-semibold text-highlighted">
            <UIcon name="i-lucide-key-round" class="size-5 text-primary" />
            {{ t('apiDocs.nav.auth') }}
          </h2>
          <p class="max-w-3xl text-muted"><RichText :text="t('apiDocs.auth.description')" /></p>
          <div class="grid gap-4 md:grid-cols-2">
            <CodeBlock code="Authorization: Bearer <API_KEY>" :label="t('apiDocs.auth.header')" />
            <CodeBlock code="X-Api-Key: <API_KEY>" :label="t('apiDocs.auth.alternative')" />
          </div>
        </section>

        <!-- Errors -->
        <section id="erros" class="scroll-mt-20 space-y-4">
          <h2 class="flex items-center gap-2 text-xl font-semibold text-highlighted">
            <UIcon name="i-lucide-circle-alert" class="size-5 text-primary" />
            {{ t('apiDocs.nav.errors') }}
          </h2>
          <p class="max-w-3xl text-muted"><RichText :text="t('apiDocs.errors.description')" /></p>
          <div class="grid gap-4 xl:grid-cols-2">
            <CodeBlock :code="errorExample" :label="t('apiDocs.errors.example')" />
            <div class="overflow-hidden rounded-lg ring-1 ring-default">
              <table class="w-full text-sm">
                <thead class="bg-elevated/60 text-left text-xs text-muted">
                  <tr>
                    <th class="px-3 py-2 font-medium">code</th>
                    <th class="px-3 py-2 font-medium">HTTP</th>
                    <th class="px-3 py-2 font-medium">{{ t('apiDocs.errors.when') }}</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-default">
                  <tr v-for="e in docs.errorCodes" :key="e.code">
                    <td class="px-3 py-1.5 font-mono text-xs text-highlighted">{{ e.code }}</td>
                    <td class="px-3 py-1.5 font-mono text-xs">{{ e.status }}</td>
                    <td class="px-3 py-1.5 text-muted">{{ e.description }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <!-- Real time -->
        <section id="tempo-real" class="scroll-mt-20 space-y-4">
          <h2 class="flex items-center gap-2 text-xl font-semibold text-highlighted">
            <UIcon name="i-lucide-radio-tower" class="size-5 text-primary" />
            {{ t('apiDocs.realtime.title') }}
          </h2>
          <p class="max-w-3xl text-muted">
            <RichText :text="t('apiDocs.realtime.description')" />
          </p>

          <UAlert
            v-if="!pubsub.enabled"
            color="warning"
            variant="subtle"
            icon="i-lucide-triangle-alert"
            :title="t('apiDocs.realtime.disabledTitle')"
            :description="t('apiDocs.realtime.disabledDescription')"
          />

          <div class="overflow-hidden rounded-lg ring-1 ring-default">
            <table class="w-full text-sm">
              <thead class="bg-elevated/60 text-left text-xs text-muted">
                <tr>
                  <th class="px-3 py-2 font-medium">{{ t('apiDocs.realtime.channel') }}</th>
                  <th class="px-3 py-2 font-medium">{{ t('apiDocs.realtime.receives') }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-default">
                <tr>
                  <td class="px-3 py-1.5 font-mono text-xs text-highlighted">
                    {{ pubsub.prefix }}:events
                  </td>
                  <td class="px-3 py-1.5 text-muted">{{ t('apiDocs.realtime.allEvents') }}</td>
                </tr>
                <tr>
                  <td class="px-3 py-1.5 font-mono text-xs text-highlighted">
                    {{ pubsub.prefix }}:&lt;key&gt;:&lt;{{
                      t('apiDocs.realtime.eventPlaceholder')
                    }}&gt;
                  </td>
                  <td class="px-3 py-1.5 text-muted">
                    <RichText :text="t('apiDocs.realtime.oneEvent')" />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="grid gap-4 xl:grid-cols-2">
            <CodeBlock :code="docs.pubsubEnvelopeExample" :label="t('apiDocs.realtime.envelope')" />
            <div class="space-y-4">
              <CodeBlock :code="docs.pubsubCliExample(pubsub.prefix)" label="redis-cli" />
              <CodeBlock :code="docs.pubsubNodeExample(pubsub.prefix)" label="Node.js (ioredis)" />
            </div>
          </div>

          <div
            v-for="group in docs.pubsubEvents"
            :key="group.group"
            class="overflow-hidden rounded-lg ring-1 ring-default"
          >
            <p class="bg-elevated/60 px-3 py-2 text-xs font-medium text-highlighted">
              {{ group.group }}
            </p>
            <table class="w-full text-sm">
              <tbody class="divide-y divide-default">
                <tr v-for="e in group.events" :key="e.event" class="align-top">
                  <td class="w-56 px-3 py-2 font-mono text-xs whitespace-nowrap text-highlighted">
                    {{ e.event }}
                  </td>
                  <td class="px-3 py-2">
                    <p class="text-muted">{{ e.description }}</p>
                    <code class="mt-1 block font-mono text-xs break-all text-dimmed">{{
                      e.data
                    }}</code>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- Endpoints -->
        <section
          v-for="section in docs.sections"
          :id="section.id"
          :key="section.id"
          class="scroll-mt-20 space-y-4"
        >
          <div class="space-y-1">
            <h2 class="flex items-center gap-2 text-xl font-semibold text-highlighted">
              <UIcon :name="section.icon" class="size-5 text-primary" /> {{ section.title }}
            </h2>
            <p class="max-w-3xl text-muted">{{ section.description }}</p>
          </div>
          <ApiEndpoint
            v-for="endpoint in section.endpoints"
            :key="endpoint.id"
            :endpoint="endpoint"
            :base-url="baseUrl"
          />
        </section>

        <!-- Call WebSocket -->
        <section id="ligacoes-ws" class="scroll-mt-20 space-y-4">
          <h2 class="flex items-center gap-2 text-xl font-semibold text-highlighted">
            <UIcon name="i-lucide-audio-lines" class="size-5 text-primary" />
            {{ t('apiDocs.nav.callSocket') }}
          </h2>
          <p class="max-w-3xl text-muted">
            <RichText :text="t('apiDocs.callSocket.description')" />
          </p>

          <div class="grid gap-4 xl:grid-cols-2">
            <CodeBlock
              :code="docs.callSocketAuthExample(baseUrl)"
              :label="t('apiDocs.callSocket.connect')"
            />
            <div class="overflow-hidden rounded-lg ring-1 ring-default">
              <table class="w-full text-sm">
                <thead class="bg-elevated/60 text-left text-xs text-muted">
                  <tr>
                    <th class="px-3 py-2 font-medium">
                      {{ t('apiDocs.callSocket.binaryMessage') }}
                    </th>
                    <th class="px-3 py-2 font-medium">{{ t('apiDocs.callSocket.format') }}</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-default align-top">
                  <tr>
                    <td class="px-3 py-2 font-mono text-xs whitespace-nowrap text-highlighted">
                      {{ t('apiDocs.callSocket.audio') }}
                    </td>
                    <td class="px-3 py-2 text-muted">
                      {{ t('apiDocs.callSocket.audioFormat') }}
                    </td>
                  </tr>
                  <tr>
                    <td class="px-3 py-2 font-mono text-xs whitespace-nowrap text-highlighted">
                      {{ t('apiDocs.callSocket.video') }}
                    </td>
                    <td class="px-3 py-2 text-muted">
                      {{ t('apiDocs.callSocket.videoFormat') }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="overflow-hidden rounded-lg ring-1 ring-default">
            <p class="bg-elevated/60 px-3 py-2 text-xs font-medium text-highlighted">
              {{ t('apiDocs.callSocket.control') }}
            </p>
            <table class="w-full text-sm">
              <tbody class="divide-y divide-default">
                <tr v-for="m in docs.callSocketControl" :key="m.message" class="align-top">
                  <td class="w-36 px-3 py-2 text-xs whitespace-nowrap text-dimmed">
                    {{ m.direction }}
                  </td>
                  <td class="px-3 py-2">
                    <code class="block font-mono text-xs break-all text-highlighted">{{
                      m.message
                    }}</code>
                    <p class="mt-1 text-muted">{{ m.description }}</p>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="grid gap-4 xl:grid-cols-2">
            <CodeBlock :code="docs.callSocketNodeExample(baseUrl)" label="Node.js (ws)" />
            <div class="self-start overflow-hidden rounded-lg ring-1 ring-default">
              <table class="w-full text-sm">
                <thead class="bg-elevated/60 text-left text-xs text-muted">
                  <tr>
                    <th class="px-3 py-2 font-medium">{{ t('apiDocs.callSocket.closing') }}</th>
                    <th class="px-3 py-2 font-medium">{{ t('apiDocs.callSocket.when') }}</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-default">
                  <tr v-for="c in docs.callSocketCloseCodes" :key="c.code">
                    <td class="px-3 py-1.5 font-mono text-xs text-highlighted">{{ c.code }}</td>
                    <td class="px-3 py-1.5 text-muted">{{ c.description }}</td>
                  </tr>
                  <tr>
                    <td class="px-3 py-1.5 font-mono text-xs text-highlighted">HTTP 4xx</td>
                    <td class="px-3 py-1.5 text-muted">
                      {{ t('apiDocs.callSocket.refused') }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </div>
  </AppPage>
</template>
