import type { HttpContext } from '@adonisjs/core/http'
import { dashboardData } from '#services/dashboard'

/** Painel inicial: atalhos, recursos do servidor, conexões e atividade. */
export default class DashboardController {
  async show({ inertia }: HttpContext) {
    return inertia.render('dashboard', await dashboardData())
  }
}
