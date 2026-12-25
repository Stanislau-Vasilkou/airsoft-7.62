import { initialConfigState } from '../constansts'
import { UserConfig } from '../models/types'

export const userConfigService = {
  obtain() {
    const config = localStorage.getItem('user-config')
    return config
      ? ({ ...initialConfigState, ...JSON.parse(config) } as UserConfig)
      : null
  },
  store(config: UserConfig) {
    localStorage.setItem('user-config', JSON.stringify(config))
  },
}

type StoredAuth = { token: string; cacheScope: string }

const createCacheScope = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')

const readStoredAuth = (): StoredAuth | null => {
  const value = localStorage.getItem('auth-token')
  if (!value) {
    return null
  }
  if (value.startsWith('{')) {
    const parsed: unknown = JSON.parse(value)
    if (
      parsed &&
      typeof parsed === 'object' &&
      'token' in parsed &&
      'cacheScope' in parsed &&
      typeof parsed.token === 'string' &&
      typeof parsed.cacheScope === 'string'
    ) {
      return { token: parsed.token, cacheScope: parsed.cacheScope }
    }
    throw new Error('Некорректные данные авторизации')
  }
  const auth = { token: value, cacheScope: createCacheScope() }
  localStorage.setItem('auth-token', JSON.stringify(auth))
  return auth
}

export const authStore = {
  obtain() {
    return readStoredAuth()?.token || null
  },
  store(token: string) {
    const previous = readStoredAuth()
    const cacheScope =
      previous?.token === token ? previous.cacheScope : createCacheScope()
    localStorage.setItem('auth-token', JSON.stringify({ token, cacheScope }))
    if (previous?.cacheScope !== cacheScope) {
      window.dispatchEvent(
        new CustomEvent('price-history-auth-changed', {
          detail: previous?.cacheScope,
        }),
      )
    }
  },
  clear() {
    const previous = readStoredAuth()
    localStorage.removeItem('auth-token')
    window.dispatchEvent(
      new CustomEvent('price-history-auth-changed', {
        detail: previous?.cacheScope,
      }),
    )
  },
  cacheScope() {
    const auth = readStoredAuth()
    if (!auth) {
      throw new Error('Для загрузки истории цен необходима авторизация Google')
    }
    return auth.cacheScope
  },
}
