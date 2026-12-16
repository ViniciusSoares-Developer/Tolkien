import './css/app.css'
import ui from '@nuxt/ui/vue-plugin'
import { client } from '~/client'
import { createInertiaApp, router } from '@inertiajs/vue3'
import { setLocale } from '~/i18n'
import { TuyauProvider } from '@adonisjs/inertia/vue'
import { createApp, type DefineComponent, h } from 'vue'
import { resolvePageComponent } from '@adonisjs/inertia/helpers'

const appName = import.meta.env.VITE_APP_NAME || 'Tolkien'

createInertiaApp({
  title: (title) => (title ? `${title} · ${appName}` : appName),
  resolve: (name) => {
    return resolvePageComponent(
      `./pages/${name}.vue`,
      import.meta.glob<DefineComponent>('./pages/**/*.vue')
    )
  },
  setup({ el, App, props, plugin }) {
    // Idioma vindo do servidor (prop compartilhada `locale`), atualizado a cada navegação.
    setLocale(props.initialPage.props.locale)
    router.on('navigate', (event) => setLocale(event.detail.page.props.locale))

    createApp({ render: () => h(TuyauProvider, { client }, { default: () => h(App, props) }) })
      .use(plugin)
      .use(ui)
      .mount(el)
  },
  progress: {
    color: '#007b47',
  },
})
