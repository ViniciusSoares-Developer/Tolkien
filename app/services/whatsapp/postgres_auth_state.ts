import db from '@adonisjs/lucid/services/db'
import {
  BufferJSON,
  initAuthCreds,
  proto,
  type AuthenticationCreds,
  type AuthenticationState,
  type SignalDataSet,
  type SignalDataTypeMap,
} from 'baileys'
import WhatsappAuthKey from '#models/whatsapp_auth_key'
import WhatsappSession from '#models/whatsapp_session'
import { authAad, decrypt, encrypt } from './auth_cipher.js'

/**
 * Converte para JSON (Buffers/Uint8Arrays via BufferJSON, como o
 * `useMultiFileAuthState` do Baileys) e criptografa com AES-256-GCM.
 * O `aad` amarra o valor à linha de onde veio.
 */
const seal = (value: unknown, aad: string) =>
  encrypt(JSON.stringify(value, BufferJSON.replacer), aad)
const open = <T>(payload: string, aad: string): T =>
  JSON.parse(decrypt(payload, aad), BufferJSON.reviver)

const credsAad = authAad.creds
const keyAad = authAad.signalKey

/**
 * Auth state do Baileys persistido no PostgreSQL. Cada conexão é isolada
 * pela sua `sessionKey`.
 */
export async function usePostgresAuthState(sessionKey: string): Promise<{
  state: AuthenticationState
  saveCreds: () => Promise<void>
}> {
  const session = await WhatsappSession.query().where('key', sessionKey).select('creds').first()
  const creds: AuthenticationCreds = session?.creds
    ? open(session.creds, credsAad(sessionKey))
    : initAuthCreds()

  // Chamado a cada mudança de credencial: um único UPDATE, sem ler antes.
  const saveCreds = async () => {
    await WhatsappSession.query()
      .where('key', sessionKey)
      .update({ creds: seal(creds, credsAad(sessionKey)), updated_at: new Date() })
  }

  const state: AuthenticationState = {
    creds,
    keys: {
      get: async <T extends keyof SignalDataTypeMap>(type: T, ids: string[]) => {
        const data: { [id: string]: SignalDataTypeMap[T] } = {}
        if (!ids.length) return data

        const keys = await WhatsappAuthKey.forSession(sessionKey)
          .where('type', type)
          .whereIn('key_id', ids)
          .select('key_id', 'value')

        for (const key of keys) {
          let value = open<any>(key.value, keyAad(sessionKey, type, key.keyId))
          if (type === 'app-state-sync-key' && value) {
            value = proto.Message.AppStateSyncKeyData.fromObject(value)
          }
          data[key.keyId] = value
        }
        return data
      },

      set: async (data: SignalDataSet) => {
        const upserts: { session_key: string; type: string; key_id: string; value: string }[] = []
        const deletions: { type: string; keyId: string }[] = []

        for (const type in data) {
          const entries = data[type as keyof SignalDataTypeMap]!
          for (const keyId in entries) {
            const value = entries[keyId]
            if (value) {
              upserts.push({
                session_key: sessionKey,
                type,
                key_id: keyId,
                value: seal(value, keyAad(sessionKey, type, keyId)),
              })
            } else {
              deletions.push({ type, keyId })
            }
          }
        }

        // Upsert em lote (um INSERT ... ON CONFLICT) direto no query builder:
        // o Signal grava centenas de chaves de uma vez.
        await db.transaction(async (trx) => {
          if (upserts.length) {
            await trx
              .knexQuery()
              .table(WhatsappAuthKey.table)
              .insert(upserts)
              .onConflict(['session_key', 'type', 'key_id'])
              .merge(['value'])
          }
          for (const { type, keyId } of deletions) {
            await WhatsappAuthKey.forSession(sessionKey)
              .useTransaction(trx)
              .where({ type, key_id: keyId })
              .delete()
          }
        })
      },

      clear: async () => {
        await WhatsappAuthKey.forSession(sessionKey).delete()
      },
    },
  }

  return { state, saveCreds }
}
