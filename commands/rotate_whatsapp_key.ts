import { randomBytes } from 'node:crypto'
import { chmod, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { BaseCommand, flags } from '@adonisjs/core/ace'
import { EnvEditor } from '@adonisjs/env/editor'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'

const ENV_KEY = 'WHATSAPP_ENCRYPTION_KEY'
const BATCH_SIZE = 500

type Row = Record<string, any> & { id: string }

/** Uma coluna criptografada com a chave do WhatsApp. */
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

/**
 * Troca a WHATSAPP_ENCRYPTION_KEY sem perder dados: decifra tudo com a chave
 * atual, cifra com a nova numa única transação e só então grava a nova chave
 * (no .env ou no arquivo de WHATSAPP_ENCRYPTION_KEY_FILE).
 *
 * Proteções:
 *  - pega a trava de todas as sessões no Redis: se o servidor estiver com
 *    alguma conexão aberta, aborta (ele gravaria com a chave antiga);
 *  - tudo ou nada: qualquer dado que não abra com a chave atual cancela a
 *    transação, a não ser com --skip-invalid;
 *  - antes de alterar o banco, a nova chave é salva num arquivo `.pending`.
 *    Se algo falhar depois do commit, ela não se perde, e rodar o comando de
 *    novo reaproveita a chave pendente e conclui a troca.
 *
 * @example
 * ```
 * node ace whatsapp:rotate-key --dry-run
 * node ace whatsapp:rotate-key
 * node ace whatsapp:rotate-key --new-key=<base64>
 * ```
 */
export default class RotateWhatsappKey extends BaseCommand {
  static commandName = 'whatsapp:rotate-key'
  static description = `Troca a ${ENV_KEY} recriptografando os dados salvos com a nova chave`

  static options: CommandOptions = {
    startApp: true,
  }

  @flags.string({ description: 'Nova chave (32 bytes em base64). Sem ela, uma é gerada' })
  declare newKey?: string

  @flags.boolean({ description: 'Só confere se todos os dados abrem com a chave atual' })
  declare dryRun: boolean

  @flags.boolean({ description: 'Não pede confirmação' })
  declare force: boolean

  @flags.boolean({
    description: 'Ignora (e mantém como estão) dados que não abrem com nenhuma das chaves',
  })
  declare skipInvalid: boolean

  async run() {
    const cipher = await import('#services/whatsapp/auth_cipher')
    const { default: db } = await import('@adonisjs/lucid/services/db')

    const current = cipher.resolveKey()
    const oldKey = cipher.parseKey(current.value)
    const pendingPath = this.pendingPath(current.source)

    // Chave nova: a pendente de uma execução anterior tem prioridade.
    const pending = await readFile(pendingPath, 'utf8').then(
      (v) => v.trim(),
      () => ''
    )
    if (pending && this.newKey && pending !== this.newKey.trim()) {
      this.logger.error(
        `Existe uma troca pendente com outra chave (${pendingPath}). Rode sem --new-key para concluí-la.`
      )
      this.exitCode = 1
      return
    }
    const newValue = pending || this.newKey?.trim() || randomBytes(32).toString('base64')
    const newKey = cipher.parseKey(newValue, '--new-key')
    if (newKey.equals(oldKey)) {
      this.logger.error('A nova chave é igual à atual')
      this.exitCode = 1
      return
    }
    if (pending) this.logger.info(`Retomando a troca pendente salva em ${pendingPath}`)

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
    ]

    const persistable = await this.canPersist(current.source)
    this.logger.info(`Chave atual lida de: ${this.describe(current.source)}`)
    if (!persistable && !this.dryRun) {
      this.logger.warning(
        `A chave atual vem do ambiente do processo, não do .env: a nova chave terá de ser ` +
          `configurada por você onde a ${ENV_KEY} é definida (ela será exibida e salva em ${pendingPath}).`
      )
    }

    if (!this.dryRun && !this.force) {
      const ok = await this.prompt.confirm(
        'Pare o servidor antes de continuar. Recriptografar os dados do WhatsApp com a nova chave?',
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

    // Pendente criado nesta execução: apagado se o banco não chegar a mudar.
    let createdPending = false
    let committed = false
    try {
      if (!this.dryRun && !pending) {
        await this.writeSecret(pendingPath, newValue)
        createdPending = true
      }

      const totals: Totals = { reencrypted: 0, alreadyNew: 0, invalid: [] }
      const run = async (trx: TransactionClientContract) => {
        for (const target of targets) {
          const before = { ...totals, invalid: totals.invalid.length }
          await this.processTarget(trx, target, totals, {
            decrypt: (payload, aad) => cipher.decryptWith(oldKey, payload, aad),
            isNew: (payload, aad) => {
              try {
                cipher.decryptWith(newKey, payload, aad)
                return true
              } catch {
                return false
              }
            },
            encrypt: (plain, aad) => cipher.encryptWith(newKey, plain, aad),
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

      this.logger.success(`${totals.reencrypted} dado(s) recriptografado(s) com a nova chave`)
      await this.persist(current.source, newValue, pendingPath)
    } catch (error) {
      this.logger.error(error instanceof Error ? error.message : String(error))
      if (createdPending && !committed) await rm(pendingPath, { force: true })
      this.exitCode = 1
    } finally {
      await locks.release()
    }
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

  /** Grava a nova chave onde a atual está configurada. */
  private async persist(
    source: { type: 'env' } | { type: 'file'; path: string },
    value: string,
    pendingPath: string
  ) {
    if (source.type === 'file') {
      await this.writeSecret(source.path, value)
      this.logger.action(`update ${source.path}`).succeeded()
    } else if (await this.canPersist(source)) {
      const editor = await EnvEditor.create(this.app.appRoot)
      editor.add(ENV_KEY, value, true)
      await editor.save()
      this.logger.action(`update ${ENV_KEY} in .env`).succeeded()
    } else {
      this.logger.warning(
        `Configure a nova chave onde a ${ENV_KEY} é definida antes de subir o servidor:\n` +
          `  ${ENV_KEY}=${value}\n` +
          `Ela continua salva em ${pendingPath} até você apagar o arquivo.`
      )
      return
    }

    await rm(pendingPath, { force: true })
    this.logger.info('Reinicie o servidor para usar a nova chave')
  }

  /**
   * A chave atual pode ser regravada por aqui? Sim se vem de arquivo, ou se
   * está no .env com o mesmo valor em uso (senão ela vem do ambiente do
   * processo, que tem prioridade sobre o .env, e gravar lá não adiantaria).
   */
  private async canPersist(source: { type: 'env' } | { type: 'file'; path: string }) {
    if (source.type === 'file') return true
    const { resolveKey } = await import('#services/whatsapp/auth_cipher')
    const editor = await EnvEditor.create(this.app.appRoot).catch(() => null)
    const envFile = editor?.toJSON().find((file) => /(^|[\\/])\.env$/.test(file.path))
    const line = envFile?.contents
      .map((l) => l.match(new RegExp(`^\\s*${ENV_KEY}\\s*=\\s*(.*)$`)))
      .find(Boolean)
    const value = line?.[1].trim().replace(/^(["'])(.*)\1$/, '$2')
    return !!value && value === resolveKey().value
  }

  private pendingPath(source: { type: 'env' } | { type: 'file'; path: string }) {
    return source.type === 'file'
      ? `${source.path}.pending`
      : this.app.makePath('storage', 'whatsapp_encryption_key.pending')
  }

  private describe(source: { type: 'env' } | { type: 'file'; path: string }) {
    return source.type === 'file' ? source.path : ENV_KEY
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
