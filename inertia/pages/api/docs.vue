<script setup lang="ts">
import { computed } from 'vue'
import AppPage from '~/components/app_page.vue'
import ApiEndpoint from '~/components/api_endpoint.vue'
import CodeBlock from '~/components/code_block.vue'
import AppLayout from '~/layouts/app.vue'
import {
  EXAMPLE_KEY,
  callSocketAuthExample,
  callSocketCloseCodes,
  callSocketControl,
  callSocketNodeExample,
  errorCodes,
  pubsubCliExample,
  pubsubEnvelopeExample,
  pubsubEvents,
  pubsubNodeExample,
  sections,
} from '~/lib/api_docs'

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

const quickStart = computed(() =>
  [
    `export API_KEY="sua-chave"`,
    ``,
    `# 1. Crie a conexão (devolve a key e o QR code)`,
    `curl -X POST "${props.baseUrl}/connections" \\`,
    `  -H "Authorization: Bearer $API_KEY"`,
    ``,
    `# 2. Mostre o QR para escanear no celular`,
    `#    ${props.baseUrl}/connections/{key}/qr?format=png`,
    ``,
    `# 3. Quando o status for "open", envie uma mensagem`,
    `curl -X POST "${props.baseUrl}/connections/${EXAMPLE_KEY}/messages" \\`,
    `  -H "Authorization: Bearer $API_KEY" \\`,
    `  -H "Content-Type: application/json" \\`,
    `  -d '{ "type": "text", "to": "5511988887777", "text": "Olá!" }'`,
  ].join('\n')
)

const errorExample = JSON.stringify(
  {
    error: {
      code: 'validation_error',
      message: 'Dados inválidos',
      details: [{ field: 'to', rule: 'required', message: 'The to field must be defined' }],
    },
  },
  null,
  2
)
</script>

