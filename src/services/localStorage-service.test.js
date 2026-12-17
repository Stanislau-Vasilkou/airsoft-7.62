/* eslint-env jest */
import { initialConfigState } from '../constansts'
import { userConfigService } from './localStorage-service'

test('fills parser settings defaults for existing stored configurations', () => {
  localStorage.setItem('user-config', JSON.stringify({ exchangeRate: 4.5 }))

  expect(userConfigService.obtain()).toEqual({
    ...initialConfigState,
    exchangeRate: 4.5,
  })
})
