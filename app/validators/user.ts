import vine from '@vinejs/vine'

/**
 * Login com a chave de acesso definida em APP_ACCESS_KEY.
 */
export const accessKeyValidator = vine.create({
  accessKey: vine.string().trim().minLength(1).maxLength(512),
})
