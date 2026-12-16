/** Audio transcription and message translation, done by the connection's AI. */
import { requestJson } from '~/lib/http'
import { locale } from '~/i18n'

/** Languages offered in the translate menu (any other one works through the API). */
const LANGUAGES = ['en', 'pt', 'es', 'fr', 'de', 'it', 'nl', 'ru', 'ar', 'hi', 'ja', 'ko', 'zh']

const displayNames = new Map<string, Intl.DisplayNames>()

/** Name of a language in the current interface language (e.g. "es" → "Spanish"). */
export function languageLabel(code: string) {
  let names = displayNames.get(locale.value)
  if (!names) {
    names = new Intl.DisplayNames([locale.value], { type: 'language' })
    displayNames.set(locale.value, names)
  }
  const name = names.of(code) ?? code
  return name.charAt(0).toLocaleUpperCase(locale.value) + name.slice(1)
}

/** Languages for the menu: the interface language first, then the others. */
export function translationLanguages() {
  const own = locale.value.split('-')[0]
  return [own, ...LANGUAGES.filter((code) => code !== own)].map((code) => ({
    code,
    label: languageLabel(code),
  }))
}

const messagePath = (key: string, chatJid: string, messageId: string, action: string) =>
  `/whatsapp/${encodeURIComponent(key)}/chats/${encodeURIComponent(chatJid)}` +
  `/messages/${encodeURIComponent(messageId)}/${action}`

export async function transcribeMessage(
  key: string,
  chatJid: string,
  messageId: string,
  force = false
) {
  const { data } = await requestJson<{ data: { transcript: string } }>(
    'POST',
    messagePath(key, chatJid, messageId, 'transcribe'),
    { force }
  )
  return data.transcript
}

export async function translateMessage(
  key: string,
  chatJid: string,
  messageId: string,
  language: string
) {
  const { data } = await requestJson<{ data: { text: string; source: 'text' | 'transcript' } }>(
    'POST',
    messagePath(key, chatJid, messageId, 'translate'),
    { language }
  )
  return data
}
