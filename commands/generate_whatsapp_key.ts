import { randomBytes } from 'node:crypto'
import { chmod, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { BaseCommand, flags } from '@adonisjs/core/ace'
import { EnvEditor } from '@adonisjs/env/editor'
import type { CommandOptions } from '@adonisjs/core/types/ace'

/**
 * As duas chaves do WhatsApp (espelho de `KEY_SPECS` em `auth_cipher.ts`, que
 * não é importado aqui porque este comando roda sem subir a aplicação).
 */
const KEYS = [
  {
    env: 'WHATSAPP_ENCRYPTION_KEY',
    file: 'WHATSAPP_ENCRYPTION_KEY_FILE',
    loses: 'todas as sessões do WhatsApp salvas (será preciso parear de novo)',
  },
  {
    env: 'WHATSAPP_MESSAGE_ENCRYPTION_KEY',
    file: 'WHATSAPP_MESSAGE_ENCRYPTION_KEY_FILE',
    loses: 'o conteúdo de todas as mensagens salvas',
  },
] as const

type KeySpec = (typeof KEYS)[number]

/** Onde cada chave é gravada: no arquivo de `*_FILE` (Docker) ou no .env. */
type Destination = { type: 'file'; path: string } | { type: 'env' }

/**
 * Gera as duas chaves AES-256 (32 bytes em base64) do WhatsApp, sempre
 * diferentes entre si, no estilo do `generate:key`:
 *  - `WHATSAPP_ENCRYPTION_KEY`: credenciais das sessões e chaves de API;
 *  - `WHATSAPP_MESSAGE_ENCRYPTION_KEY`: conteúdo das mensagens e busca.
 *
 * Cada uma vai para o arquivo indicado em `*_FILE`, se a variável existir
 * (Docker), ou para o .env. Uma chave que já existe só é trocada com
 * confirmação (ou --force): trocar sem `whatsapp:rotate-key` torna ilegível
 * o que ela protege.
 *
 * @example
 * ```
 * node ace generate:whatsapp-key
 * node ace generate:whatsapp-key --show
 * node ace generate:whatsapp-key --missing
 * node ace generate:whatsapp-key --force
 * ```
 */
export default class GenerateWhatsappKey extends BaseCommand {
  static commandName = 'generate:whatsapp-key'
  static description =
    'Gera as chaves do WhatsApp (sessões e mensagens, uma diferente da outra) e grava no .env. Use --show para só exibir'

  static options: CommandOptions = {
    startApp: false,
  }

  @flags.boolean({ description: 'Exibe as chaves no terminal em vez de gravar' })
  declare show: boolean

  @flags.boolean({
    description: 'Grava só as chaves que ainda não existem, sem perguntar (usado no Docker)',
  })
  declare missing: boolean

  @flags.boolean({
    description:
      'Grava mesmo em produção ou se já existirem chaves, sem perguntar (invalida os dados salvos)',
  })
  declare force: boolean

  async run() {
    const values = generateDistinctKeys(KEYS.length)

    if (this.show) {
      KEYS.forEach((spec, i) => this.logger.log(`${spec.env} = ${values[i]}`))
      return
    }

    const editor = await EnvEditor.create(this.app.appRoot)
    let envChanged = false

    for (const [i, spec] of KEYS.entries()) {
      const destination = this.destinationOf(spec)

      // Em produção, o .env só é alterado com --force (o arquivo do Docker é o caminho normal).
      if (
        destination.type === 'env' &&
        process.env.NODE_ENV === 'production' &&
        !this.force &&
        !this.missing
      ) {
        this.logger.log(`${spec.env} = ${values[i]}`)
        continue
      }

      if (await this.hasKey(spec, destination, editor)) {
        if (this.missing) {
          this.logger.info(`${spec.env} já existe, mantida`)
          continue
        }
        if (!this.force) {
          const confirmed = await this.prompt.confirm(
            `${spec.env} já existe. Substituir torna ilegível ${spec.loses}. Continuar?`,
            { default: false }
          )
          if (!confirmed) {
            this.logger.info(`${spec.env} mantida sem alterações`)
            continue
          }
        }
      }

      if (destination.type === 'file') {
        await writeSecret(destination.path, values[i])
        this.logger.action(`write ${spec.env} to ${destination.path}`).succeeded()
      } else {
        editor.add(spec.env, values[i], true)
        envChanged = true
        this.logger.action(`add ${spec.env} to .env`).succeeded()
      }
    }

    if (envChanged) await editor.save()
  }

  /** `*_FILE` definido (e a chave não veio pronta no ambiente): grava no arquivo. */
  private destinationOf(spec: KeySpec): Destination {
    const path = process.env[spec.file]?.trim()
    return path && !process.env[spec.env]?.trim() ? { type: 'file', path } : { type: 'env' }
  }

  private async hasKey(spec: KeySpec, destination: Destination, editor: EnvEditor) {
    if (process.env[spec.env]?.trim()) return true
    if (destination.type === 'file') {
      const content = await readFile(destination.path, 'utf8').catch(() => '')
      return content.trim() !== ''
    }
    const envFile = editor.toJSON().find((file) => /(^|[\\/])\.env$/.test(file.path))
    return !!envFile?.contents.some((line) => {
      const match = line.match(new RegExp(`^\\s*${spec.env}\\s*=\\s*(.*)$`))
      return !!match && match[1].replace(/^["']|["']$/g, '').trim() !== ''
    })
  }
}

/** `count` chaves de 32 bytes em base64, todas diferentes entre si. */
function generateDistinctKeys(count: number) {
  const keys = new Set<string>()
  while (keys.size < count) keys.add(randomBytes(32).toString('base64'))
  return [...keys]
}

/** Grava um segredo de forma atômica, legível só pelo dono. */
async function writeSecret(path: string, value: string) {
  await mkdir(dirname(path), { recursive: true })
  const tmp = `${path}.tmp`
  await writeFile(tmp, value, { mode: 0o600 })
  await chmod(tmp, 0o600).catch(() => {})
  await rename(tmp, path)
}
