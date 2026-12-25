/* eslint-env jest */
import {
  getDriveFileById,
  listBackupFilesInFolder,
} from './api/google-drive-service'
import { loadPriceHistory } from './price-history-service'

jest.mock('./api/google-drive-service', () => ({
  getDriveFileById: jest.fn(),
  listBackupFilesInFolder: jest.fn(),
}))
jest.mock('./price-history-cache', () => ({
  openPriceHistoryCache: async (_folder, signal) => ({
    list: (loader) => loader(signal),
    file: (_id, loader) => loader(signal),
    save: async () => undefined,
  }),
}))

test('collects and sorts matching prices, preserving snapshot rates and reporting invalid backups', async () => {
  const files = [
    { id: 'later', name: 'later.json', createdTime: '2025-02-01T10:00:00Z' },
    { id: 'old', name: 'old.json', createdTime: '2025-01-01T10:00:00Z' },
    { id: 'absent', name: 'absent.json', createdTime: '2025-01-02T10:00:00Z' },
    { id: 'bad', name: 'bad.json', createdTime: '2025-01-03T10:00:00Z' },
    { id: 'empty', name: 'empty.json', createdTime: '2025-01-04T10:00:00Z' },
  ]
  listBackupFilesInFolder.mockResolvedValue(files)
  const backups = {
    later: { products: [{ id: 'p', price: '2 000 руб.' }], exchangeRate: 4.5 },
    old: JSON.stringify({ products: [{ id: 'p', price: '1 500 руб.' }] }),
    absent: { products: [{ id: 'other', price: '100' }] },
    bad: { products: null },
    empty: { products: [{ id: 'p', price: '' }] },
  }
  getDriveFileById.mockImplementation(async (id) => backups[id])
  const progress = jest.fn()
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined)
  const signal = new AbortController().signal

  const result = await loadPriceHistory('folder', 'p', signal, progress)

  expect(result.points).toEqual([
    {
      fileId: 'old',
      date: files[1].createdTime,
      rubPrice: 1500,
      exchangeRate: null,
    },
    {
      fileId: 'later',
      date: files[0].createdTime,
      rubPrice: 2000,
      exchangeRate: 4.5,
    },
  ])
  expect(result.issues).toEqual([
    { fileName: 'bad.json', reason: 'Некорректный формат резервной копии' },
    { fileName: 'empty.json', reason: 'Некорректная цена товара' },
  ])
  expect(result.fileCount).toBe(5)
  expect(progress).toHaveBeenLastCalledWith(5, 5)
  expect(listBackupFilesInFolder).toHaveBeenCalledWith('folder', signal)
  log.mockRestore()
})

test('limits concurrent downloads and stops starting requests after cancellation', async () => {
  const files = Array.from({ length: 8 }, (_, index) => ({
    id: String(index),
    name: `${index}.json`,
    createdTime: '2025-01-01T10:00:00Z',
  }))
  listBackupFilesInFolder.mockResolvedValue(files)
  const pending = []
  let markStarted
  const started = new Promise((resolve) => {
    markStarted = resolve
  })
  getDriveFileById.mockImplementation(
    () =>
      new Promise((resolve) => {
        pending.push(resolve)
        if (pending.length === 4) {
          markStarted()
        }
      }),
  )
  const controller = new AbortController()
  const loading = loadPriceHistory('folder', 'p', controller.signal)
  await started
  expect(getDriveFileById).toHaveBeenCalledTimes(4)

  controller.abort()
  pending.forEach((resolve) =>
    resolve({ products: [{ id: 'p', price: '10' }] }),
  )
  const result = await loading
  expect(getDriveFileById).toHaveBeenCalledTimes(4)
  expect(result.points).toEqual([])
  expect(result.issues).toEqual([])
})

test('reports download errors and invalid rates without losing valid zero-rate points', async () => {
  const files = ['zero', 'invalid', 'unavailable'].map((id) => ({
    id,
    name: `${id}.json`,
    createdTime: '2025-01-01T10:00:00Z',
  }))
  listBackupFilesInFolder.mockResolvedValue(files)
  getDriveFileById.mockImplementation(async (id) => {
    if (id === 'unavailable') {
      throw new Error('Ошибка сети')
    }
    return {
      products: [{ id: 'p', price: '100' }],
      exchangeRate: id === 'zero' ? 0 : 'invalid',
    }
  })
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined)
  const result = await loadPriceHistory(
    'folder',
    'p',
    new AbortController().signal,
  )
  expect(result.points).toEqual([
    expect.objectContaining({ fileId: 'zero', exchangeRate: 0 }),
  ])
  expect(result.issues).toEqual([
    { fileName: 'invalid.json', reason: 'Некорректный курс валют' },
    { fileName: 'unavailable.json', reason: 'Ошибка сети' },
  ])
  log.mockRestore()
})

