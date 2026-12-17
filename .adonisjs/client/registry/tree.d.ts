/* eslint-disable prettier/prettier */
import type { routes } from './index.ts'

export interface ApiDefinition {
  home: typeof routes['home']
  locale: {
    update: typeof routes['locale.update']
  }
  session: {
    create: typeof routes['session.create']
    store: typeof routes['session.store']
    destroy: typeof routes['session.destroy']
  }
  dashboard: typeof routes['dashboard']
  api: {
    docs: typeof routes['api.docs']
    v1: {
      connections: {
        index: typeof routes['api.v1.connections.index']
        store: typeof routes['api.v1.connections.store']
        show: typeof routes['api.v1.connections.show']
        destroy: typeof routes['api.v1.connections.destroy']
        update: typeof routes['api.v1.connections.update']
        qr: typeof routes['api.v1.connections.qr']
        pairingCode: typeof routes['api.v1.connections.pairingCode']
        reconnect: typeof routes['api.v1.connections.reconnect']
        close: typeof routes['api.v1.connections.close']
        logout: typeof routes['api.v1.connections.logout']
        presence: typeof routes['api.v1.connections.presence']
        ai: {
          show: typeof routes['api.v1.connections.ai.show']
          update: typeof routes['api.v1.connections.ai.update']
          destroy: typeof routes['api.v1.connections.ai.destroy']
          test: typeof routes['api.v1.connections.ai.test']
        }
        checkNumbers: typeof routes['api.v1.connections.checkNumbers']
        messages: {
          store: typeof routes['api.v1.connections.messages.store']
          search: typeof routes['api.v1.connections.messages.search']
          index: typeof routes['api.v1.connections.messages.index']
          transcribe: typeof routes['api.v1.connections.messages.transcribe']
          translate: typeof routes['api.v1.connections.messages.translate']
        }
        chats: {
          index: typeof routes['api.v1.connections.chats.index']
          show: typeof routes['api.v1.connections.chats.show']
          update: typeof routes['api.v1.connections.chats.update']
          read: typeof routes['api.v1.connections.chats.read']
        }
        calls: {
          index: typeof routes['api.v1.connections.calls.index']
          store: typeof routes['api.v1.connections.calls.store']
          show: typeof routes['api.v1.connections.calls.show']
          answer: typeof routes['api.v1.connections.calls.answer']
          reject: typeof routes['api.v1.connections.calls.reject']
          hangup: typeof routes['api.v1.connections.calls.hangup']
          token: typeof routes['api.v1.connections.calls.token']
        }
      }
      media: typeof routes['api.v1.media']
    }
  }
  logs: {
    index: typeof routes['logs.index']
    data: typeof routes['logs.data']
  }
  whatsapp: {
    index: typeof routes['whatsapp.index']
    store: typeof routes['whatsapp.store']
    media: typeof routes['whatsapp.media']
    show: typeof routes['whatsapp.show']
    action: typeof routes['whatsapp.action']
    settings: typeof routes['whatsapp.settings']
    ai: {
      save: typeof routes['whatsapp.ai.save']
      delete: typeof routes['whatsapp.ai.delete']
      test: typeof routes['whatsapp.ai.test']
    }
    chats: {
      show: typeof routes['whatsapp.chats.show']
      send: typeof routes['whatsapp.chats.send']
      poll: typeof routes['whatsapp.chats.poll']
      history: typeof routes['whatsapp.chats.history']
      read: typeof routes['whatsapp.chats.read']
      search: typeof routes['whatsapp.chats.search']
      ai: typeof routes['whatsapp.chats.ai']
      react: typeof routes['whatsapp.chats.react']
      transcribe: typeof routes['whatsapp.chats.transcribe']
      translate: typeof routes['whatsapp.chats.translate']
    }
    calls: {
      index: typeof routes['whatsapp.calls.index']
      store: typeof routes['whatsapp.calls.store']
      answer: typeof routes['whatsapp.calls.answer']
      reject: typeof routes['whatsapp.calls.reject']
      hangup: typeof routes['whatsapp.calls.hangup']
      join: typeof routes['whatsapp.calls.join']
      recording: typeof routes['whatsapp.calls.recording'] & {
        destroy: typeof routes['whatsapp.calls.recording.destroy']
      }
      analysis: typeof routes['whatsapp.calls.analysis']
      analyze: typeof routes['whatsapp.calls.analyze']
    }
  }
  eventStream: typeof routes['event_stream']
  subscribe: typeof routes['subscribe']
  unsubscribe: typeof routes['unsubscribe']
}
