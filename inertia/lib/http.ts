/** JSON requests made with fetch from the pages (outside Inertia visits). */
import { t } from '~/i18n'

/** CSRF token the server leaves in the XSRF-TOKEN cookie. */
export function xsrfToken() {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/)
  return match ? decodeURIComponent(match[1]) : ''
}

/**
 * Sends a JSON request and returns the parsed body. Throws an `Error` with
 * the server message (`{ error: { message } }`) when the response fails.
 */
export async function requestJson<T>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  url: string,
  body?: object
): Promise<T> {
  const response = await fetch(url, {
    method,
    credentials: 'same-origin',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'X-XSRF-TOKEN': xsrfToken(),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await response.json().catch(() => null)
  // Not JSON: usually the login page after the session expired.
  if (!data) throw new Error(t('common.sessionExpired'))
  if (!response.ok) {
    throw new Error(data.error?.message ?? t('common.httpError', { status: response.status }))
  }
  return data as T
}
