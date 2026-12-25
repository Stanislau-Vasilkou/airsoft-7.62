/* eslint-env jest */
import 'core-js/stable/structured-clone'
import 'fake-indexeddb/auto'
import { openDB } from 'idb'
import { authStore } from './localStorage-service'
import { PriceHistoryCache } from './price-history-cache'

const signal = () => new AbortController().signal

beforeEach(() => {
  Object.defineProperty(globalThis, 'crypto', {
    value: require('crypto').webcrypto,
    configurable: true,
  })
  localStorage.clear()
  authStore.store('token-one')
})

test('persists lists and complete files across sessions and separates folders and accounts', async () => {
  const put = jest.spyOn(IDBObjectStore.prototype, 'put')
  const first = new PriceHistoryCache()
  const session = await first.open('folder-a', signal())
  const list = jest.fn().mockResolvedValue([{ id: 'backup' }])
  const content = jest.fn().mockResolvedValue({
    products: [
      { id: 'first', price: '10' },
      { id: 'second', price: '20' },
    ],
  })
  await session.list(list)
  await session.file('backup', content)
  await session.save()
  await session.list(list)
  await session.save()
  expect(put).toHaveBeenCalledTimes(1)
  put.mockRestore()

  const reloaded = new PriceHistoryCache()
  const restored = await reloaded.open('folder-a', signal())
  expect(await restored.list(list)).toEqual([{ id: 'backup' }])
  expect((await restored.file('backup', content)).products).toHaveLength(2)
  expect(list).toHaveBeenCalledTimes(1)
  expect(content).toHaveBeenCalledTimes(1)

  const otherFolder = await reloaded.open('folder-b', signal())
  await otherFolder.list(list)
  await otherFolder.file('backup', content)
  expect(list).toHaveBeenCalledTimes(2)
  expect(content).toHaveBeenCalledTimes(2)

  const db = await openDB('price-history-cache', 1)
  const persisted = await db.getAll('clients')
  expect(JSON.stringify(persisted)).not.toContain('token-one')
  db.close()
  authStore.store('token-two')
  const otherAccount = await reloaded.open('folder-a', signal())
  await otherAccount.list(list)
  expect(list).toHaveBeenCalledTimes(3)
})

test('reports persistence failures and allows saving again', async () => {
  const cache = new PriceHistoryCache()
  const session = await cache.open('folder', signal())
  await session.list(async () => ['backup'])
  const put = jest
    .spyOn(IDBObjectStore.prototype, 'put')
    .mockImplementationOnce(() => {
      throw new DOMException('storage full', 'QuotaExceededError')
    })
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined)
  await expect(session.save()).rejects.toThrow('Не удалось сохранить кэш')
  put.mockRestore()
  await expect(session.save()).resolves.toBeUndefined()
  log.mockRestore()
})

test('removes a corrupted persisted cache and permits a retry', async () => {
  await new PriceHistoryCache().open('folder', signal())
  const db = await openDB('price-history-cache', 1)
  await db.put(
    'clients',
    { timestamp: Date.now(), buster: '', clientState: { queries: 'invalid' } },
    authStore.cacheScope(),
  )
  db.close()
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined)
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
  const cache = new PriceHistoryCache()
  await expect(cache.open('folder', signal())).rejects.toThrow(
    'Повреждённый локальный кэш',
  )
  await expect(cache.open('folder', signal())).resolves.toBeDefined()
  log.mockRestore()
  warn.mockRestore()
})

test('migrates an existing token and changes its cache scope on login or logout', () => {
  localStorage.setItem('auth-token', 'legacy-token')
  expect(authStore.obtain()).toBe('legacy-token')
  const originalScope = authStore.cacheScope()
  authStore.store('legacy-token')
  expect(authStore.cacheScope()).toBe(originalScope)
  authStore.store('new-token')
  expect(authStore.cacheScope()).not.toBe(originalScope)
  authStore.clear()
  expect(authStore.obtain()).toBeNull()
  expect(() => authStore.cacheScope()).toThrow('авторизация Google')
})

