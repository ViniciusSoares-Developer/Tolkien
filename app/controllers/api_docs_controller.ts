import type { HttpContext } from '@adonisjs/core/http'
import whatsappConfig from '#config/whatsapp'
import env from '#start/env'

/** Página de documentação da API REST. */
export default class ApiDocsController {
  async show({ inertia, request }: HttpContext) {
    const appUrl = env.get('APP_URL')
    const origin = appUrl ? appUrl.replace(/\/+$/, '') : `${request.protocol()}://${request.host()}`
    return inertia.render('api/docs', {
      baseUrl: `${origin}/api/v1`,
      configured: Boolean(env.get('API_KEY')?.release()),
      pubsub: whatsappConfig.pubsub,
    })
  }
}
