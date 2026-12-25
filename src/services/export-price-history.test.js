/* eslint-env jest */
import {
  getDriveFileById,
  listBackupFilesInFolder,
} from './api/google-drive-service'
import { loadExportPriceBaseline } from './export-price-history'

jest.mock('./api/google-drive-service', () => ({
  getDriveFileById: jest.fn(),
  listBackupFilesInFolder: jest.fn(),
}))

test('loads the newest backup once and indexes comparable RUB prices', async () => {
  listBackupFilesInFolder.mockResolvedValue([
    { id: 'older', createdTime: '2025-01-01' },
    { id: 'newer', createdTime: '2026-01-01' },
  ])
  getDriveFileById.mockResolvedValue({
    products: [
      { id: '1', price: '30 000 руб.' },
      { id: '2', price: '100', deleted: true },
    ],
  })
  const signal = new AbortController().signal
  const baseline = await loadExportPriceBaseline('folder', signal)
  expect(getDriveFileById).toHaveBeenCalledTimes(1)
  expect(getDriveFileById).toHaveBeenCalledWith('newer', signal)
  expect(baseline.prices.get('1')).toBe(30000)
  expect(baseline.prices.has('2')).toBe(false)
})

test('rejects an invalid backup instead of treating it as valid history', async () => {
  listBackupFilesInFolder.mockResolvedValue([
    { id: 'newer', createdTime: '2026-01-01' },
  ])
  getDriveFileById.mockResolvedValue({ products: [{ id: '1' }, { id: '1' }] })
  await expect(
    loadExportPriceBaseline('folder', new AbortController().signal),
  ).rejects.toThrow('Некорректные идентификаторы')
})
