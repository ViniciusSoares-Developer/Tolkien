/*
|--------------------------------------------------------------------------
| Transmit (SSE)
|--------------------------------------------------------------------------
|
| Os canais do WhatsApp são privados: só usuários logados podem assinar.
|
*/

import type { HttpContext } from '@adonisjs/core/http'
import transmit from '@adonisjs/transmit/services/main'
import { middleware } from '#start/kernel'

transmit.registerRoutes((route) => {
  // Autentica quem assina, para os authorize abaixo enxergarem o usuário.
  if (route.getPattern() === '__transmit/subscribe') {
    route.middleware(middleware.auth())
  }
})

const isLoggedIn = (ctx: HttpContext) => !!ctx.auth.user

transmit.authorize('whatsapp', isLoggedIn)
transmit.authorize('whatsapp/:key', isLoggedIn)
transmit.authorize('whatsapp/:key/chats/:chat', isLoggedIn)
transmit.authorize('calls', isLoggedIn)
