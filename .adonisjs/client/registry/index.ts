/* eslint-disable prettier/prettier */
import type { AdonisEndpoint } from '@tuyau/core/types'
import type { Registry } from './schema.d.ts'
import type { ApiDefinition } from './tree.d.ts'

export type { Route, Path } from './schema.d.ts'

const placeholder: any = {}

const routes = {
  'home': {
    methods: ["GET","HEAD"],
    pattern: '/',
    tokens: [[0,"/"]],
    types: placeholder as Registry['home']['types'],
  },
  'locale.update': {
    methods: ["POST"],
    pattern: '/locale',
    tokens: [[0,"locale"]],
    types: placeholder as Registry['locale.update']['types'],
  },
  'session.create': {
    methods: ["GET","HEAD"],
    pattern: '/login',
    tokens: [[0,"login"]],
    types: placeholder as Registry['session.create']['types'],
  },
  'session.store': {
    methods: ["POST"],
    pattern: '/login',
    tokens: [[0,"login"]],
    types: placeholder as Registry['session.store']['types'],
  },
  'dashboard': {
    methods: ["GET","HEAD"],
    pattern: '/dashboard',
    tokens: [[0,"dashboard"]],
    types: placeholder as Registry['dashboard']['types'],
  },
  'api.docs': {
    methods: ["GET","HEAD"],
    pattern: '/api-docs',
    tokens: [[0,"api-docs"]],
    types: placeholder as Registry['api.docs']['types'],
  },
  'logs.index': {
    methods: ["GET","HEAD"],
    pattern: '/logs',
    tokens: [[0,"logs"]],
    types: placeholder as Registry['logs.index']['types'],
  },
  'logs.data': {
    methods: ["GET","HEAD"],
    pattern: '/logs/data',
    tokens: [[0,"logs"],[0,"data"]],
    types: placeholder as Registry['logs.data']['types'],
  },
  'whatsapp.index': {
    methods: ["GET","HEAD"],
    pattern: '/whatsapp',
    tokens: [[0,"whatsapp"]],
    types: placeholder as Registry['whatsapp.index']['types'],
  },
  'whatsapp.store': {
    methods: ["POST"],
    pattern: '/whatsapp',
    tokens: [[0,"whatsapp"]],
    types: placeholder as Registry['whatsapp.store']['types'],
  },
  'whatsapp.media': {
    methods: ["GET","HEAD"],
    pattern: '/whatsapp/media/:id',
    tokens: [[0,"whatsapp"],[0,"media"],[1,"id"]],
    types: placeholder as Registry['whatsapp.media']['types'],
  },
  'whatsapp.show': {
    methods: ["GET","HEAD"],
    pattern: '/whatsapp/:key',
    tokens: [[0,"whatsapp"],[1,"key"]],
    types: placeholder as Registry['whatsapp.show']['types'],
  },
  'whatsapp.action': {
    methods: ["POST"],
    pattern: '/whatsapp/:key/action',
    tokens: [[0,"whatsapp"],[1,"key"],[0,"action"]],
    types: placeholder as Registry['whatsapp.action']['types'],
  },
  'whatsapp.settings': {
    methods: ["PUT"],
    pattern: '/whatsapp/:key/settings',
    tokens: [[0,"whatsapp"],[1,"key"],[0,"settings"]],
    types: placeholder as Registry['whatsapp.settings']['types'],
  },
  'whatsapp.ai.save': {
    methods: ["PUT"],
    pattern: '/whatsapp/:key/ai',
    tokens: [[0,"whatsapp"],[1,"key"],[0,"ai"]],
    types: placeholder as Registry['whatsapp.ai.save']['types'],
  },
  'whatsapp.ai.delete': {
    methods: ["DELETE"],
    pattern: '/whatsapp/:key/ai',
    tokens: [[0,"whatsapp"],[1,"key"],[0,"ai"]],
    types: placeholder as Registry['whatsapp.ai.delete']['types'],
  },
  'whatsapp.ai.test': {
    methods: ["POST"],
    pattern: '/whatsapp/:key/ai/test',
    tokens: [[0,"whatsapp"],[1,"key"],[0,"ai"],[0,"test"]],
    types: placeholder as Registry['whatsapp.ai.test']['types'],
  },
  'whatsapp.chats.show': {
    methods: ["GET","HEAD"],
    pattern: '/whatsapp/:key/chats/:jid',
    tokens: [[0,"whatsapp"],[1,"key"],[0,"chats"],[1,"jid"]],
    types: placeholder as Registry['whatsapp.chats.show']['types'],
  },
  'whatsapp.chats.send': {
    methods: ["POST"],
    pattern: '/whatsapp/:key/chats/:jid/messages',
    tokens: [[0,"whatsapp"],[1,"key"],[0,"chats"],[1,"jid"],[0,"messages"]],
    types: placeholder as Registry['whatsapp.chats.send']['types'],
  },
  'whatsapp.chats.poll': {
    methods: ["POST"],
    pattern: '/whatsapp/:key/chats/:jid/poll',
    tokens: [[0,"whatsapp"],[1,"key"],[0,"chats"],[1,"jid"],[0,"poll"]],
    types: placeholder as Registry['whatsapp.chats.poll']['types'],
  },
  'whatsapp.chats.history': {
    methods: ["POST"],
    pattern: '/whatsapp/:key/chats/:jid/history',
    tokens: [[0,"whatsapp"],[1,"key"],[0,"chats"],[1,"jid"],[0,"history"]],
    types: placeholder as Registry['whatsapp.chats.history']['types'],
  },
  'whatsapp.chats.read': {
    methods: ["POST"],
    pattern: '/whatsapp/:key/chats/:jid/read',
    tokens: [[0,"whatsapp"],[1,"key"],[0,"chats"],[1,"jid"],[0,"read"]],
    types: placeholder as Registry['whatsapp.chats.read']['types'],
  },
  'whatsapp.chats.search': {
    methods: ["GET","HEAD"],
    pattern: '/whatsapp/:key/chats/:jid/search',
    tokens: [[0,"whatsapp"],[1,"key"],[0,"chats"],[1,"jid"],[0,"search"]],
    types: placeholder as Registry['whatsapp.chats.search']['types'],
  },
  'whatsapp.chats.ai': {
    methods: ["PUT"],
    pattern: '/whatsapp/:key/chats/:jid/ai',
    tokens: [[0,"whatsapp"],[1,"key"],[0,"chats"],[1,"jid"],[0,"ai"]],
    types: placeholder as Registry['whatsapp.chats.ai']['types'],
  },
  'whatsapp.chats.react': {
    methods: ["POST"],
    pattern: '/whatsapp/:key/chats/:jid/messages/:messageId/react',
    tokens: [[0,"whatsapp"],[1,"key"],[0,"chats"],[1,"jid"],[0,"messages"],[1,"messageId"],[0,"react"]],
    types: placeholder as Registry['whatsapp.chats.react']['types'],
  },
  'whatsapp.chats.transcribe': {
    methods: ["POST"],
    pattern: '/whatsapp/:key/chats/:jid/messages/:messageId/transcribe',
    tokens: [[0,"whatsapp"],[1,"key"],[0,"chats"],[1,"jid"],[0,"messages"],[1,"messageId"],[0,"transcribe"]],
    types: placeholder as Registry['whatsapp.chats.transcribe']['types'],
  },
  'whatsapp.chats.translate': {
    methods: ["POST"],
    pattern: '/whatsapp/:key/chats/:jid/messages/:messageId/translate',
    tokens: [[0,"whatsapp"],[1,"key"],[0,"chats"],[1,"jid"],[0,"messages"],[1,"messageId"],[0,"translate"]],
    types: placeholder as Registry['whatsapp.chats.translate']['types'],
  },
  'session.destroy': {
    methods: ["POST"],
    pattern: '/logout',
    tokens: [[0,"logout"]],
    types: placeholder as Registry['session.destroy']['types'],
  },
  'whatsapp.calls.index': {
    methods: ["GET","HEAD"],
    pattern: '/whatsapp-calls',
    tokens: [[0,"whatsapp-calls"]],
    types: placeholder as Registry['whatsapp.calls.index']['types'],
  },
  'whatsapp.calls.store': {
    methods: ["POST"],
    pattern: '/whatsapp-calls',
    tokens: [[0,"whatsapp-calls"]],
    types: placeholder as Registry['whatsapp.calls.store']['types'],
  },
  'whatsapp.calls.answer': {
    methods: ["POST"],
    pattern: '/whatsapp-calls/:callId/answer',
    tokens: [[0,"whatsapp-calls"],[1,"callId"],[0,"answer"]],
    types: placeholder as Registry['whatsapp.calls.answer']['types'],
  },
  'whatsapp.calls.reject': {
    methods: ["POST"],
    pattern: '/whatsapp-calls/:callId/reject',
    tokens: [[0,"whatsapp-calls"],[1,"callId"],[0,"reject"]],
    types: placeholder as Registry['whatsapp.calls.reject']['types'],
  },
  'whatsapp.calls.hangup': {
    methods: ["POST"],
    pattern: '/whatsapp-calls/:callId/hangup',
    tokens: [[0,"whatsapp-calls"],[1,"callId"],[0,"hangup"]],
    types: placeholder as Registry['whatsapp.calls.hangup']['types'],
  },
  'whatsapp.calls.join': {
    methods: ["POST"],
    pattern: '/whatsapp-calls/:callId/join',
    tokens: [[0,"whatsapp-calls"],[1,"callId"],[0,"join"]],
    types: placeholder as Registry['whatsapp.calls.join']['types'],
  },
  'whatsapp.calls.recording': {
    methods: ["GET","HEAD"],
    pattern: '/whatsapp-calls/:callId/recording',
    tokens: [[0,"whatsapp-calls"],[1,"callId"],[0,"recording"]],
    types: placeholder as Registry['whatsapp.calls.recording']['types'],
  },
  'whatsapp.calls.recording.destroy': {
    methods: ["DELETE"],
    pattern: '/whatsapp-calls/:callId/recording',
    tokens: [[0,"whatsapp-calls"],[1,"callId"],[0,"recording"]],
    types: placeholder as Registry['whatsapp.calls.recording.destroy']['types'],
  },
  'whatsapp.calls.analysis': {
    methods: ["GET","HEAD"],
    pattern: '/whatsapp-calls/:callId/analysis',
    tokens: [[0,"whatsapp-calls"],[1,"callId"],[0,"analysis"]],
    types: placeholder as Registry['whatsapp.calls.analysis']['types'],
  },
  'whatsapp.calls.analyze': {
    methods: ["POST"],
    pattern: '/whatsapp-calls/:callId/analyze',
    tokens: [[0,"whatsapp-calls"],[1,"callId"],[0,"analyze"]],
    types: placeholder as Registry['whatsapp.calls.analyze']['types'],
  },
  'api.v1.connections.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/connections',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"]],
    types: placeholder as Registry['api.v1.connections.index']['types'],
  },
  'api.v1.connections.store': {
    methods: ["POST"],
    pattern: '/api/v1/connections',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"]],
    types: placeholder as Registry['api.v1.connections.store']['types'],
  },
  'api.v1.connections.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/connections/:key',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"]],
    types: placeholder as Registry['api.v1.connections.show']['types'],
  },
  'api.v1.connections.destroy': {
    methods: ["DELETE"],
    pattern: '/api/v1/connections/:key',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"]],
    types: placeholder as Registry['api.v1.connections.destroy']['types'],
  },
  'api.v1.connections.update': {
    methods: ["PATCH"],
    pattern: '/api/v1/connections/:key',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"]],
    types: placeholder as Registry['api.v1.connections.update']['types'],
  },
  'api.v1.connections.qr': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/connections/:key/qr',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"qr"]],
    types: placeholder as Registry['api.v1.connections.qr']['types'],
  },
  'api.v1.connections.pairingCode': {
    methods: ["POST"],
    pattern: '/api/v1/connections/:key/pairing-code',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"pairing-code"]],
    types: placeholder as Registry['api.v1.connections.pairingCode']['types'],
  },
  'api.v1.connections.reconnect': {
    methods: ["POST"],
    pattern: '/api/v1/connections/:key/reconnect',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"reconnect"]],
    types: placeholder as Registry['api.v1.connections.reconnect']['types'],
  },
  'api.v1.connections.close': {
    methods: ["POST"],
    pattern: '/api/v1/connections/:key/close',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"close"]],
    types: placeholder as Registry['api.v1.connections.close']['types'],
  },
  'api.v1.connections.logout': {
    methods: ["POST"],
    pattern: '/api/v1/connections/:key/logout',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"logout"]],
    types: placeholder as Registry['api.v1.connections.logout']['types'],
  },
  'api.v1.connections.presence': {
    methods: ["POST"],
    pattern: '/api/v1/connections/:key/presence',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"presence"]],
    types: placeholder as Registry['api.v1.connections.presence']['types'],
  },
  'api.v1.connections.ai.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/connections/:key/ai',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"ai"]],
    types: placeholder as Registry['api.v1.connections.ai.show']['types'],
  },
  'api.v1.connections.ai.update': {
    methods: ["PUT"],
    pattern: '/api/v1/connections/:key/ai',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"ai"]],
    types: placeholder as Registry['api.v1.connections.ai.update']['types'],
  },
  'api.v1.connections.ai.destroy': {
    methods: ["DELETE"],
    pattern: '/api/v1/connections/:key/ai',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"ai"]],
    types: placeholder as Registry['api.v1.connections.ai.destroy']['types'],
  },
  'api.v1.connections.ai.test': {
    methods: ["POST"],
    pattern: '/api/v1/connections/:key/ai/test',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"ai"],[0,"test"]],
    types: placeholder as Registry['api.v1.connections.ai.test']['types'],
  },
  'api.v1.connections.checkNumbers': {
    methods: ["POST"],
    pattern: '/api/v1/connections/:key/numbers/check',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"numbers"],[0,"check"]],
    types: placeholder as Registry['api.v1.connections.checkNumbers']['types'],
  },
  'api.v1.connections.messages.store': {
    methods: ["POST"],
    pattern: '/api/v1/connections/:key/messages',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"messages"]],
    types: placeholder as Registry['api.v1.connections.messages.store']['types'],
  },
  'api.v1.connections.chats.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/connections/:key/chats',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"chats"]],
    types: placeholder as Registry['api.v1.connections.chats.index']['types'],
  },
  'api.v1.connections.messages.search': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/connections/:key/messages/search',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"messages"],[0,"search"]],
    types: placeholder as Registry['api.v1.connections.messages.search']['types'],
  },
  'api.v1.connections.chats.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/connections/:key/chats/:jid',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"chats"],[1,"jid"]],
    types: placeholder as Registry['api.v1.connections.chats.show']['types'],
  },
  'api.v1.connections.chats.update': {
    methods: ["PATCH"],
    pattern: '/api/v1/connections/:key/chats/:jid',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"chats"],[1,"jid"]],
    types: placeholder as Registry['api.v1.connections.chats.update']['types'],
  },
  'api.v1.connections.messages.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/connections/:key/chats/:jid/messages',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"chats"],[1,"jid"],[0,"messages"]],
    types: placeholder as Registry['api.v1.connections.messages.index']['types'],
  },
  'api.v1.connections.chats.read': {
    methods: ["POST"],
    pattern: '/api/v1/connections/:key/chats/:jid/read',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"chats"],[1,"jid"],[0,"read"]],
    types: placeholder as Registry['api.v1.connections.chats.read']['types'],
  },
  'api.v1.connections.messages.transcribe': {
    methods: ["POST"],
    pattern: '/api/v1/connections/:key/chats/:jid/messages/:messageId/transcribe',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"chats"],[1,"jid"],[0,"messages"],[1,"messageId"],[0,"transcribe"]],
    types: placeholder as Registry['api.v1.connections.messages.transcribe']['types'],
  },
  'api.v1.connections.messages.translate': {
    methods: ["POST"],
    pattern: '/api/v1/connections/:key/chats/:jid/messages/:messageId/translate',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"chats"],[1,"jid"],[0,"messages"],[1,"messageId"],[0,"translate"]],
    types: placeholder as Registry['api.v1.connections.messages.translate']['types'],
  },
  'api.v1.connections.calls.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/connections/:key/calls',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"calls"]],
    types: placeholder as Registry['api.v1.connections.calls.index']['types'],
  },
  'api.v1.connections.calls.store': {
    methods: ["POST"],
    pattern: '/api/v1/connections/:key/calls',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"calls"]],
    types: placeholder as Registry['api.v1.connections.calls.store']['types'],
  },
  'api.v1.connections.calls.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/connections/:key/calls/:callId',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"calls"],[1,"callId"]],
    types: placeholder as Registry['api.v1.connections.calls.show']['types'],
  },
  'api.v1.connections.calls.answer': {
    methods: ["POST"],
    pattern: '/api/v1/connections/:key/calls/:callId/answer',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"calls"],[1,"callId"],[0,"answer"]],
    types: placeholder as Registry['api.v1.connections.calls.answer']['types'],
  },
  'api.v1.connections.calls.reject': {
    methods: ["POST"],
    pattern: '/api/v1/connections/:key/calls/:callId/reject',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"calls"],[1,"callId"],[0,"reject"]],
    types: placeholder as Registry['api.v1.connections.calls.reject']['types'],
  },
  'api.v1.connections.calls.hangup': {
    methods: ["POST"],
    pattern: '/api/v1/connections/:key/calls/:callId/hangup',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"calls"],[1,"callId"],[0,"hangup"]],
    types: placeholder as Registry['api.v1.connections.calls.hangup']['types'],
  },
  'api.v1.connections.calls.token': {
    methods: ["POST"],
    pattern: '/api/v1/connections/:key/calls/:callId/token',
    tokens: [[0,"api"],[0,"v1"],[0,"connections"],[1,"key"],[0,"calls"],[1,"callId"],[0,"token"]],
    types: placeholder as Registry['api.v1.connections.calls.token']['types'],
  },
  'api.v1.media': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/media/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"media"],[1,"id"]],
    types: placeholder as Registry['api.v1.media']['types'],
  },
  'event_stream': {
    methods: ["GET","HEAD"],
    pattern: '/__transmit/events',
    tokens: [[0,"__transmit"],[0,"events"]],
    types: placeholder as Registry['event_stream']['types'],
  },
  'subscribe': {
    methods: ["POST"],
    pattern: '/__transmit/subscribe',
    tokens: [[0,"__transmit"],[0,"subscribe"]],
    types: placeholder as Registry['subscribe']['types'],
  },
  'unsubscribe': {
    methods: ["POST"],
    pattern: '/__transmit/unsubscribe',
    tokens: [[0,"__transmit"],[0,"unsubscribe"]],
    types: placeholder as Registry['unsubscribe']['types'],
  },
} as const satisfies Record<string, AdonisEndpoint>

export { routes }

export const registry = {
  routes,
  $tree: {} as ApiDefinition,
}

declare module '@tuyau/core/types' {
  export interface UserRegistry {
    routes: typeof routes
    $tree: ApiDefinition
  }
}
