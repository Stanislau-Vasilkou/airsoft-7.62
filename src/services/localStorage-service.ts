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

export const authStore = {
  obtain() {
    const token = localStorage.getItem('auth-token')
    return token ? token : null
  },
  store(token: string) {
    localStorage.setItem('auth-token', token)
  },
  clear() {
    localStorage.removeItem('auth-token')
  },
}
