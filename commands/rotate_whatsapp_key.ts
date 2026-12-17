import { randomBytes } from 'node:crypto'
import { chmod, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { BaseCommand, flags } from '@adonisjs/core/ace'
import { EnvEditor } from '@adonisjs/env/editor'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import type { KeyKind, KeySource } from '#services/whatsapp/auth_cipher'
import type { MessageField, MessageKeys } from '#services/whatsapp/message_cipher'

const BATCH_SIZE = 500

type Row = Record<string, any> & { id: string }

/** Uma coluna criptografada com a chave das sessões. */
interface Target {
  label: string
  table: string
  column: string
  select: string[]
  aad: (row: Row) => string
}

interface Totals {
  reencrypted: number
  alreadyNew: number
  invalid: { table: string; id: string }[]
}

/** A troca de uma das chaves: valor atual, novo e onde ele é gravado. */
interface KeyPlan {
  kind: KeyKind
  env: string
  source: KeySource
  oldKey: Buffer
  newValue: string
  newKey: Buffer
  pendingPath: string
  /** A nova chave veio de um `.pending` de uma execução anterior. */
  resumed: boolean
}

/**
 * Troca as chaves do WhatsApp sem perder dados: decifra tudo com as chaves
 * atuais, cifra com as novas numa única transação e só então grava as novas
 * chaves (no .env ou nos arquivos de `*_FILE`). São duas chaves, uma
 * diferente da outra:
 *  - `WHATSAPP_ENCRYPTION_KEY` (sessões): credenciais, chaves Signal e chaves
 *    de API da IA;
 *  - `WHATSAPP_MESSAGE_ENCRYPTION_KEY` (mensagens): conteúdo das mensagens,
 *    recriptografado, e o blind index da busca, recalculado.
 *
 * Por padrão troca as duas; `--only=session` ou `--only=message` troca uma.
 *
 * Proteções:
 *  - pega a trava de todas as sessões no Redis: se o servidor estiver com
 *    alguma conexão aberta, aborta (ele gravaria com a chave antiga);
 *  - tudo ou nada: qualquer dado que não abra com a chave atual cancela a
 *    transação, a não ser com --skip-invalid;
 *  - antes de alterar o banco, cada nova chave é salva num arquivo `.pending`.
 *    Se algo falhar depois do commit, ela não se perde, e rodar o comando de
 *    novo reaproveita a chave pendente e conclui a troca.
 *
 * @example
 * ```
 * node ace whatsapp:rotate-key --dry-run
 * node ace whatsapp:rotate-key
 * node ace whatsapp:rotate-key --only=message
 * node ace whatsapp:rotate-key --new-key=<base64> --new-message-key=<base64>
 * ```
 */
export default class RotateWhatsappKey extends BaseCommand {
  static commandName = 'whatsapp:rotate-key'
  static description =
    'Troca as chaves do WhatsApp (sessões e mensagens) recriptografando os dados salvos'

  static options: CommandOptions = {
    startApp: true,
  }

  @flags.string({
    description: 'Nova chave das sessões (32 bytes em base64). Sem ela, uma é gerada',
  })
  declare newKey?: string

  @flags.string({
    description: 'Nova chave das mensagens (32 bytes em base64). Sem ela, uma é gerada',
  })
  declare newMessageKey?: string

  @flags.string({ description: 'Troca só uma das chaves: session ou message' })
  declare only?: string

  @flags.boolean({ description: 'Só confere se todos os dados abrem com as chaves atuais' })
  declare dryRun: boolean

  @flags.boolean({ description: 'Não pede confirmação' })
  declare force: boolean

  @flags.boolean({
    description: 'Ignora (e mantém como estão) dados que não abrem com nenhuma das chaves',
  })
  declare skipInvalid: boolean

  async run() {
    const cipher = await import('#services/whatsapp/auth_cipher')
    const messageCipher = await import('#services/whatsapp/message_cipher')
    const { default: db } = await import('@adonisjs/lucid/services/db')

    if (this.only && !cipher.KEY_KINDS.includes(this.only as KeyKind)) {
      this.logger.error(`--only deve ser ${cipher.KEY_KINDS.join(' ou ')}`)
      this.exitCode = 1
      return
    }
    const kinds = this.only ? [this.only as KeyKind] : cipher.KEY_KINDS

    const plans = await this.planKeys(cipher, kinds)
    if (!plans) {
      this.exitCode = 1
      return
    }
    const session = plans.find((p) => p.kind === 'session')
    const message = plans.find((p) => p.kind === 'message')

    const targets: Target[] = [
      {
        label: 'credenciais das sessões',
        table: 'whatsapp_sessions',
        column: 'creds',
        select: ['id', 'key'],
        aad: (row) => cipher.authAad.creds(row.key),
      },
      {
        label: 'chaves Signal',
        table: 'whatsapp_auth_keys',
        column: 'value',
        select: ['id', 'session_key', 'type', 'key_id'],
        aad: (row) => cipher.authAad.signalKey(row.session_key, row.type, row.key_id),
      },
      {
        label: 'chaves de API de IA',
        table: 'whatsapp_ai_settings',
        column: 'api_key',
        select: ['id', 'session_key'],
        aad: (row) => cipher.authAad.aiKey(row.session_key),
      },
      {
        label: 'chaves de API de transcrição',
        table: 'whatsapp_ai_settings',
        column: 'transcription_api_key',
        select: ['id', 'session_key'],
        aad: (row) => cipher.authAad.transcriptionKey(row.session_key),
      },
    ]

    for (const plan of plans) {
      this.logger.info(
        `${cipher.KEY_SPECS[plan.kind].label} lida de: ${this.describe(plan)}` +
          (plan.resumed ? ` (retomando a troca pendente em ${plan.pendingPath})` : '')
      )
      if (!this.dryRun && !(await this.canPersist(plan, cipher))) {
        this.logger.warning(
          `A ${plan.env} vem do ambiente do processo, não do .env: a nova chave terá de ser ` +
            `configurada por você onde ela é definida (será exibida e salva em ${plan.pendingPath}).`
        )
      }
    }

    if (!this.dryRun && !this.force) {
      const ok = await this.prompt.confirm(
        `Pare o servidor antes de continuar. Recriptografar os dados do WhatsApp com ` +
          `${plans.length > 1 ? 'as novas chaves' : 'a nova chave'}?`,
        { default: false }
      )
      if (!ok) return
    }

    // Trava das sessões: garante que nenhum servidor está com conexões abertas.
    const locks = await this.lockSessions(db)
    if (!locks) {
      this.exitCode = 1
      return
    }

    // Pendentes criados nesta execução: apagados se o banco não chegar a mudar.
    const createdPending: string[] = []
    let committed = false
    try {
      if (!this.dryRun) {
        for (const plan of plans) {
          if (plan.resumed) continue
          await this.writeSecret(plan.pendingPath, plan.newValue)
          createdPending.push(plan.pendingPath)
        }
      }

      const totals: Totals = { reencrypted: 0, alreadyNew: 0, invalid: [] }
      const run = async (trx: TransactionClientContract) => {
        if (session) {
          for (const target of targets) {
            const before = { ...totals, invalid: totals.invalid.length }
            await this.processTarget(trx, target, totals, {
              decrypt: (payload, aad) => cipher.decryptWith(session.oldKey, payload, aad),
              isNew: (payload, aad) => {
                try {
                  cipher.decryptWith(session.newKey, payload, aad)
                  return true
                } catch {
                  return false
                }
              },
              encrypt: (plain, aad) => cipher.encryptWith(session.newKey, plain, aad),
            })
            this.logger.log(
              `  ${target.label}: ${totals.reencrypted - before.reencrypted} recriptografado(s)` +
                (totals.alreadyNew - before.alreadyNew
                  ? `, ${totals.alreadyNew - before.alreadyNew} já com a nova chave`
                  : '') +
                (totals.invalid.length - before.invalid
                  ? `, ${totals.invalid.length - before.invalid} ilegível(is)`
                  : '')
            )
          }
        }

        if (message) {
          const before = { ...totals, invalid: totals.invalid.length }
          await this.processMessages(trx, totals, messageCipher, {
            old: messageCipher.deriveMessageKeys(message.oldKey),
            new: messageCipher.deriveMessageKeys(message.newKey),
          })
          this.logger.log(
            `  conteúdo das mensagens: ${totals.reencrypted - before.reencrypted} mensagem(ns) recriptografada(s)` +
              (totals.alreadyNew - before.alreadyNew
                ? `, ${totals.alreadyNew - before.alreadyNew} campo(s) já com a nova chave`
                : '') +
              (totals.invalid.length - before.invalid
                ? `, ${totals.invalid.length - before.invalid} ilegível(is)`
                : '')
          )
        }

        if (totals.invalid.length && !this.skipInvalid) {
          for (const { table, id } of totals.invalid.slice(0, 10)) {
            this.logger.error(`  ilegível: ${table} id=${id}`)
          }
          throw new Error(
            `${totals.invalid.length} dado(s) não abrem nem com a chave atual nem com a nova. ` +
              'Nada foi alterado. Use --skip-invalid para mantê-los como estão.'
          )
        }
        if (this.dryRun) throw new DryRun()
      }

      try {
        await db.transaction(run)
        committed = true
      } catch (error) {
        if (error instanceof DryRun) {
          this.logger.success(
            `Simulação: ${totals.reencrypted} dado(s) seriam recriptografados` +
              (totals.invalid.length ? `, ${totals.invalid.length} ilegível(is)` : '') +
              '. Nada foi alterado.'
          )
          return
        }
        throw error
      }

      this.logger.success(`${totals.reencrypted} dado(s) recriptografado(s) com as novas chaves`)
      let persistedAll = true
      for (const plan of plans) persistedAll = (await this.persist(plan, cipher)) && persistedAll
      if (persistedAll) this.logger.info('Reinicie o servidor para usar as novas chaves')
    } catch (error) {
      this.logger.error(error instanceof Error ? error.message : String(error))
      if (!committed) for (const path of createdPending) await rm(path, { force: true })
      this.exitCode = 1
    } finally {
      await locks.release()
    }
  }

  /**
   * Monta a troca de cada chave: a nova vem do `.pending` de uma execução
   * anterior, da flag ou é gerada. As chaves novas têm de ser diferentes das
   * atuais e uma da outra (inclusive da chave que não está sendo trocada).
   */
  private async planKeys(
    cipher: typeof import('#services/whatsapp/auth_cipher'),
    kinds: KeyKind[]
  ): Promise<KeyPlan[] | null> {
    const flagOf: Record<KeyKind, { name: string; value?: string }> = {
      session: { name: '--new-key', value: this.newKey?.trim() },
      message: { name: '--new-message-key', value: this.newMessageKey?.trim() },
    }
    const current = Object.fromEntries(
      cipher.KEY_KINDS.map((kind) => [kind, cipher.resolveKey(kind)])
    ) as Record<KeyKind, ReturnType<typeof cipher.resolveKey>>

    const plans: KeyPlan[] = []
    const taken = new Set<string>()
    for (const kind of cipher.KEY_KINDS) {
      if (!kinds.includes(kind)) taken.add(cipher.parseKey(current[kind].value).toString('hex'))
    }

    for (const kind of kinds) {
      const env = cipher.KEY_SPECS[kind].env
      const flag = flagOf[kind]
      const source = current[kind].source
      const oldKey = cipher.parseKey(current[kind].value, env)
      const pendingPath = this.pendingPath(kind, source)
      const pending = await readFile(pendingPath, 'utf8').then(
        (v) => v.trim(),
        () => ''
      )
      if (pending && flag.value && pending !== flag.value) {
        this.logger.error(
          `Existe uma troca pendente da ${env} com outra chave (${pendingPath}). Rode sem ${flag.name} para concluí-la.`
        )
        return null
      }

      let newValue = pending || flag.value
      if (!newValue) {
        do newValue = randomBytes(32).toString('base64')
        while (taken.has(Buffer.from(newValue, 'base64').toString('hex')))
      }
      const newKey = cipher.parseKey(newValue, pending ? pendingPath : flag.name)
      if (newKey.equals(oldKey)) {
        this.logger.error(`A nova ${env} é igual à atual`)
        return null
      }
      if (taken.has(newKey.toString('hex'))) {
        this.logger.error(`A nova ${env} é igual à outra chave do WhatsApp: use chaves diferentes`)
        return null
      }
      taken.add(newKey.toString('hex'))
      plans.push({ kind, env, source, oldKey, newValue, newKey, pendingPath, resumed: !!pending })
    }
    return plans
  }

  /** Lê em lotes, recriptografa e grava em lote, tudo na transação. */
  private async processTarget(
    trx: TransactionClientContract,
    target: Target,
    totals: Totals,
    ops: {
      decrypt: (payload: string, aad: string) => string
      isNew: (payload: string, aad: string) => boolean
      encrypt: (plain: string, aad: string) => string
    }
  ) {
    let lastId: string | undefined

    while (true) {
      const query = trx
        .from(target.table)
        .select([...target.select, target.column])
        .whereNotNull(target.column)
        .orderBy('id')
        .limit(BATCH_SIZE)
        .forUpdate()
      if (lastId) query.where('id', '>', lastId)

      const rows: Row[] = await query
      if (!rows.length) break
      lastId = rows[rows.length - 1].id

      const updates: [string, string][] = []
      for (const row of rows) {
        const payload = row[target.column] as string
        const aad = target.aad(row)
        try {
          updates.push([row.id, ops.encrypt(ops.decrypt(payload, aad), aad)])
        } catch {
          if (ops.isNew(payload, aad)) totals.alreadyNew++
          else totals.invalid.push({ table: target.table, id: row.id })
        }
      }

      if (updates.length && !this.dryRun) {
        await trx.rawQuery(
          `UPDATE ${target.table} AS t SET ${target.column} = v.value
           FROM (VALUES ${updates.map(() => '(?::uuid, ?)').join(', ')}) AS v(id, value)
           WHERE t.id = v.id`,
          updates.flat()
        )
      }
      totals.reencrypted += updates.length
    }
  }

  /**
   * Mensagens: recriptografa texto, transcrição e `raw` com a chave derivada
   * da nova chave mestra e recalcula o blind index do texto (o HMAC também
   * muda com a chave). Campos que já abrem com a nova chave são mantidos, e o
   * índice é sempre recalculado: rodar de novo depois de uma falha é seguro.
   */
  private async processMessages(
    trx: TransactionClientContract,
    totals: Totals,
    mc: typeof import('#services/whatsapp/message_cipher'),
    keys: { old: MessageKeys; new: MessageKeys }
  ) {
    const fields = Object.entries(mc.MESSAGE_FIELD_COLUMNS) as [MessageField, string][]
    const columns = fields.map(([, column]) => column)
    let lastId: string | undefined

    while (true) {
      const query = trx
        .from('whatsapp_messages')
        .select('id', 'session_key', 'chat_jid', 'message_id', 'from_me', mc.BLIND_INDEX_COLUMN)
        .select(columns)
        .where((w) => columns.forEach((c) => w.orWhereNotNull(c)))
        .orderBy('id')
        .limit(BATCH_SIZE)
        .forUpdate()
      if (lastId) query.where('id', '>', lastId)

      const rows: Row[] = await query
      if (!rows.length) break
      lastId = rows[rows.length - 1].id

      const updates: (string | string[] | null)[][] = []
      for (const row of rows) {
        const ref = mc.refOfRow(row)
        const values: Record<string, string | null> = {}
        let text: string | null | undefined
        let changed = false

        for (const [field, column] of fields) {
          const payload = row[column] as string | null
          values[column] = payload
          if (payload === null) {
            if (field === 'text') text = null
            continue
          }
          try {
            const plain = mc.openWith(keys.old, field, ref, payload)
            values[column] = mc.sealWith(keys.new, field, ref, plain)
            if (field === 'text') text = plain
            changed = true
          } catch {
            try {
              const plain = mc.openWith(keys.new, field, ref, payload)
              if (field === 'text') text = plain
              totals.alreadyNew++
            } catch {
              totals.invalid.push({ table: 'whatsapp_messages', id: row.id })
            }
          }
        }

        // Texto ilegível (undefined): mantém o índice como está.
        const index =
          text === undefined
            ? (row[mc.BLIND_INDEX_COLUMN] as string[] | null)
            : mc.blindIndexWith(keys.new, ref.sessionKey, text)
        if (changed || text !== undefined) {
          updates.push([row.id, ...columns.map((c) => values[c]), index])
        }
        if (changed) totals.reencrypted++
      }

      if (updates.length && !this.dryRun) {
        await trx.rawQuery(
          `UPDATE whatsapp_messages AS t SET
             ${columns.map((c) => `${c} = v.${c}`).join(', ')},
             ${mc.BLIND_INDEX_COLUMN} = v.blind_index
           FROM (VALUES ${updates.map(() => `(?::uuid, ${columns.map(() => '?::text').join(', ')}, ?::text[])`).join(', ')})
             AS v(id, ${columns.join(', ')}, blind_index)
           WHERE t.id = v.id`,
          // null e text[] são aceitos pelo pg; o tipo do knex é que não os lista.
          updates.flat() as string[]
        )
      }
    }
  }

  /** Pega a trava no Redis de todas as sessões; falha se alguma estiver em uso. */
  private async lockSessions(db: (typeof import('@adonisjs/lucid/services/db'))['default']) {
    const { sessionLocks, waitForRedis } = await import('#services/whatsapp/whatsapp_redis')
    const { default: whatsappConfig } = await import('#config/whatsapp')

    const sessions: { key: string }[] = await db.from('whatsapp_sessions').select('key')
    const keys = sessions.map((r) => r.key)
    const acquired: string[] = []
    const releaseAll = () => Promise.all(acquired.map((k) => sessionLocks.release(k)))

    if (!(await waitForRedis(5_000))) {
      if (!this.force) {
        this.logger.error(
          'Redis indisponível: não dá para confirmar que o servidor está parado. ' +
            'Pare o servidor e use --force para continuar sem a trava.'
        )
        return null
      }
      this.logger.warning('Redis indisponível: seguindo sem a trava das sessões (--force)')
      return { release: async () => {} }
    }

    for (const key of keys) {
      const result = await sessionLocks.acquire(key)
      if (result === 'held') {
        await releaseAll()
        const seconds = Math.ceil((await sessionLocks.remainingMs(key)) / 1000)
        this.logger.error(
          `A sessão ${key} está aberta em outro processo. Pare o servidor e tente de novo ` +
            `(se ele já parou, a trava expira em ~${seconds}s).`
        )
        return null
      }
      if (result === 'acquired') acquired.push(key)
    }

    // Renova as travas enquanto a transação roda.
    const renewer = setInterval(
      () => void sessionLocks.renew(acquired),
      Math.floor(whatsappConfig.reconnect.lockTtlMs / 3)
    )
    return {
      release: async () => {
        clearInterval(renewer)
        await releaseAll()
      },
    }
  }

  /** Grava a nova chave onde a atual está configurada. Devolve se conseguiu. */
  private async persist(plan: KeyPlan, cipher: typeof import('#services/whatsapp/auth_cipher')) {
    if (plan.source.type === 'file') {
      await this.writeSecret(plan.source.path, plan.newValue)
      this.logger.action(`update ${plan.source.path}`).succeeded()
    } else if (await this.canPersist(plan, cipher)) {
      const editor = await EnvEditor.create(this.app.appRoot)
      editor.add(plan.env, plan.newValue, true)
      await editor.save()
      this.logger.action(`update ${plan.env} in .env`).succeeded()
    } else {
      this.logger.warning(
        `Configure a nova chave onde a ${plan.env} é definida antes de subir o servidor:\n` +
          `  ${plan.env}=${plan.newValue}\n` +
          `Ela continua salva em ${plan.pendingPath} até você apagar o arquivo.`
      )
      return false
    }

    await rm(plan.pendingPath, { force: true })
    return true
  }

  /**
   * A chave atual pode ser regravada por aqui? Sim se vem de arquivo, ou se
   * está no .env com o mesmo valor em uso (senão ela vem do ambiente do
   * processo, que tem prioridade sobre o .env, e gravar lá não adiantaria).
   */
  private async canPersist(plan: KeyPlan, cipher: typeof import('#services/whatsapp/auth_cipher')) {
    if (plan.source.type === 'file') return true
    const editor = await EnvEditor.create(this.app.appRoot).catch(() => null)
    const envFile = editor?.toJSON().find((file) => /(^|[\\/])\.env$/.test(file.path))
    const line = envFile?.contents
      .map((l) => l.match(new RegExp(`^\\s*${plan.env}\\s*=\\s*(.*)$`)))
      .find(Boolean)
    const value = line?.[1].trim().replace(/^(["'])(.*)\1$/, '$2')
    return !!value && value === cipher.resolveKey(plan.kind).value
  }

  private pendingPath(kind: KeyKind, source: KeySource) {
    const name = kind === 'session' ? 'whatsapp_encryption_key' : 'whatsapp_message_encryption_key'
    return source.type === 'file'
      ? `${source.path}.pending`
      : this.app.makePath('storage', `${name}.pending`)
  }

  private describe(plan: KeyPlan) {
    return plan.source.type === 'file' ? plan.source.path : plan.env
  }

  /** Grava um segredo de forma atômica, legível só pelo dono. */
  private async writeSecret(path: string, value: string) {
    await mkdir(dirname(path), { recursive: true })
    const tmp = `${path}.tmp`
    await writeFile(tmp, value, { mode: 0o600 })
    await chmod(tmp, 0o600).catch(() => {})
    await rename(tmp, path)
  }
}

class DryRun extends Error {}
