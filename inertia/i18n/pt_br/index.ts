/** Catálogo em português do Brasil: mesmas chaves do catálogo em inglês. */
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
