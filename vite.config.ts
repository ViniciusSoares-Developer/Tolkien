import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import ui from '@nuxt/ui/vite'
import adonisjs from '@adonisjs/vite/client'

export default defineConfig({
  plugins: [
    vue(),
    // Nuxt UI (já inclui o Tailwind CSS 4). Links integrados ao Inertia.
    ui({
      router: 'inertia',
      // Componentes U* são auto-importados; os tipos vão para inertia/components.d.ts
      components: { dts: 'inertia/components.d.ts' },
      autoImport: false,
      ui: {
        colors: {
          primary: 'brand',
          neutral: 'zinc',
        },
      },
    }),
    adonisjs({ entryPoints: ['inertia/app.ts'], reload: ['resources/views/**/*.edge'] }),
  ],

  resolve: {
    alias: {
      '~/': `${import.meta.dirname}/inertia/`,
      '@generated': `${import.meta.dirname}/.adonisjs/client/`,
    },
  },

  server: {
    watch: {
      // Pastas de dados com dezenas de milhares de arquivos: observá-las trava
      // o event loop na subida (e o pool do banco estoura o timeout).
      ignored: ['**/storage/**', '**/tmp/**'],
    },
  },
})
