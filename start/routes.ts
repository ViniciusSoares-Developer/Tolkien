/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

import { middleware } from '#start/kernel'
import { controllers } from '#generated/controllers'
import router from '@adonisjs/core/services/router'

const WhatsappCallsController = () => import('#controllers/whatsapp_calls_controller')
const LogsController = () => import('#controllers/logs_controller')
const DashboardController = () => import('#controllers/dashboard_controller')
const ApiCallsController = () => import('#controllers/api_calls_controller')
const LocaleController = () => import('#controllers/locale_controller')

router.on('/').renderInertia('home', {}).as('home')

// Idioma da interface (cookie), disponível com ou sem login
router.post('/locale', [LocaleController, 'update']).as('locale.update')

router
  .group(() => {
    router.get('login', [controllers.Session, 'create'])
    router.post('login', [controllers.Session, 'store'])
  })
  .use(middleware.guest())

router
  .group(() => {
    router.get('/dashboard', [DashboardController, 'show']).as('dashboard')
    router.get('/api-docs', [controllers.ApiDocs, 'show']).as('api.docs')

    // Log geral (MongoDB)
    router.get('/logs', [LogsController, 'index']).as('logs.index')
    router.get('/logs/data', [LogsController, 'data']).as('logs.data')

    // WhatsApp: conexões
    router.get('/whatsapp', [controllers.Whatsapp, 'index']).as('whatsapp.index')
    router.post('/whatsapp', [controllers.Whatsapp, 'store']).as('whatsapp.store')
    router.get('/whatsapp/media/:id', [controllers.WhatsappChats, 'media']).as('whatsapp.media')
    router.get('/whatsapp/:key', [controllers.Whatsapp, 'show']).as('whatsapp.show')
    router.post('/whatsapp/:key/action', [controllers.Whatsapp, 'action']).as('whatsapp.action')
    router
      .put('/whatsapp/:key/settings', [controllers.Whatsapp, 'settings'])
      .as('whatsapp.settings')
    router.put('/whatsapp/:key/ai', [controllers.Whatsapp, 'saveAi']).as('whatsapp.ai.save')
    router.delete('/whatsapp/:key/ai', [controllers.Whatsapp, 'deleteAi']).as('whatsapp.ai.delete')
    router.post('/whatsapp/:key/ai/test', [controllers.Whatsapp, 'testAi']).as('whatsapp.ai.test')

    // WhatsApp: chats e mensagens
    router
      .group(() => {
        router.get('/', [controllers.WhatsappChats, 'show']).as('show')
        router.post('/messages', [controllers.WhatsappChats, 'send']).as('send')
        router.post('/poll', [controllers.WhatsappChats, 'poll']).as('poll')
        router.post('/history', [controllers.WhatsappChats, 'history']).as('history')
        router.post('/read', [controllers.WhatsappChats, 'read']).as('read')
        router.get('/search', [controllers.WhatsappChats, 'search']).as('search')
        router.put('/ai', [controllers.WhatsappChats, 'ai']).as('ai')
        router.post('/messages/:messageId/react', [controllers.WhatsappChats, 'react']).as('react')
        router
          .post('/messages/:messageId/transcribe', [controllers.WhatsappChats, 'transcribe'])
          .as('transcribe')
        router
          .post('/messages/:messageId/translate', [controllers.WhatsappChats, 'translate'])
          .as('translate')
      })
      .prefix('/whatsapp/:key/chats/:jid')
      .as('whatsapp.chats')
    router.post('logout', [controllers.Session, 'destroy'])

    // Ligações de voz/vídeo pela interface (JSON; a mídia vai pelo WebSocket /whatsapp-calls/ws)
    router
      .group(() => {
        router.get('/', [WhatsappCallsController, 'index']).as('index')
        router.post('/', [WhatsappCallsController, 'store']).as('store')
        router.post('/:callId/answer', [WhatsappCallsController, 'answer']).as('answer')
        router.post('/:callId/reject', [WhatsappCallsController, 'reject']).as('reject')
        router.post('/:callId/hangup', [WhatsappCallsController, 'hangup']).as('hangup')
        router.post('/:callId/join', [WhatsappCallsController, 'join']).as('join')
        router.get('/:callId/recording', [WhatsappCallsController, 'recording']).as('recording')
        router
          .delete('/:callId/recording', [WhatsappCallsController, 'destroyRecording'])
          .as('recording.destroy')
        router.get('/:callId/analysis', [WhatsappCallsController, 'analysis']).as('analysis')
        router.post('/:callId/analyze', [WhatsappCallsController, 'analyze']).as('analyze')
      })
      .prefix('/whatsapp-calls')
      .as('whatsapp.calls')
  })
  .use(middleware.auth())