test('invalidates only the changed list or file and refreshes the entire folder on request', async () => {
  const cache = new PriceHistoryCache()
  const list = jest.fn().mockResolvedValue([{ id: 'backup' }])
  const content = jest.fn().mockResolvedValue({ products: [] })
  let session = await cache.open('folder', signal())
  await session.list(list)
  await session.file('backup', content)
  await session.save()

  await cache.invalidate('folder', 'list')
  session = await cache.open('folder', signal())
  await session.list(list)
  await session.file('backup', content)
  expect(list).toHaveBeenCalledTimes(2)
  expect(content).toHaveBeenCalledTimes(1)

  await cache.invalidate('folder', 'file', 'backup')
  session = await cache.open('folder', signal())
  await session.list(list)
  await session.file('backup', content)
  expect(list).toHaveBeenCalledTimes(2)
  expect(content).toHaveBeenCalledTimes(2)

  await cache.invalidate('folder', 'folder')
  session = await cache.open('folder', signal())
  await session.list(list)
  await session.file('backup', content)
  expect(list).toHaveBeenCalledTimes(3)
  expect(content).toHaveBeenCalledTimes(3)
})

test('does not reuse a persisted invalidated list after another session is reloaded', async () => {
  const first = new PriceHistoryCache()
  const session = await first.open('folder', signal())
  await session.list(async () => ['old'])
  await session.save()
  const second = new PriceHistoryCache()
  await second.invalidate('folder', 'list')
  const restored = await second.open('folder', signal())
  const loader = jest.fn().mockResolvedValue(['new'])
  expect(await restored.list(loader)).toEqual(['new'])
  expect(loader).toHaveBeenCalledTimes(1)
})

test('shares downloads without cancelling another consumer and cancels abandoned requests', async () => {
  const cache = new PriceHistoryCache()
  const firstController = new AbortController()
  const secondController = new AbortController()
  const first = await cache.open('folder', firstController.signal)
  const second = await cache.open('folder', secondController.signal)
  let resolve
  let requestSignal
  const loader = jest.fn((querySignal) => {
    requestSignal = querySignal
    return new Promise((done) => {
      resolve = done
    })
  })
  const a = first.file('backup', loader)
  const b = second.file('backup', loader)
  firstController.abort()
  await expect(a).rejects.toMatchObject({ name: 'AbortError' })
  expect(requestSignal.aborted).toBe(false)
  resolve({ products: [] })
  await expect(b).resolves.toEqual({ products: [] })
  expect(loader).toHaveBeenCalledTimes(1)

  const lastController = new AbortController()
  const last = await cache.open('folder', lastController.signal)
  const pending = last.file('other', loader)
  lastController.abort()
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  expect(requestSignal.aborted).toBe(true)
})

test('does not retain failed downloads and rejects responses invalidated in flight', async () => {
  const cache = new PriceHistoryCache()
  const session = await cache.open('folder', signal())
  const loader = jest
    .fn()
    .mockRejectedValueOnce(new Error('network'))
    .mockResolvedValueOnce({ products: [] })
  await expect(session.file('backup', loader)).rejects.toThrow('network')
  await expect(session.file('backup', loader)).resolves.toEqual({
    products: [],
  })
  expect(loader).toHaveBeenCalledTimes(2)

  let resolve
  const loading = session.list(
    () =>
      new Promise((done) => {
        resolve = done
      }),
  )
  const rejected = expect(loading).rejects.toBeDefined()
  await cache.invalidate('folder', 'list')
  resolve(['old'])
  await rejected
  const updated = await cache.open('folder', signal())
  await expect(updated.list(async () => ['new'])).resolves.toEqual(['new'])
})

test('rejects a response when authorization changes during a download', async () => {
  const cache = new PriceHistoryCache()
  const session = await cache.open('folder', signal())
  let resolve
  const loading = session.file(
    'backup',
    () =>
      new Promise((done) => {
        resolve = done
      }),
  )
  authStore.store('another-token')
  resolve({ products: [] })
  await expect(loading).rejects.toThrow('Авторизация Google изменилась')
})
