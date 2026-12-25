/* eslint-env jest */
import { initialConfigState, MIME_TYPES } from '../constansts'
import {
  getDriveFileById,
  getLastModifiedFileInFolder,
  updateFileInDrive,
} from './api/google-drive-service'
import {
  queueBackupOperation,
  syncBackupSettings,
} from './backup-settings-service'
import { authStore } from './localStorage-service'
import { invalidateBackupFile } from './price-history-cache'

jest.mock('./api/google-drive-service', () => ({
  getDriveFileById: jest.fn(),
  getLastModifiedFileInFolder: jest.fn(),
  updateFileInDrive: jest.fn(),
}))
jest.mock('./localStorage-service', () => ({
  authStore: { obtain: jest.fn() },
}))
jest.mock('./price-history-cache', () => ({
  invalidateBackupFile: jest.fn().mockResolvedValue(undefined),
}))

const config = {
  ...initialConfigState,
  googleFolderId: 'parent',
  googleBackupFolderId: 'backups',
  excelFileId: 'excel',
  exchangeRate: 7,
  deliveryRate: 10,
  parserConcurrency: 3,
}
const oldBackup = {
  products: [{ id: 'product', price: '100', deleted: true }],
  categories: [{ id: 'category', title: 'До изменения' }],
  excel: [
    { id: 'config', columns: [{ name: 'Старая', field: 'id', width: 2 }] },
  ],
  exchangeRate: 4,
  parserConfig: {
    parserConcurrency: 2,
    requestIntervalMin: 0,
    requestIntervalMax: 0,
  },
  extraField: { preserve: true },
}
const newExcel = [
  {
    id: 'config',
    columns: [{ name: 'Новая', field: 'title', width: 3 }],
    categoryMappings: [{ path: '/category/pistols/gas', value: 'pistols-gas' }],
  },
]

beforeEach(() => {
  authStore.obtain.mockReturnValue('token')
  getLastModifiedFileInFolder.mockResolvedValue('latest')
  getDriveFileById.mockResolvedValue(JSON.stringify(oldBackup))
  updateFileInDrive.mockResolvedValue(undefined)
})

test('updates only settings while preserving products, categories and historical exchange rate', async () => {
  const db = { getAll: jest.fn().mockResolvedValue(newExcel) }
  await expect(syncBackupSettings(db, config)).resolves.toBe('saved')
  expect(getLastModifiedFileInFolder).toHaveBeenCalledWith('backups')
  expect(getDriveFileById).toHaveBeenCalledWith('latest')
  expect(invalidateBackupFile).toHaveBeenCalledWith('backups', 'latest')
  expect(db.getAll).toHaveBeenCalledTimes(1)
  expect(db.getAll).toHaveBeenCalledWith('excel')
  const [fileId, content, mime] = updateFileInDrive.mock.calls[0]
  expect(fileId).toBe('latest')
  expect(mime).toBe(MIME_TYPES.json)
  expect(JSON.parse(content)).toEqual({
    ...oldBackup,
    excel: newExcel,
    parserConfig: {
      parserConcurrency: 3,
      requestIntervalMin: 0,
      requestIntervalMax: 0,
    },
    userConfig: config,
  })
})

test('preserves a legacy backup without adding a historical exchange rate', async () => {
  getDriveFileById.mockResolvedValue({
    products: [{ id: 'p' }],
    categories: [],
  })
  await expect(
    syncBackupSettings({ getAll: jest.fn().mockResolvedValue([]) }, config),
  ).resolves.toBe('saved')
  const updated = JSON.parse(updateFileInDrive.mock.calls[0][1])
  expect(updated.exchangeRate).toBeUndefined()
  expect(updated.products).toEqual([{ id: 'p' }])
  expect(updated.userConfig.exchangeRate).toBe(7)
})

test('does not create or overwrite a backup when the folder or backup is absent', async () => {
  const db = { getAll: jest.fn() }
  await expect(syncBackupSettings(db, null)).resolves.toBe('no-backup')
  getLastModifiedFileInFolder.mockResolvedValue(undefined)
  await expect(syncBackupSettings(db, config)).resolves.toBe('no-backup')
  expect(getDriveFileById).not.toHaveBeenCalled()
  expect(updateFileInDrive).not.toHaveBeenCalled()
  expect(invalidateBackupFile).not.toHaveBeenCalled()
  expect(db.getAll).not.toHaveBeenCalled()
})

test('does not attempt a Drive request without authorization', async () => {
  authStore.obtain.mockReturnValue(null)
  await expect(syncBackupSettings({ getAll: jest.fn() }, config)).resolves.toBe(
    'unauthorized',
  )
  expect(getLastModifiedFileInFolder).not.toHaveBeenCalled()
  expect(updateFileInDrive).not.toHaveBeenCalled()
})

test('rejects invalid backups or Excel data without overwriting them', async () => {
  const db = {
    getAll: jest.fn().mockResolvedValue([{ id: 'config', columns: [] }]),
  }
  getDriveFileById.mockResolvedValueOnce({ products: [] })
  await expect(syncBackupSettings(db, config)).rejects.toThrow(
    'Некорректный резервный файл',
  )
  expect(db.getAll).not.toHaveBeenCalled()
  await expect(syncBackupSettings(db, config)).rejects.toThrow(
    'Некорректные настройки для резервного копирования',
  )
  expect(updateFileInDrive).not.toHaveBeenCalled()
})

test('propagates Google Drive failures', async () => {
  const failure = new Error('network error')
  updateFileInDrive.mockRejectedValue(failure)
  await expect(
    syncBackupSettings(
      { getAll: jest.fn().mockResolvedValue(newExcel) },
      config,
    ),
  ).rejects.toBe(failure)
  expect(invalidateBackupFile).not.toHaveBeenCalled()
})

test('serializes backup writes and continues after errors', async () => {
  let release
  const order = []
  const first = queueBackupOperation(
    () =>
      new Promise((resolve) => {
        order.push('first')
        release = resolve
      }),
  )
  const second = queueBackupOperation(async () => {
    order.push('second')
    throw new Error('failed')
  })
  const third = queueBackupOperation(async () => {
    order.push('third')
  })
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(order).toEqual(['first'])
  release()
  await first
  await expect(second).rejects.toThrow('failed')
  await third
  expect(order).toEqual(['first', 'second', 'third'])
})

test('uses a browser-wide lock when available', async () => {
  const original = Object.getOwnPropertyDescriptor(navigator, 'locks')
  const request = jest.fn((_name, operation) => operation())
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: { request },
  })
  try {
    await expect(queueBackupOperation(async () => 'ok')).resolves.toBe('ok')
    expect(request).toHaveBeenCalledWith('airsoft-backup', expect.any(Function))
  } finally {
    if (original) {
      Object.defineProperty(navigator, 'locks', original)
    } else {
      delete navigator.locks
    }
  }
})
