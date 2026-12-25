/* eslint-env jest */
import 'core-js/stable/structured-clone'
import 'fake-indexeddb/auto'
import {
  getDriveFileById,
  listBackupFilesInFolder,
} from './api/google-drive-service'
import { authStore } from './localStorage-service'
import { loadPriceHistory } from './price-history-service'

jest.mock('./api/google-drive-service', () => ({
  getDriveFileById: jest.fn(),
  listBackupFilesInFolder: jest.fn(),
}))

beforeEach(() => {
  Object.defineProperty(globalThis, 'crypto', {
    value: require('crypto').webcrypto,
    configurable: true,
  })
  localStorage.clear()
  authStore.store('test-token')
})

test('reuses the same backup for graphs of different products', async () => {
  listBackupFilesInFolder.mockResolvedValue([
    { id: 'backup', name: 'backup.json', createdTime: '2025-01-01T10:00:00Z' },
  ])
  getDriveFileById.mockResolvedValue({
    products: [
      { id: 'a', price: '10' },
      { id: 'b', price: '20' },
    ],
  })
  const a = await loadPriceHistory('folder', 'a', new AbortController().signal)
  const b = await loadPriceHistory('folder', 'b', new AbortController().signal)
  expect(a.points[0].rubPrice).toBe(10)
  expect(b.points[0].rubPrice).toBe(20)
  expect(listBackupFilesInFolder).toHaveBeenCalledTimes(1)
  expect(getDriveFileById).toHaveBeenCalledTimes(1)
})

test('does not cache a malformed backup as a successful response', async () => {
  listBackupFilesInFolder.mockResolvedValue([
    { id: 'backup', name: 'backup.json', createdTime: '2025-01-01T10:00:00Z' },
  ])
  getDriveFileById
    .mockResolvedValueOnce({ products: null })
    .mockResolvedValueOnce({ products: [{ id: 'a', price: '10' }] })
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined)
  const first = await loadPriceHistory(
    'folder',
    'a',
    new AbortController().signal,
  )
  const second = await loadPriceHistory(
    'folder',
    'a',
    new AbortController().signal,
  )
  expect(first.issues).toHaveLength(1)
  expect(second.points[0].rubPrice).toBe(10)
  expect(getDriveFileById).toHaveBeenCalledTimes(2)
  log.mockRestore()
})
