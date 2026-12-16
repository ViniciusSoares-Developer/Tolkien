import { onBeforeUnmount, onMounted, watch, type Ref } from 'vue'
import { router } from '@inertiajs/vue3'
import { Transmit } from '@adonisjs/transmit-client'

/**
 * Cliente SSE (Transmit) compartilhado pelas telas do WhatsApp.
 * As assinaturas são POST protegidos por CSRF: o token vem do cookie XSRF-TOKEN.
 */
let client: Transmit | undefined

function xsrfToken() {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/)
  return match ? decodeURIComponent(match[1]) : ''
}

function getClient() {
  client ??= new Transmit({
    baseUrl: window.location.origin,
    beforeSubscribe: (request) => request.headers.set('X-XSRF-TOKEN', xsrfToken()),
    beforeUnsubscribe: (request) => request.headers.set('X-XSRF-TOKEN', xsrfToken()),
  })
  return client
}

/** Mesma regra do servidor: canal só aceita letras, números e "/". */
export const channelId = (value: string) => value.replace(/[^a-zA-Z0-9]/g, '_')

export const channels = {
  connections: () => 'whatsapp',
  session: (key: string) => `whatsapp/${channelId(key)}`,
  chat: (key: string, chatJid: string) => `whatsapp/${channelId(key)}/chats/${channelId(chatJid)}`,
  calls: () => 'calls',
}

/**
 * Cache das páginas pré-carregadas (prefetch): cada link marca a página com
 * a tag do canal que a atualiza. Quando chega um evento no canal, a tag é
 * invalidada e o próximo clique busca a versão nova.
 */
export const cacheTags = {
  session: (key: string) => [channels.session(key)],
  chat: (key: string, chatJid: string) => [channels.session(key), channels.chat(key, chatJid)],
}

function flushCache(channel: string) {
  // Conexões mudaram: qualquer página pode mostrar o status antigo.
  if (channel === channels.connections()) router.flushAll()
  else router.flushByCacheTags(channel)
}

export type RealtimeEvent =
  | { type: 'connections' }
  | { type: 'status'; status: string }
  | { type: 'qr'; qr: string }
  | { type: 'chats' }
  | { type: 'messages' }
  | { type: 'calls' }

type ReloadOptions = NonNullable<Parameters<typeof router.reload>[0]>
const reloading = new Map<string, { again?: ReloadOptions }>()

/**
 * `router.reload` sem sobreposição: com uma recarga em andamento, guarda só
 * o último pedido e o faz quando ela termina. O Inertia cancela a recarga
 * anterior no navegador, mas a consulta continua rodando no servidor;
 * durante a importação do histórico isso enchia o pool do banco.
 */
export function reloadOnce(options: ReloadOptions) {
  const id = [...(options.only ?? [])].sort().join(',')
  const running = reloading.get(id)
  if (running) {
    running.again = options
    return
  }
  const state: { again?: ReloadOptions } = {}
  reloading.set(id, state)
  router.reload({
    ...options,
    onFinish: (visit) => {
      options.onFinish?.(visit)
      reloading.delete(id)
      if (state.again) reloadOnce(state.again)
    },
  })
}

/**
 * Assina um canal enquanto o componente estiver montado. Aceita um Ref
 * para trocar de canal quando a página muda (ex.: abrir outro chat).
 */
export function useRealtime(
  channel: string | Ref<string>,
  handler: (event: RealtimeEvent) => void
) {
  let unsubscribe: (() => Promise<void>) | undefined

  async function subscribe(name: string) {
    await unsubscribe?.()
    const subscription = getClient().subscription(name)
    const stop = subscription.onMessage<RealtimeEvent>((event) => {
      if (event.type !== 'qr') flushCache(name)
      handler(event)
    })
    try {
      await subscription.create()
    } catch {
      // Sem SSE a tela continua funcionando (só sem atualização automática).
    }
    unsubscribe = async () => {
      stop()
      if (subscription.handlerCount === 0) await subscription.delete().catch(() => {})
    }
  }

  onMounted(() => {
    if (typeof channel === 'string') {
      void subscribe(channel)
    } else {
      watch(channel, (name) => void subscribe(name), { immediate: true })
    }
  })
  onBeforeUnmount(() => void unsubscribe?.())
}

/**
 * Assina um canal fora de um componente (ex.: a store das ligações, que vive
 * enquanto a aba estiver aberta). Devolve a função que cancela.
 */
export function listen(channel: string, handler: (event: RealtimeEvent) => void) {
  const subscription = getClient().subscription(channel)
  const stop = subscription.onMessage<RealtimeEvent>(handler)
  subscription.create().catch(() => {})
  return () => {
    stop()
    if (subscription.handlerCount === 0) subscription.delete().catch(() => {})
  }
}
