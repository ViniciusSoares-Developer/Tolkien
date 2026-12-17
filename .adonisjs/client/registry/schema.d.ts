/* eslint-disable prettier/prettier */
/// <reference path="../manifest.d.ts" />

import type { ExtractBody, ExtractErrorResponse, ExtractQuery, ExtractQueryForGet, ExtractRawResponse, ExtractResponse, Method, PathWithRegistry, PatternsByMethod, RouteWithRegistry } from '@tuyau/core/types'
import type { InferInput, SimpleError } from '@vinejs/vine/types'
import type { routes } from './index.ts'

export type ParamValue = string | number | bigint | boolean

export interface Registry {
  'home': {
    methods: ["GET","HEAD"]
    pattern: '/'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: unknown
      errorResponse: unknown
      rawResponse: ExtractRawResponse<unknown>
    }
  }
  'locale.update': {
    methods: ["POST"]
    pattern: '/locale'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/locale_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/locale_controller').default['update']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/locale_controller').default['update']>>>
    }
  }
  'session.create': {
    methods: ["GET","HEAD"]
    pattern: '/login'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/session_controller').default['create']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/session_controller').default['create']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/session_controller').default['create']>>>
    }
  }
  'session.store': {
    methods: ["POST"]
    pattern: '/login'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').accessKeyValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').accessKeyValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/session_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/session_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/session_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'dashboard': {
    methods: ["GET","HEAD"]
    pattern: '/dashboard'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/dashboard_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/dashboard_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/dashboard_controller').default['show']>>>
    }
  }
  'api.docs': {
    methods: ["GET","HEAD"]
    pattern: '/api-docs'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_docs_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_docs_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_docs_controller').default['show']>>>
    }
  }
  'logs.index': {
    methods: ["GET","HEAD"]
    pattern: '/logs'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/logs_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/logs_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/logs_controller').default['index']>>>
    }
  }
  'logs.data': {
    methods: ["GET","HEAD"]
    pattern: '/logs/data'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/logs_controller').default['data']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/logs_controller').default['data']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/logs_controller').default['data']>>>
    }
  }
  'whatsapp.index': {
    methods: ["GET","HEAD"]
    pattern: '/whatsapp'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_controller').default['index']>>>
    }
  }
  'whatsapp.store': {
    methods: ["POST"]
    pattern: '/whatsapp'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/api').createConnectionFormValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/api').createConnectionFormValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'whatsapp.media': {
    methods: ["GET","HEAD"]
    pattern: '/whatsapp/media/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['media']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['media']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['media']>>>
    }
  }
  'whatsapp.show': {
    methods: ["GET","HEAD"]
    pattern: '/whatsapp/:key'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_controller').default['show']>>>
    }
  }
  'whatsapp.action': {
    methods: ["POST"]
    pattern: '/whatsapp/:key/action'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_controller').default['action']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_controller').default['action']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_controller').default['action']>>>
    }
  }
  'whatsapp.settings': {
    methods: ["PUT"]
    pattern: '/whatsapp/:key/settings'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/api').updateConnectionValidator)>>
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/api').updateConnectionValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_controller').default['settings']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_controller').default['settings']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_controller').default['settings']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'whatsapp.ai.save': {
    methods: ["PUT"]
    pattern: '/whatsapp/:key/ai'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/api').aiSettingsValidator)>>
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/api').aiSettingsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_controller').default['saveAi']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_controller').default['saveAi']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_controller').default['saveAi']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'whatsapp.ai.delete': {
    methods: ["DELETE"]
    pattern: '/whatsapp/:key/ai'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_controller').default['deleteAi']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_controller').default['deleteAi']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_controller').default['deleteAi']>>>
    }
  }
  'whatsapp.ai.test': {
    methods: ["POST"]
    pattern: '/whatsapp/:key/ai/test'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_controller').default['testAi']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_controller').default['testAi']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_controller').default['testAi']>>>
    }
  }
  'whatsapp.chats.show': {
    methods: ["GET","HEAD"]
    pattern: '/whatsapp/:key/chats/:jid'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { key: ParamValue; jid: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['show']>>>
    }
  }
  'whatsapp.chats.send': {
    methods: ["POST"]
    pattern: '/whatsapp/:key/chats/:jid/messages'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/whatsapp').sendMessageValidator)>>
      paramsTuple: [ParamValue, ParamValue]
      params: { key: ParamValue; jid: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/whatsapp').sendMessageValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['send']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['send']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['send']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'whatsapp.chats.poll': {
    methods: ["POST"]
    pattern: '/whatsapp/:key/chats/:jid/poll'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/whatsapp').pollValidator)>>
      paramsTuple: [ParamValue, ParamValue]
      params: { key: ParamValue; jid: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/whatsapp').pollValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['poll']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['poll']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['poll']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'whatsapp.chats.history': {
    methods: ["POST"]
    pattern: '/whatsapp/:key/chats/:jid/history'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { key: ParamValue; jid: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['history']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['history']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['history']>>>
    }
  }
  'whatsapp.chats.read': {
    methods: ["POST"]
    pattern: '/whatsapp/:key/chats/:jid/read'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { key: ParamValue; jid: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['read']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['read']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['read']>>>
    }
  }
  'whatsapp.chats.search': {
    methods: ["GET","HEAD"]
    pattern: '/whatsapp/:key/chats/:jid/search'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { key: ParamValue; jid: ParamValue }
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/api').chatSearchValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['search']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['search']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['search']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'whatsapp.chats.ai': {
    methods: ["PUT"]
    pattern: '/whatsapp/:key/chats/:jid/ai'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/api').updateChatValidator)>>
      paramsTuple: [ParamValue, ParamValue]
      params: { key: ParamValue; jid: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/api').updateChatValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['ai']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['ai']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['ai']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'whatsapp.chats.react': {
    methods: ["POST"]
    pattern: '/whatsapp/:key/chats/:jid/messages/:messageId/react'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/whatsapp').reactionValidator)>>
      paramsTuple: [ParamValue, ParamValue, ParamValue]
      params: { key: ParamValue; jid: ParamValue; messageId: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/whatsapp').reactionValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['react']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['react']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['react']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'whatsapp.chats.transcribe': {
    methods: ["POST"]
    pattern: '/whatsapp/:key/chats/:jid/messages/:messageId/transcribe'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/api').transcribeMessageValidator)>>
      paramsTuple: [ParamValue, ParamValue, ParamValue]
      params: { key: ParamValue; jid: ParamValue; messageId: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/api').transcribeMessageValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['transcribe']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['transcribe']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['transcribe']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'whatsapp.chats.translate': {
    methods: ["POST"]
    pattern: '/whatsapp/:key/chats/:jid/messages/:messageId/translate'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/api').translateMessageValidator)>>
      paramsTuple: [ParamValue, ParamValue, ParamValue]
      params: { key: ParamValue; jid: ParamValue; messageId: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/api').translateMessageValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['translate']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['translate']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_chats_controller').default['translate']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'session.destroy': {
    methods: ["POST"]
    pattern: '/logout'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/session_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/session_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/session_controller').default['destroy']>>>
    }
  }
  'whatsapp.calls.index': {
    methods: ["GET","HEAD"]
    pattern: '/whatsapp-calls'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['index']>>>
    }
  }
  'whatsapp.calls.store': {
    methods: ["POST"]
    pattern: '/whatsapp-calls'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/whatsapp').placeCallValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/whatsapp').placeCallValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'whatsapp.calls.answer': {
    methods: ["POST"]
    pattern: '/whatsapp-calls/:callId/answer'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/whatsapp').answerCallValidator)>>
      paramsTuple: [ParamValue]
      params: { callId: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/whatsapp').answerCallValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['answer']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['answer']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['answer']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'whatsapp.calls.reject': {
    methods: ["POST"]
    pattern: '/whatsapp-calls/:callId/reject'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/whatsapp').answerCallValidator)>>
      paramsTuple: [ParamValue]
      params: { callId: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/whatsapp').answerCallValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['reject']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['reject']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['reject']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'whatsapp.calls.hangup': {
    methods: ["POST"]
    pattern: '/whatsapp-calls/:callId/hangup'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { callId: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['hangup']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['hangup']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['hangup']>>>
    }
  }
  'whatsapp.calls.join': {
    methods: ["POST"]
    pattern: '/whatsapp-calls/:callId/join'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { callId: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['join']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['join']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['join']>>>
    }
  }
  'whatsapp.calls.recording': {
    methods: ["GET","HEAD"]
    pattern: '/whatsapp-calls/:callId/recording'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { callId: ParamValue }
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/whatsapp').recordingFileValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['recording']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['recording']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['recording']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'whatsapp.calls.recording.destroy': {
    methods: ["DELETE"]
    pattern: '/whatsapp-calls/:callId/recording'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/whatsapp').callKeyValidator)>>
      paramsTuple: [ParamValue]
      params: { callId: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/whatsapp').callKeyValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['destroyRecording']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['destroyRecording']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['destroyRecording']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'whatsapp.calls.analysis': {
    methods: ["GET","HEAD"]
    pattern: '/whatsapp-calls/:callId/analysis'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { callId: ParamValue }
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/whatsapp').callKeyValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['analysis']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['analysis']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['analysis']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'whatsapp.calls.analyze': {
    methods: ["POST"]
    pattern: '/whatsapp-calls/:callId/analyze'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/whatsapp').callKeyValidator)>>
      paramsTuple: [ParamValue]
      params: { callId: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/whatsapp').callKeyValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['analyze']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['analyze']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/whatsapp_calls_controller').default['analyze']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'api.v1.connections.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/connections'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['index']>>>
    }
  }
  'api.v1.connections.store': {
    methods: ["POST"]
    pattern: '/api/v1/connections'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/api').createConnectionValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/api').createConnectionValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'api.v1.connections.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/connections/:key'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['show']>>>
    }
  }
  'api.v1.connections.destroy': {
    methods: ["DELETE"]
    pattern: '/api/v1/connections/:key'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['destroy']>>>
    }
  }
  'api.v1.connections.update': {
    methods: ["PATCH"]
    pattern: '/api/v1/connections/:key'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/api').updateConnectionValidator)>>
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/api').updateConnectionValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'api.v1.connections.qr': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/connections/:key/qr'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['qr']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['qr']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['qr']>>>
    }
  }
  'api.v1.connections.pairingCode': {
    methods: ["POST"]
    pattern: '/api/v1/connections/:key/pairing-code'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/api').pairingCodeValidator)>>
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/api').pairingCodeValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['pairingCode']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['pairingCode']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['pairingCode']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'api.v1.connections.reconnect': {
    methods: ["POST"]
    pattern: '/api/v1/connections/:key/reconnect'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['reconnect']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['reconnect']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['reconnect']>>>
    }
  }
  'api.v1.connections.close': {
    methods: ["POST"]
    pattern: '/api/v1/connections/:key/close'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['close']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['close']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['close']>>>
    }
  }
  'api.v1.connections.logout': {
    methods: ["POST"]
    pattern: '/api/v1/connections/:key/logout'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['logout']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['logout']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['logout']>>>
    }
  }
  'api.v1.connections.presence': {
    methods: ["POST"]
    pattern: '/api/v1/connections/:key/presence'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/api').presenceValidator)>>
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/api').presenceValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['presence']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['presence']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['presence']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'api.v1.connections.ai.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/connections/:key/ai'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['aiShow']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['aiShow']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['aiShow']>>>
    }
  }
  'api.v1.connections.ai.update': {
    methods: ["PUT"]
    pattern: '/api/v1/connections/:key/ai'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/api').aiSettingsValidator)>>
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/api').aiSettingsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['aiUpdate']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['aiUpdate']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['aiUpdate']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'api.v1.connections.ai.destroy': {
    methods: ["DELETE"]
    pattern: '/api/v1/connections/:key/ai'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['aiDestroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['aiDestroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['aiDestroy']>>>
    }
  }
  'api.v1.connections.ai.test': {
    methods: ["POST"]
    pattern: '/api/v1/connections/:key/ai/test'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['aiTest']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['aiTest']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['aiTest']>>>
    }
  }
  'api.v1.connections.checkNumbers': {
    methods: ["POST"]
    pattern: '/api/v1/connections/:key/numbers/check'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/api').checkNumbersValidator)>>
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/api').checkNumbersValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['checkNumbers']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['checkNumbers']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_connections_controller').default['checkNumbers']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'api.v1.connections.messages.store': {
    methods: ["POST"]
    pattern: '/api/v1/connections/:key/messages'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/api').messageValidators)['reaction']>|InferInput<(typeof import('#validators/api').messageValidators)['edit']>|InferInput<(typeof import('#validators/api').messageValidators)['delete']>|InferInput<(typeof import('#validators/api').messageValidators)['forward']>|InferInput<(typeof import('#validators/api').messageValidators)['album']>|InferInput<(typeof import('#validators/api').messageValidators)['pin']>>
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/api').messageValidators)['reaction']>|InferInput<(typeof import('#validators/api').messageValidators)['edit']>|InferInput<(typeof import('#validators/api').messageValidators)['delete']>|InferInput<(typeof import('#validators/api').messageValidators)['forward']>|InferInput<(typeof import('#validators/api').messageValidators)['album']>|InferInput<(typeof import('#validators/api').messageValidators)['pin']>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_messages_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_messages_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_messages_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'api.v1.connections.chats.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/connections/:key/chats'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/api').listChatsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_chats_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_chats_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_chats_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'api.v1.connections.messages.search': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/connections/:key/messages/search'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/api').searchMessagesValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_messages_controller').default['search']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_messages_controller').default['search']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_messages_controller').default['search']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'api.v1.connections.chats.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/connections/:key/chats/:jid'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { key: ParamValue; jid: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_chats_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_chats_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_chats_controller').default['show']>>>
    }
  }
  'api.v1.connections.chats.update': {
    methods: ["PATCH"]
    pattern: '/api/v1/connections/:key/chats/:jid'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/api').updateChatValidator)>>
      paramsTuple: [ParamValue, ParamValue]
      params: { key: ParamValue; jid: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/api').updateChatValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_chats_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_chats_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_chats_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'api.v1.connections.messages.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/connections/:key/chats/:jid/messages'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { key: ParamValue; jid: ParamValue }
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/api').listMessagesValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_messages_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_messages_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_messages_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'api.v1.connections.chats.read': {
    methods: ["POST"]
    pattern: '/api/v1/connections/:key/chats/:jid/read'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { key: ParamValue; jid: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_messages_controller').default['read']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_messages_controller').default['read']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_messages_controller').default['read']>>>
    }
  }
  'api.v1.connections.messages.transcribe': {
    methods: ["POST"]
    pattern: '/api/v1/connections/:key/chats/:jid/messages/:messageId/transcribe'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/api').transcribeMessageValidator)>>
      paramsTuple: [ParamValue, ParamValue, ParamValue]
      params: { key: ParamValue; jid: ParamValue; messageId: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/api').transcribeMessageValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_messages_controller').default['transcribe']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_messages_controller').default['transcribe']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_messages_controller').default['transcribe']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'api.v1.connections.messages.translate': {
    methods: ["POST"]
    pattern: '/api/v1/connections/:key/chats/:jid/messages/:messageId/translate'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/api').translateMessageValidator)>>
      paramsTuple: [ParamValue, ParamValue, ParamValue]
      params: { key: ParamValue; jid: ParamValue; messageId: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/api').translateMessageValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_messages_controller').default['translate']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_messages_controller').default['translate']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_messages_controller').default['translate']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'api.v1.connections.calls.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/connections/:key/calls'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_calls_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_calls_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_calls_controller').default['index']>>>
    }
  }
  'api.v1.connections.calls.store': {
    methods: ["POST"]
    pattern: '/api/v1/connections/:key/calls'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/api').callPlaceValidator)>>
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/api').callPlaceValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_calls_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_calls_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_calls_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'api.v1.connections.calls.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/connections/:key/calls/:callId'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { key: ParamValue; callId: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_calls_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_calls_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_calls_controller').default['show']>>>
    }
  }
  'api.v1.connections.calls.answer': {
    methods: ["POST"]
    pattern: '/api/v1/connections/:key/calls/:callId/answer'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/api').callAnswerValidator)>>
      paramsTuple: [ParamValue, ParamValue]
      params: { key: ParamValue; callId: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/api').callAnswerValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_calls_controller').default['answer']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_calls_controller').default['answer']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_calls_controller').default['answer']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'api.v1.connections.calls.reject': {
    methods: ["POST"]
    pattern: '/api/v1/connections/:key/calls/:callId/reject'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { key: ParamValue; callId: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_calls_controller').default['reject']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_calls_controller').default['reject']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_calls_controller').default['reject']>>>
    }
  }
  'api.v1.connections.calls.hangup': {
    methods: ["POST"]
    pattern: '/api/v1/connections/:key/calls/:callId/hangup'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { key: ParamValue; callId: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_calls_controller').default['hangup']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_calls_controller').default['hangup']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_calls_controller').default['hangup']>>>
    }
  }
  'api.v1.connections.calls.token': {
    methods: ["POST"]
    pattern: '/api/v1/connections/:key/calls/:callId/token'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { key: ParamValue; callId: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_calls_controller').default['token']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_calls_controller').default['token']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_calls_controller').default['token']>>>
    }
  }
  'api.v1.media': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/media/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/api_messages_controller').default['media']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/api_messages_controller').default['media']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/api_messages_controller').default['media']>>>
    }
  }
  'event_stream': {
    methods: ["GET","HEAD"]
    pattern: '/__transmit/events'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: unknown
      errorResponse: unknown
      rawResponse: ExtractRawResponse<unknown>
    }
  }
  'subscribe': {
    methods: ["POST"]
    pattern: '/__transmit/subscribe'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: unknown
      errorResponse: unknown
      rawResponse: ExtractRawResponse<unknown>
    }
  }
  'unsubscribe': {
    methods: ["POST"]
    pattern: '/__transmit/unsubscribe'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: unknown
      errorResponse: unknown
      rawResponse: ExtractRawResponse<unknown>
    }
  }
}

export namespace Route {
  export type Request<Name extends keyof typeof routes> = RouteWithRegistry.Request<typeof routes, Name>
  export type Response<Name extends keyof typeof routes> = RouteWithRegistry.Response<typeof routes, Name>
  export type Params<Name extends keyof typeof routes> = RouteWithRegistry.Params<typeof routes, Name>
  export type Body<Name extends keyof typeof routes> = RouteWithRegistry.Body<typeof routes, Name>
  export type Query<Name extends keyof typeof routes> = RouteWithRegistry.Query<typeof routes, Name>
  export type Error<Name extends keyof typeof routes> = RouteWithRegistry.Error<typeof routes, Name>
}

export namespace Path {
  export type Request<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Request<typeof routes, M, P>
  export type Response<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Response<typeof routes, M, P>
  export type Params<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Params<typeof routes, M, P>
  export type Body<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Body<typeof routes, M, P>
  export type Query<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Query<typeof routes, M, P>
  export type Error<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Error<typeof routes, M, P>
}