<template>
  <AppPage title="API REST">
    <div class="mx-auto flex max-w-7xl gap-8">
      <!-- Índice -->
      <nav
        class="sticky top-0 hidden max-h-[calc(100vh-6rem)] w-60 shrink-0 self-start overflow-y-auto lg:block"
      >
        <ul class="space-y-5 text-sm">
          <li>
            <a href="#inicio" class="font-medium text-highlighted hover:text-primary">Começando</a>
            <ul class="mt-2 space-y-1.5 border-s border-default ps-3 text-muted">
              <li><a href="#autenticacao" class="hover:text-highlighted">Autenticação</a></li>
              <li><a href="#erros" class="hover:text-highlighted">Erros</a></li>
            </ul>
          </li>
          <li>
            <a href="#tempo-real" class="font-medium text-highlighted hover:text-primary">
              Tempo real (Pub/Sub)
            </a>
          </li>
          <li v-for="section in sections" :key="section.id">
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
              WebSocket das ligações
            </a>
          </li>
        </ul>
      </nav>

      <div class="min-w-0 flex-1 space-y-12 pb-16">
        <!-- Introdução -->
        <section id="inicio" class="scroll-mt-20 space-y-6">
          <div class="space-y-2">
            <h1 class="text-2xl font-semibold text-highlighted">API do WhatsApp</h1>
            <p class="max-w-3xl text-muted">
              Crie conexões, envie todos os tipos de mensagem e leia chats e mensagens por HTTP. As
              requisições e respostas são JSON (mídias também podem subir em multipart/form-data).
            </p>
          </div>

          <UAlert
            v-if="!configured"
            color="warning"
            variant="subtle"
            icon="i-lucide-triangle-alert"
            title="A API está desligada"
            description="Defina API_KEY no .env e reinicie o servidor. Até lá, toda requisição recebe 503 api_disabled."
          />

          <div class="grid gap-4 md:grid-cols-2">
            <UCard>
              <p class="text-xs font-medium tracking-wide text-muted uppercase">URL base</p>
              <div class="mt-2 flex items-center gap-2">
                <code class="min-w-0 flex-1 truncate font-mono text-sm text-highlighted">{{
                  baseUrl
                }}</code>
                <UBadge
                  :label="configured ? 'Ativa' : 'Desligada'"
                  :color="configured ? 'success' : 'warning'"
                  variant="subtle"
                />
              </div>
            </UCard>
            <UCard>
              <p class="text-xs font-medium tracking-wide text-muted uppercase">Versão</p>
              <p class="mt-2 text-sm text-highlighted">v1 · todas as datas em ISO 8601 (UTC)</p>
            </UCard>
          </div>

          <CodeBlock :code="quickStart" label="Início rápido" />
        </section>

        <!-- Autenticação -->
        <section id="autenticacao" class="scroll-mt-20 space-y-4">
          <h2 class="flex items-center gap-2 text-xl font-semibold text-highlighted">
            <UIcon name="i-lucide-key-round" class="size-5 text-primary" /> Autenticação
          </h2>
          <p class="max-w-3xl text-muted">
            Envie a chave definida em <code class="font-mono text-highlighted">API_KEY</code> no
            <code class="font-mono text-highlighted">.env</code> em todas as requisições, de uma das
            formas abaixo. Ela dá acesso total à API: guarde no servidor, nunca no navegador ou no
            app do cliente.
          </p>
          <div class="grid gap-4 md:grid-cols-2">
            <CodeBlock code="Authorization: Bearer <API_KEY>" label="Cabeçalho (recomendado)" />
            <CodeBlock code="X-Api-Key: <API_KEY>" label="Alternativa" />
          </div>
        </section>

        <!-- Erros -->
        <section id="erros" class="scroll-mt-20 space-y-4">
          <h2 class="flex items-center gap-2 text-xl font-semibold text-highlighted">
            <UIcon name="i-lucide-circle-alert" class="size-5 text-primary" /> Erros
          </h2>
          <p class="max-w-3xl text-muted">
            Toda falha responde com o status HTTP adequado e o mesmo formato. Use o
            <code class="font-mono text-highlighted">code</code> para tratar o erro; a
            <code class="font-mono text-highlighted">message</code> é para pessoas.
          </p>
          <div class="grid gap-4 xl:grid-cols-2">
            <CodeBlock :code="errorExample" label="Exemplo: 422" />
            <div class="overflow-hidden rounded-lg ring-1 ring-default">
              <table class="w-full text-sm">
                <thead class="bg-elevated/60 text-left text-xs text-muted">
                  <tr>
                    <th class="px-3 py-2 font-medium">code</th>
                    <th class="px-3 py-2 font-medium">HTTP</th>
                    <th class="px-3 py-2 font-medium">Quando</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-default">
                  <tr v-for="e in errorCodes" :key="e.code">
                    <td class="px-3 py-1.5 font-mono text-xs text-highlighted">{{ e.code }}</td>
                    <td class="px-3 py-1.5 font-mono text-xs">{{ e.status }}</td>
                    <td class="px-3 py-1.5 text-muted">{{ e.description }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <!-- Tempo real -->
        <section id="tempo-real" class="scroll-mt-20 space-y-4">
          <h2 class="flex items-center gap-2 text-xl font-semibold text-highlighted">
            <UIcon name="i-lucide-radio-tower" class="size-5 text-primary" /> Tempo real (Redis
            Pub/Sub)
          </h2>
          <p class="max-w-3xl text-muted">
            Tudo o que acontece no WhatsApp é publicado no Redis do servidor assim que é salvo, para
            outros sistemas reagirem na hora sem consultar a API. Inscreva-se no mesmo Redis (<code
              class="font-mono text-highlighted"
              >REDIS_HOST</code
            >/<code class="font-mono text-highlighted">REDIS_PORT</code>). O Pub/Sub não guarda
            nada: só recebe quem estiver inscrito no momento; para o que passou, use a API.
          </p>

          <UAlert
            v-if="!pubsub.enabled"
            color="warning"
            variant="subtle"
            icon="i-lucide-triangle-alert"
            title="Pub/Sub desligado"
            description="Defina WHATSAPP_PUBSUB_ENABLED=true no .env e reinicie o servidor."
          />

          <div class="overflow-hidden rounded-lg ring-1 ring-default">
            <table class="w-full text-sm">
              <thead class="bg-elevated/60 text-left text-xs text-muted">
                <tr>
                  <th class="px-3 py-2 font-medium">Canal</th>
                  <th class="px-3 py-2 font-medium">O que recebe</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-default">
                <tr>
                  <td class="px-3 py-1.5 font-mono text-xs text-highlighted">
                    {{ pubsub.prefix }}:events
                  </td>
                  <td class="px-3 py-1.5 text-muted">Todos os eventos de todas as conexões.</td>
                </tr>
                <tr>
                  <td class="px-3 py-1.5 font-mono text-xs text-highlighted">
                    {{ pubsub.prefix }}:&lt;key&gt;:&lt;evento&gt;
                  </td>
                  <td class="px-3 py-1.5 text-muted">
                    Um evento de uma conexão. Use PSUBSCRIBE com
                    <code class="font-mono">*</code> no lugar da key ou do evento.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="grid gap-4 xl:grid-cols-2">
            <CodeBlock :code="pubsubEnvelopeExample" label="Formato de toda mensagem" />
            <div class="space-y-4">
              <CodeBlock :code="pubsubCliExample(pubsub.prefix)" label="redis-cli" />
              <CodeBlock :code="pubsubNodeExample(pubsub.prefix)" label="Node.js (ioredis)" />
            </div>
          </div>

          <div
            v-for="group in pubsubEvents"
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
          v-for="section in sections"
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

        <!-- WebSocket das ligações -->
        <section id="ligacoes-ws" class="scroll-mt-20 space-y-4">
          <h2 class="flex items-center gap-2 text-xl font-semibold text-highlighted">
            <UIcon name="i-lucide-audio-lines" class="size-5 text-primary" /> WebSocket das ligações
          </h2>
          <p class="max-w-3xl text-muted">
            O áudio e o vídeo de uma chamada passam por um WebSocket em
            <code class="font-mono text-highlighted">/api/v1/calls/ws</code>. Ligue ou atenda pelas
            rotas de ligação e abra o <code class="font-mono text-highlighted">socketUrl</code>
            devolvido. É o servidor quem fala com o WhatsApp: o seu sistema só manda e recebe a
            mídia. Um cliente por chamada; se ninguém estiver ligado por 20 s, a chamada é
            encerrada.
          </p>

          <div class="grid gap-4 xl:grid-cols-2">
            <CodeBlock :code="callSocketAuthExample(baseUrl)" label="Conectar" />
            <div class="overflow-hidden rounded-lg ring-1 ring-default">
              <table class="w-full text-sm">
                <thead class="bg-elevated/60 text-left text-xs text-muted">
                  <tr>
                    <th class="px-3 py-2 font-medium">Mensagem binária</th>
                    <th class="px-3 py-2 font-medium">Formato</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-default align-top">
                  <tr>
                    <td class="px-3 py-2 font-mono text-xs whitespace-nowrap text-highlighted">
                      Áudio (byte 0 = 1)
                    </td>
                    <td class="px-3 py-2 text-muted">
                      Bytes 1–1920: 960 amostras PCM s16le, mono, 16 kHz (60 ms). Nos dois sentidos.
                      Envie um quadro a cada 60 ms; tamanhos diferentes são ignorados.
                    </td>
                  </tr>
                  <tr>
                    <td class="px-3 py-2 font-mono text-xs whitespace-nowrap text-highlighted">
                      Vídeo (byte 0 = 2)
                    </td>
                    <td class="px-3 py-2 text-muted">
                      Byte 1: flags (bit 0 = keyframe). Bytes 2–5: timestamp 90 kHz (uint32 big
                      endian). Byte 6: rotação em quartos de volta (0–3). Bytes 7…: uma imagem H.264
                      Constrained Baseline em Annex-B, 15 fps.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="overflow-hidden rounded-lg ring-1 ring-default">
            <p class="bg-elevated/60 px-3 py-2 text-xs font-medium text-highlighted">
              Mensagens de texto (JSON de controle)
            </p>
            <table class="w-full text-sm">
              <tbody class="divide-y divide-default">
                <tr v-for="m in callSocketControl" :key="m.message" class="align-top">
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
            <CodeBlock :code="callSocketNodeExample(baseUrl)" label="Node.js (ws)" />
            <div class="self-start overflow-hidden rounded-lg ring-1 ring-default">
              <table class="w-full text-sm">
                <thead class="bg-elevated/60 text-left text-xs text-muted">
                  <tr>
                    <th class="px-3 py-2 font-medium">Fechamento</th>
                    <th class="px-3 py-2 font-medium">Quando</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-default">
                  <tr v-for="c in callSocketCloseCodes" :key="c.code">
                    <td class="px-3 py-1.5 font-mono text-xs text-highlighted">{{ c.code }}</td>
                    <td class="px-3 py-1.5 text-muted">{{ c.description }}</td>
                  </tr>
                  <tr>
                    <td class="px-3 py-1.5 font-mono text-xs text-highlighted">HTTP 4xx</td>
                    <td class="px-3 py-1.5 text-muted">
                      Recusado antes de abrir (chave inválida, chamada inexistente), com o corpo de
                      erro da API.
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
