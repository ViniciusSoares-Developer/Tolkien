import { randomBytes } from 'node:crypto'
import activityLog from '#services/logs/activity_log'
import { setTimeout as sleep } from 'node:timers/promises'
import env from '#start/env'
import User from '#models/user'
import { accessKeyValidator } from '#validators/user'
import { secureCompare } from '#services/secure_compare'
import type { HttpContext } from '@adonisjs/core/http'
import { t } from '#i18n/index'

/** Usuário único usado por quem entra com a chave de acesso. */
const ACCESS_USER_EMAIL = 'acesso@tolkien.local'

export default class SessionController {
  async create({ inertia }: HttpContext) {
    return inertia.render('auth/login', {})
  }

  /**
   * Entra com a chave de acesso definida em APP_ACCESS_KEY. Quem acerta a
   * chave é logado como o usuário de acesso (criado na primeira vez).
   */
  async store({ request, auth, response, session }: HttpContext) {
    const { accessKey } = await request.validateUsing(accessKeyValidator)
    const expected = env.get('APP_ACCESS_KEY').release()

    if (!expected || !secureCompare(accessKey, expected)) {
      activityLog.record({
        level: 'warn',
        category: 'auth',
        event: 'login.failed',
        message: 'Login attempt with an invalid access key',
        data: { ip: request.ip(), userAgent: request.header('user-agent') },
      })
      // Atraso fixo para dificultar tentativas em massa.
      await sleep(800)
      session.flashErrors({ accessKey: t('errors.invalidAccessKey') })
      return response.redirect().back()
    }

    const user = await User.firstOrCreate(
      { email: ACCESS_USER_EMAIL },
      // Senha aleatória: este usuário só entra pela chave de acesso.
      { fullName: 'Administrador', password: randomBytes(32).toString('hex') }
    )

    await auth.use('web').login(user)
    activityLog.record({
      category: 'auth',
      event: 'login',
      message: 'Panel login',
      data: { ip: request.ip(), userAgent: request.header('user-agent') },
    })
    response.redirect().toRoute('whatsapp.index')
  }

  async destroy({ auth, request, response }: HttpContext) {
    await auth.use('web').logout()
    activityLog.record({
      category: 'auth',
      event: 'logout',
      message: 'Panel logout',
      data: { ip: request.ip() },
    })
    response.redirect().toRoute('session.create')
  }
}
