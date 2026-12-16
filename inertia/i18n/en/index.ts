/**
 * English catalog: the main language and the source of truth for the keys.
 * Every other locale mirrors this shape (see `Translation` in ../index.ts).
 */
import general from './general'
import whatsapp from './whatsapp'
import connection from './connection'
import chat from './chat'
import calls from './calls'
import logs from './logs'
import apiDocs from './api_docs'
import dashboard from './dashboard'

export default {
  ...general,
  ...whatsapp,
  ...connection,
  ...chat,
  ...calls,
  ...logs,
  ...apiDocs,
  ...dashboard,
}
