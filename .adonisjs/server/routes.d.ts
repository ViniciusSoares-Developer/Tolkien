import '@adonisjs/core/types/http'

type ParamValue = string | number | bigint | boolean

export type ScannedRoutes = {
  ALL: {
    'home': { paramsTuple?: []; params?: {} }
    'locale.update': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'session.store': { paramsTuple?: []; params?: {} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'api.docs': { paramsTuple?: []; params?: {} }
    'logs.index': { paramsTuple?: []; params?: {} }
    'logs.data': { paramsTuple?: []; params?: {} }
    'whatsapp.index': { paramsTuple?: []; params?: {} }
    'whatsapp.store': { paramsTuple?: []; params?: {} }
    'whatsapp.media': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'whatsapp.show': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'whatsapp.action': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'whatsapp.settings': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'whatsapp.ai.save': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'whatsapp.ai.delete': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'whatsapp.ai.test': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'whatsapp.chats.show': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'whatsapp.chats.send': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'whatsapp.chats.poll': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'whatsapp.chats.history': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'whatsapp.chats.read': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'whatsapp.chats.search': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'whatsapp.chats.ai': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'whatsapp.chats.react': { paramsTuple: [ParamValue,ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue,'messageId': ParamValue} }
    'whatsapp.chats.transcribe': { paramsTuple: [ParamValue,ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue,'messageId': ParamValue} }
    'whatsapp.chats.translate': { paramsTuple: [ParamValue,ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue,'messageId': ParamValue} }
    'session.destroy': { paramsTuple?: []; params?: {} }
    'whatsapp.calls.index': { paramsTuple?: []; params?: {} }
    'whatsapp.calls.store': { paramsTuple?: []; params?: {} }
    'whatsapp.calls.answer': { paramsTuple: [ParamValue]; params: {'callId': ParamValue} }
    'whatsapp.calls.reject': { paramsTuple: [ParamValue]; params: {'callId': ParamValue} }
    'whatsapp.calls.hangup': { paramsTuple: [ParamValue]; params: {'callId': ParamValue} }
    'whatsapp.calls.join': { paramsTuple: [ParamValue]; params: {'callId': ParamValue} }
    'whatsapp.calls.recording': { paramsTuple: [ParamValue]; params: {'callId': ParamValue} }
    'whatsapp.calls.recording.destroy': { paramsTuple: [ParamValue]; params: {'callId': ParamValue} }
    'whatsapp.calls.analysis': { paramsTuple: [ParamValue]; params: {'callId': ParamValue} }
    'whatsapp.calls.analyze': { paramsTuple: [ParamValue]; params: {'callId': ParamValue} }
    'api.v1.connections.index': { paramsTuple?: []; params?: {} }
    'api.v1.connections.store': { paramsTuple?: []; params?: {} }
    'api.v1.connections.show': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.destroy': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.update': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.qr': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.pairingCode': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.reconnect': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.close': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.logout': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.presence': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.ai.show': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.ai.update': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.ai.destroy': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.ai.test': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.checkNumbers': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.messages.store': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.chats.index': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.messages.search': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.chats.show': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'api.v1.connections.chats.update': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'api.v1.connections.messages.index': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'api.v1.connections.chats.read': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'api.v1.connections.messages.transcribe': { paramsTuple: [ParamValue,ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue,'messageId': ParamValue} }
    'api.v1.connections.messages.translate': { paramsTuple: [ParamValue,ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue,'messageId': ParamValue} }
    'api.v1.connections.calls.index': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.calls.store': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.calls.show': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'callId': ParamValue} }
    'api.v1.connections.calls.answer': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'callId': ParamValue} }
    'api.v1.connections.calls.reject': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'callId': ParamValue} }
    'api.v1.connections.calls.hangup': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'callId': ParamValue} }
    'api.v1.connections.calls.token': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'callId': ParamValue} }
    'api.v1.media': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'event_stream': { paramsTuple?: []; params?: {} }
    'subscribe': { paramsTuple?: []; params?: {} }
    'unsubscribe': { paramsTuple?: []; params?: {} }
  }
  GET: {
    'home': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'api.docs': { paramsTuple?: []; params?: {} }
    'logs.index': { paramsTuple?: []; params?: {} }
    'logs.data': { paramsTuple?: []; params?: {} }
    'whatsapp.index': { paramsTuple?: []; params?: {} }
    'whatsapp.media': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'whatsapp.show': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'whatsapp.chats.show': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'whatsapp.chats.search': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'whatsapp.calls.index': { paramsTuple?: []; params?: {} }
    'whatsapp.calls.recording': { paramsTuple: [ParamValue]; params: {'callId': ParamValue} }
    'whatsapp.calls.analysis': { paramsTuple: [ParamValue]; params: {'callId': ParamValue} }
    'api.v1.connections.index': { paramsTuple?: []; params?: {} }
    'api.v1.connections.show': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.qr': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.ai.show': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.chats.index': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.messages.search': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.chats.show': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'api.v1.connections.messages.index': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'api.v1.connections.calls.index': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.calls.show': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'callId': ParamValue} }
    'api.v1.media': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'event_stream': { paramsTuple?: []; params?: {} }
  }
  HEAD: {
    'home': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'api.docs': { paramsTuple?: []; params?: {} }
    'logs.index': { paramsTuple?: []; params?: {} }
    'logs.data': { paramsTuple?: []; params?: {} }
    'whatsapp.index': { paramsTuple?: []; params?: {} }
    'whatsapp.media': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'whatsapp.show': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'whatsapp.chats.show': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'whatsapp.chats.search': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'whatsapp.calls.index': { paramsTuple?: []; params?: {} }
    'whatsapp.calls.recording': { paramsTuple: [ParamValue]; params: {'callId': ParamValue} }
    'whatsapp.calls.analysis': { paramsTuple: [ParamValue]; params: {'callId': ParamValue} }
    'api.v1.connections.index': { paramsTuple?: []; params?: {} }
    'api.v1.connections.show': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.qr': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.ai.show': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.chats.index': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.messages.search': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.chats.show': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'api.v1.connections.messages.index': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'api.v1.connections.calls.index': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.calls.show': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'callId': ParamValue} }
    'api.v1.media': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'event_stream': { paramsTuple?: []; params?: {} }
  }
  POST: {
    'locale.update': { paramsTuple?: []; params?: {} }
    'session.store': { paramsTuple?: []; params?: {} }
    'whatsapp.store': { paramsTuple?: []; params?: {} }
    'whatsapp.action': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'whatsapp.ai.test': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'whatsapp.chats.send': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'whatsapp.chats.poll': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'whatsapp.chats.history': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'whatsapp.chats.read': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'whatsapp.chats.react': { paramsTuple: [ParamValue,ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue,'messageId': ParamValue} }
    'whatsapp.chats.transcribe': { paramsTuple: [ParamValue,ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue,'messageId': ParamValue} }
    'whatsapp.chats.translate': { paramsTuple: [ParamValue,ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue,'messageId': ParamValue} }
    'session.destroy': { paramsTuple?: []; params?: {} }
    'whatsapp.calls.store': { paramsTuple?: []; params?: {} }
    'whatsapp.calls.answer': { paramsTuple: [ParamValue]; params: {'callId': ParamValue} }
    'whatsapp.calls.reject': { paramsTuple: [ParamValue]; params: {'callId': ParamValue} }
    'whatsapp.calls.hangup': { paramsTuple: [ParamValue]; params: {'callId': ParamValue} }
    'whatsapp.calls.join': { paramsTuple: [ParamValue]; params: {'callId': ParamValue} }
    'whatsapp.calls.analyze': { paramsTuple: [ParamValue]; params: {'callId': ParamValue} }
    'api.v1.connections.store': { paramsTuple?: []; params?: {} }
    'api.v1.connections.pairingCode': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.reconnect': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.close': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.logout': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.presence': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.ai.test': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.checkNumbers': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.messages.store': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.chats.read': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'api.v1.connections.messages.transcribe': { paramsTuple: [ParamValue,ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue,'messageId': ParamValue} }
    'api.v1.connections.messages.translate': { paramsTuple: [ParamValue,ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue,'messageId': ParamValue} }
    'api.v1.connections.calls.store': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.calls.answer': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'callId': ParamValue} }
    'api.v1.connections.calls.reject': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'callId': ParamValue} }
    'api.v1.connections.calls.hangup': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'callId': ParamValue} }
    'api.v1.connections.calls.token': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'callId': ParamValue} }
    'subscribe': { paramsTuple?: []; params?: {} }
    'unsubscribe': { paramsTuple?: []; params?: {} }
  }
  PUT: {
    'whatsapp.settings': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'whatsapp.ai.save': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'whatsapp.chats.ai': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
    'api.v1.connections.ai.update': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
  }
  DELETE: {
    'whatsapp.ai.delete': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'whatsapp.calls.recording.destroy': { paramsTuple: [ParamValue]; params: {'callId': ParamValue} }
    'api.v1.connections.destroy': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.ai.destroy': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
  }
  PATCH: {
    'api.v1.connections.update': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'api.v1.connections.chats.update': { paramsTuple: [ParamValue,ParamValue]; params: {'key': ParamValue,'jid': ParamValue} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}