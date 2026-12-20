/* eslint-env jest */
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { syncBackupSettings } from '../services/backup-settings-service'
import { userConfigService } from '../services/localStorage-service'
import { IndexedDbContext } from './IndexedDbProvider'
import { UserConfigProvider } from './UserConfigProvider'

const mockMessage = {
  success: jest.fn(),
  warning: jest.fn(),
  error: jest.fn(),
}
const mockConfig = {
  googleBackupFolderId: 'folder',
  exchangeRate: 4,
}

jest.mock('@ant-design/icons', () => ({
  SettingOutlined: () => null,
  CloseOutlined: () => null,
}))
jest.mock('@react-oauth/google', () => ({
  GoogleOAuthProvider: ({ children }) => children,
}))
jest.mock('antd', () => ({
  FloatButton: ({ onClick }) => (
    <button onClick={onClick}>Открыть настройки</button>
  ),
  message: { useMessage: () => [mockMessage, null] },
}))
jest.mock('../components/ConfigFormModal', () => ({
  ConfigFormModal: ({ open, onSubmit, onExcelSaved }) =>
    open ? (
      <>
        <button onClick={() => onSubmit(mockConfig)}>
          Сохранить приложение
        </button>
        <button onClick={onExcelSaved}>Сохранить Excel</button>
      </>
    ) : null,
}))
jest.mock('./IndexedDbProvider', () => ({
  IndexedDbContext: jest.requireActual('react').createContext(null),
}))
jest.mock('../services/backup-settings-service', () => ({
  syncBackupSettings: jest.fn(),
}))
jest.mock('../services/localStorage-service', () => ({
  userConfigService: { obtain: jest.fn(), store: jest.fn() },
}))

let container
let root
const db = { id: 'database' }

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  container = document.createElement('div')
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

const renderProvider = async () => {
  await act(async () =>
    root.render(
      <IndexedDbContext.Provider value={db}>
        <UserConfigProvider>
          <div>Приложение</div>
        </UserConfigProvider>
      </IndexedDbContext.Provider>,
    ),
  )
}
const click = async (label) => {
  const button = Array.from(container.querySelectorAll('button')).find(
    (item) => item.textContent === label,
  )
  expect(button).toBeDefined()
  await act(async () => button.click())
}

test('saves initial settings locally and warns if no backup exists', async () => {
  userConfigService.obtain.mockReturnValue(null)
  syncBackupSettings.mockResolvedValue('no-backup')
  await renderProvider()
  await click('Сохранить приложение')
  expect(userConfigService.store).toHaveBeenCalledWith(mockConfig)
  expect(syncBackupSettings).toHaveBeenCalledWith(db, mockConfig)
  expect(container.textContent).toContain('Приложение')
  expect(mockMessage.warning).toHaveBeenCalledWith(
    expect.stringContaining('Первый полный бэкап'),
  )
})

test('syncs saved application and Excel settings', async () => {
  userConfigService.obtain.mockReturnValue(mockConfig)
  syncBackupSettings.mockResolvedValue('saved')
  await renderProvider()
  await click('Открыть настройки')
  await click('Сохранить Excel')
  expect(syncBackupSettings).toHaveBeenCalledWith(db, mockConfig)
  expect(mockMessage.success).toHaveBeenCalledWith(
    'Настройки Excel и резервная копия сохранены',
  )
  await click('Сохранить приложение')
  expect(userConfigService.store).toHaveBeenCalledWith(mockConfig)
  expect(syncBackupSettings).toHaveBeenCalledTimes(2)
})

test('reports backup failure without losing locally saved settings', async () => {
  userConfigService.obtain.mockReturnValue(mockConfig)
  syncBackupSettings.mockRejectedValue(new Error('offline'))
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined)
  await renderProvider()
  await click('Открыть настройки')
  await click('Сохранить приложение')
  expect(userConfigService.store).toHaveBeenCalledWith(mockConfig)
  expect(mockMessage.error).toHaveBeenCalledWith(
    expect.stringContaining('сохранены локально'),
  )
  expect(mockMessage.success).not.toHaveBeenCalled()
  log.mockRestore()
})

test('warns when Google authorization is missing', async () => {
  userConfigService.obtain.mockReturnValue(mockConfig)
  syncBackupSettings.mockResolvedValue('unauthorized')
  await renderProvider()
  await click('Открыть настройки')
  await click('Сохранить Excel')
  expect(mockMessage.warning).toHaveBeenCalledWith(
    expect.stringContaining('Авторизуйтесь в Google'),
  )
})
