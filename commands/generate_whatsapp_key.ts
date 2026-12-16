import { randomBytes } from 'node:crypto'
import { BaseCommand, flags } from '@adonisjs/core/ace'
import { EnvEditor } from '@adonisjs/env/editor'
import type { CommandOptions } from '@adonisjs/core/types/ace'

const ENV_KEY = 'WHATSAPP_ENCRYPTION_KEY'

/**
 * Gera a chave AES-256 (32 bytes em base64) usada para criptografar os dados
 * de autenticação do WhatsApp e grava no .env, no estilo do `generate:key`.
 *
 * @example
 * ```
 * node ace generate:whatsapp-key
 * node ace generate:whatsapp-key --show
 * node ace generate:whatsapp-key --force
 * ```
 */
export default class GenerateWhatsappKey extends BaseCommand {
  static commandName = 'generate:whatsapp-key'
  static description = `Gera uma ${ENV_KEY} (AES-256) e grava no .env. Use --show para só exibir`

  static options: CommandOptions = {
    startApp: false,
  }

  @flags.boolean({ description: 'Exibe a chave no terminal em vez de gravar no .env' })
  declare show: boolean

  @flags.boolean({
    description: 'Grava mesmo em produção ou se já existir uma chave (invalida as sessões salvas)',
  })
  declare force: boolean

  async run() {
    const secureKey = randomBytes(32).toString('base64')

    let writeToFile = process.env.NODE_ENV !== 'production'
    if (this.force) writeToFile = true
    if (this.show) writeToFile = false

    if (!writeToFile) {
      this.logger.log(`${ENV_KEY} = ${secureKey}`)
      return
    }

    const editor = await EnvEditor.create(this.app.appRoot)

    /**
     * Trocar a chave torna ilegíveis todas as sessões já salvas no banco
     * (todos os números precisam escanear o QR de novo). Por isso, se já
     * existe uma chave, só sobrescreve com --force ou com confirmação.
     */
    if (this.hasExistingKey(editor) && !this.force) {
      const confirmed = await this.prompt.confirm(
        `${ENV_KEY} já existe. Substituir invalida todas as sessões do WhatsApp salvas. Continuar?`,
        { default: false }
      )
      if (!confirmed) {
        this.logger.info(`${ENV_KEY} mantida sem alterações`)
        return
      }
    }

    editor.add(ENV_KEY, secureKey, true)
    await editor.save()
    this.logger.action(`add ${ENV_KEY} to .env`).succeeded()
  }

  private hasExistingKey(editor: EnvEditor): boolean {
    const envFile = editor.toJSON().find((file) => /(^|[\\/])\.env$/.test(file.path))
    return !!envFile?.contents.some((line) => {
      const match = line.match(new RegExp(`^\\s*${ENV_KEY}\\s*=\\s*(.*)$`))
      return !!match && match[1].replace(/^["']|["']$/g, '').trim() !== ''
    })
  }
}