/*
|--------------------------------------------------------------------------
| API REST v1 — autenticada por API_KEY (Authorization: Bearer <chave>)
| Documentação em /api-docs
|--------------------------------------------------------------------------
*/
router
  .group(() => {
    // Conexões
    router.get('/connections', [controllers.ApiConnections, 'index']).as('connections.index')
    router.post('/connections', [controllers.ApiConnections, 'store']).as('connections.store')
    router
      .group(() => {
        router.get('/', [controllers.ApiConnections, 'show']).as('show')
        router.delete('/', [controllers.ApiConnections, 'destroy']).as('destroy')
        router.patch('/', [controllers.ApiConnections, 'update']).as('update')
        router.get('/qr', [controllers.ApiConnections, 'qr']).as('qr')
        router.post('/pairing-code', [controllers.ApiConnections, 'pairingCode']).as('pairingCode')
        router.post('/reconnect', [controllers.ApiConnections, 'reconnect']).as('reconnect')
        router.post('/close', [controllers.ApiConnections, 'close']).as('close')
        router.post('/logout', [controllers.ApiConnections, 'logout']).as('logout')
        router.post('/presence', [controllers.ApiConnections, 'presence']).as('presence')
        router.get('/ai', [controllers.ApiConnections, 'aiShow']).as('ai.show')
        router.put('/ai', [controllers.ApiConnections, 'aiUpdate']).as('ai.update')
        router.delete('/ai', [controllers.ApiConnections, 'aiDestroy']).as('ai.destroy')
        router.post('/ai/test', [controllers.ApiConnections, 'aiTest']).as('ai.test')
        router
          .post('/numbers/check', [controllers.ApiConnections, 'checkNumbers'])
          .as('checkNumbers')

        // Mensagens e chats
        router.post('/messages', [controllers.ApiMessages, 'store']).as('messages.store')
        router.get('/chats', [controllers.ApiChats, 'index']).as('chats.index')
        router.get('/messages/search', [controllers.ApiMessages, 'search']).as('messages.search')
        router.get('/chats/:jid', [controllers.ApiChats, 'show']).as('chats.show')
        router.patch('/chats/:jid', [controllers.ApiChats, 'update']).as('chats.update')
        router.get('/chats/:jid/messages', [controllers.ApiMessages, 'index']).as('messages.index')
        router.post('/chats/:jid/read', [controllers.ApiMessages, 'read']).as('chats.read')
        router
          .post('/chats/:jid/messages/:messageId/transcribe', [
            controllers.ApiMessages,
            'transcribe',
          ])
          .as('messages.transcribe')
        router
          .post('/chats/:jid/messages/:messageId/translate', [controllers.ApiMessages, 'translate'])
          .as('messages.translate')

        // Ligações de voz/vídeo (a mídia vai pelo WebSocket /api/v1/calls/ws)
        router.get('/calls', [ApiCallsController, 'index']).as('calls.index')
        router.post('/calls', [ApiCallsController, 'store']).as('calls.store')
        router.get('/calls/:callId', [ApiCallsController, 'show']).as('calls.show')
        router.post('/calls/:callId/answer', [ApiCallsController, 'answer']).as('calls.answer')
        router.post('/calls/:callId/reject', [ApiCallsController, 'reject']).as('calls.reject')
        router.post('/calls/:callId/hangup', [ApiCallsController, 'hangup']).as('calls.hangup')
        router.post('/calls/:callId/token', [ApiCallsController, 'token']).as('calls.token')
      })
      .prefix('/connections/:key')
      .as('connections')

    router.get('/media/:id', [controllers.ApiMessages, 'media']).as('media')
  })
  .prefix('/api/v1')
  .as('api.v1')
  .use(middleware.apiKey())
