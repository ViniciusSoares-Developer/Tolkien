import '@adonisjs/inertia/types'

import type { VNodeProps, AllowedComponentProps, ComponentInstance } from 'vue'

type ExtractProps<T> = Omit<
  ComponentInstance<T>['$props'],
  keyof VNodeProps | keyof AllowedComponentProps
>

declare module '@adonisjs/inertia/types' {
  export interface InertiaPages {
    'api/docs': ExtractProps<(typeof import('../../inertia/pages/api/docs.vue'))['default']>
    'auth/login': ExtractProps<(typeof import('../../inertia/pages/auth/login.vue'))['default']>
    'dashboard': ExtractProps<(typeof import('../../inertia/pages/dashboard.vue'))['default']>
    'errors/not_found': ExtractProps<(typeof import('../../inertia/pages/errors/not_found.vue'))['default']>
    'errors/server_error': ExtractProps<(typeof import('../../inertia/pages/errors/server_error.vue'))['default']>
    'home': ExtractProps<(typeof import('../../inertia/pages/home.vue'))['default']>
    'logs/index': ExtractProps<(typeof import('../../inertia/pages/logs/index.vue'))['default']>
    'whatsapp/chat': ExtractProps<(typeof import('../../inertia/pages/whatsapp/chat.vue'))['default']>
    'whatsapp/index': ExtractProps<(typeof import('../../inertia/pages/whatsapp/index.vue'))['default']>
    'whatsapp/show': ExtractProps<(typeof import('../../inertia/pages/whatsapp/show.vue'))['default']>
  }
}