test('filters snapshot and deletion points to the selected inclusive period', async () => {
  const times = [
    '2025-01-01T23:59:59Z',
    '2025-01-02T00:00:00Z',
    '2025-01-02T23:59:59Z',
    '2025-01-03T00:00:00Z',
  ]
  listBackupFilesInFolder.mockResolvedValue(
    times.map((createdTime, index) => ({
      id: String(index),
      name: `${index}.json`,
      createdTime,
    })),
  )
  getDriveFileById.mockResolvedValue({ products: [{ id: 'p', price: '10' }] })
  const result = await loadPriceHistory(
    'folder',
    'p',
    new AbortController().signal,
    undefined,
    { start: Date.parse(times[1]), end: Date.parse(times[2]) },
  )
  expect(result.fileCount).toBe(4)
  expect(result.points.map((point) => point.fileId)).toEqual(['1', '2'])
  expect(getDriveFileById.mock.calls.map(([id]) => id)).toEqual([
    '0',
    '1',
    '2',
    '3',
  ])
})

test('represents deleted products as zero even without a price', async () => {
  const files = ['active', 'deleted', 'no-price', 'restored'].map(
    (id, index) => ({
      id,
      name: `${id}.json`,
      createdTime: `2025-01-0${index + 1}T10:00:00Z`,
    }),
  )
  listBackupFilesInFolder.mockResolvedValue(files)
  const products = {
    active: { id: 'p', price: '100' },
    deleted: { id: 'p', price: '100', deleted: true },
    'no-price': { id: 'p', price: '', deleted: true },
    restored: { id: 'p', price: '120', deleted: false },
  }
  getDriveFileById.mockImplementation(async (id) => ({
    products: [products[id]],
    exchangeRate: 4,
  }))

  const result = await loadPriceHistory(
    'folder',
    'p',
    new AbortController().signal,
  )
  expect(result.points.map((point) => point.rubPrice)).toEqual([100, 0, 0, 120])
  expect(result.issues).toEqual([])
})

test('finds and deduplicates deletion dates from later backups even for earlier periods', async () => {
  const deletedAt = '2025-01-02T10:00:00Z'
  listBackupFilesInFolder.mockResolvedValue([
    { id: 'a', name: 'a.json', createdTime: '2025-01-03T10:00:00Z' },
    { id: 'b', name: 'b.json', createdTime: '2025-01-04T10:00:00Z' },
  ])
  getDriveFileById.mockResolvedValue({
    products: [{ id: 'p', price: '100', deleted: true, deletedAt }],
    exchangeRate: 4,
  })

  const result = await loadPriceHistory(
    'folder',
    'p',
    new AbortController().signal,
    undefined,
    {
      start: Date.parse('2025-01-02T00:00:00Z'),
      end: Date.parse('2025-01-02T23:59:59Z'),
    },
  )
  expect(result.points).toEqual([
    expect.objectContaining({
      date: deletedAt,
      rubPrice: 0,
      event: 'deletion',
    }),
  ])
})

test('keeps the zero snapshot and reports invalid deletion dates', async () => {
  listBackupFilesInFolder.mockResolvedValue([
    { id: 'a', name: 'a.json', createdTime: '2025-01-03T10:00:00Z' },
  ])
  getDriveFileById.mockResolvedValue({
    products: [{ id: 'p', deleted: true, deletedAt: 'invalid' }],
  })
  const result = await loadPriceHistory(
    'folder',
    'p',
    new AbortController().signal,
  )
  expect(result.points).toEqual([expect.objectContaining({ rubPrice: 0 })])
  expect(result.issues).toEqual([
    { fileName: 'a.json', reason: 'Некорректная дата удаления товара' },
  ])
})

test('reads historical deletion points from restored products', async () => {
  const deletedAt = '2025-01-02T10:00:00Z'
  listBackupFilesInFolder.mockResolvedValue([
    { id: 'a', name: 'a.json', createdTime: '2025-01-03T10:00:00Z' },
  ])
  getDriveFileById.mockResolvedValue({
    products: [
      { id: 'p', price: '100', deleted: false, deletionHistory: [deletedAt] },
    ],
    exchangeRate: 4,
  })
  const result = await loadPriceHistory(
    'folder',
    'p',
    new AbortController().signal,
  )
  expect(result.points.map((point) => point.rubPrice)).toEqual([0, 100])
  expect(result.points[0]).toEqual(
    expect.objectContaining({ date: deletedAt, event: 'deletion' }),
  )
})

test('reports invalid deletion history while keeping valid history and price', async () => {
  const deletedAt = '2025-01-02T10:00:00Z'
  listBackupFilesInFolder.mockResolvedValue([
    { id: 'a', name: 'a.json', createdTime: '2025-01-03T10:00:00Z' },
  ])
  getDriveFileById.mockResolvedValue({
    products: [{ id: 'p', price: '100', deletionHistory: [deletedAt, 'bad'] }],
  })
  const result = await loadPriceHistory(
    'folder',
    'p',
    new AbortController().signal,
  )
  expect(result.points.map((point) => point.rubPrice)).toEqual([0, 100])
  expect(result.issues).toEqual([
    { fileName: 'a.json', reason: 'Некорректная история удалений товара' },
  ])
})
