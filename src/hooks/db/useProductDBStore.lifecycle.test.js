/* eslint-env jest */
import 'core-js/stable/structured-clone'
import 'fake-indexeddb/auto'
import { deleteDB, openDB } from 'idb'
import { prepareProductsUpdate } from '../../utils/products-update'
import { useProductDBStore } from './useProductDBStore'

jest.mock('../../services/product-db-events', () => ({
  notifyProductDbChanged: jest.fn(),
}))

let db
let name
let counter = 0
let now

beforeEach(async () => {
  name = `product-lifecycle-${counter++}`
  db = await openDB(name, 1, {
    upgrade(database) {
      database.createObjectStore('products', { keyPath: 'id' })
    },
  })
  now = '2025-01-01T10:00:00.000Z'
  jest.spyOn(Date.prototype, 'toISOString').mockImplementation(() => now)
})

afterEach(async () => {
  jest.restoreAllMocks()
  db.close()
  await deleteDB(name)
})

const product = {
  id: 'p',
  title: 'Товар',
  price: '100',
  details: [{ name: 'Вес', value: '1' }],
}

test('tracks creation, meaningful changes, deletion and restoration separately', async () => {
  const store = useProductDBStore(db)
  await store.addProduct(product)
  let saved = await store.getProduct('p')
  expect(saved.createdAt).toBe(now)
  expect(saved.updatedAt).toBeUndefined()
  expect(saved.deletedAt).toBeUndefined()

  now = '2025-01-02T10:00:00.000Z'
  await store.addProduct({
    ...product,
    details: [{ value: '1', name: 'Вес' }],
  })
  saved = await store.getProduct('p')
  expect(saved.createdAt).toBe('2025-01-01T10:00:00.000Z')
  expect(saved.updatedAt).toBeUndefined()

  await store.addProduct({ ...saved, price: '120' })
  saved = await store.getProduct('p')
  expect(saved.updatedAt).toBe('2025-01-02T10:00:00.000Z')

  now = '2025-01-03T10:00:00.000Z'
  await store.addProduct({ ...saved, deleted: true })
  saved = await store.getProduct('p')
  expect(saved.deletedAt).toBe(now)
  expect(saved.deletionHistory).toEqual([now])
  expect(saved.updatedAt).toBe('2025-01-02T10:00:00.000Z')

  now = '2025-01-04T10:00:00.000Z'
  await store.addProduct({ ...saved, deleted: true })
  saved = await store.getProduct('p')
  expect(saved.deletedAt).toBe('2025-01-03T10:00:00.000Z')
  await store.addProduct({ ...saved, deleted: false })
  saved = await store.getProduct('p')
  expect(saved.deletedAt).toBeUndefined()
  expect(saved.deletionHistory).toEqual(['2025-01-03T10:00:00.000Z'])
  expect(saved.updatedAt).toBe('2025-01-02T10:00:00.000Z')

  await store.addProduct({
    ...saved,
    details: [{ name: 'Вес', value: '2' }],
  })
  saved = await store.getProduct('p')
  expect(saved.updatedAt).toBe(now)
  expect(saved.createdAt).toBe('2025-01-01T10:00:00.000Z')

  now = '2025-01-05T10:00:00.000Z'
  await store.addProduct({ ...saved, deleted: true })
  saved = await store.getProduct('p')
  expect(saved.deletionHistory).toEqual([
    '2025-01-03T10:00:00.000Z',
    '2025-01-05T10:00:00.000Z',
  ])
  expect(saved.updatedAt).toBe('2025-01-04T10:00:00.000Z')
})

test('tracks batch updates and does not invent dates for legacy products', async () => {
  const store = useProductDBStore(db)
  await db.put('products', product)
  await db.put('products', { ...product, id: 'old-deleted', deleted: true })
  await store.addProducts([
    product,
    { ...product, id: 'new', price: '100' },
    { ...product, id: 'new', price: '200', deleted: true },
    { ...product, id: 'old-deleted', deleted: true },
  ])
  expect(await store.getProduct('p')).toEqual(product)
  expect(await store.getProduct('old-deleted')).toEqual({
    ...product,
    id: 'old-deleted',
    deleted: true,
  })
  expect(await store.getProduct('new')).toEqual({
    ...product,
    id: 'new',
    price: '200',
    deleted: true,
    createdAt: now,
    updatedAt: now,
    deletedAt: now,
    deletionHistory: [now],
  })
})

test('preserves a legacy deletion date in history when restoring the product', async () => {
  const deletedAt = '2024-12-01T10:00:00.000Z'
  await db.put('products', { ...product, deleted: true, deletedAt })
  const store = useProductDBStore(db)
  await store.addProduct({ ...product, deleted: false })
  const saved = await store.getProduct('p')
  expect(saved.deletedAt).toBeUndefined()
  expect(saved.deletionHistory).toEqual([deletedAt])
  expect(saved.createdAt).toBeUndefined()
  expect(saved.updatedAt).toBeUndefined()
})

test('records changed prices and automatic removal during a price refresh', async () => {
  const store = useProductDBStore(db)
  const first = { ...product, path: '/a' }
  const missing = { ...first, id: 'missing' }
  await store.addProducts([first, missing])
  now = '2025-01-02T10:00:00.000Z'
  const result = prepareProductsUpdate(
    await store.getAllProducts(),
    ['/a'],
    [{ products: [{ ...first, price: '200' }] }],
  )
  await store.addProducts([
    ...result.updatedProducts,
    ...result.deletedProducts,
  ])
  const updated = await store.getProduct('p')
  const removed = await store.getProduct('missing')
  expect(updated.createdAt).toBe('2025-01-01T10:00:00.000Z')
  expect(updated.updatedAt).toBe(now)
  expect(removed.deletedAt).toBe(now)
  expect(removed.deletionHistory).toEqual([now])
  expect(removed.updatedAt).toBeUndefined()
})
