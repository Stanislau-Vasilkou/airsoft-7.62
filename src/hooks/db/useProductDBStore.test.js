/* eslint-env jest */
import { notifyProductDbChanged } from '../../services/product-db-events'
import { useProductDBStore } from './useProductDBStore'

jest.mock('../../services/product-db-events', () => ({
  notifyProductDbChanged: jest.fn(),
}))

const deferred = () => {
  let resolve
  let reject
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

const makeTransaction = (done, put = jest.fn().mockResolvedValue('id')) => ({
  done,
  objectStore: jest
    .fn()
    .mockReturnValue({ put, get: jest.fn().mockResolvedValue(undefined) }),
  abort: jest.fn(),
})

beforeEach(() => {
  notifyProductDbChanged.mockClear()
})

test('saves in batches, reporting progress only after each transaction commits', async () => {
  const firstCommit = deferred()
  const secondCommit = deferred()
  const first = makeTransaction(firstCommit.promise)
  const second = makeTransaction(secondCommit.promise)
  const db = {
    transaction: jest
      .fn()
      .mockReturnValueOnce(first)
      .mockReturnValueOnce(second),
  }
  const products = Array.from({ length: 205 }, (_, id) => ({ id: String(id) }))
  const onProgress = jest.fn()

  const saving = useProductDBStore(db).addProducts(products, onProgress)
  expect(db.transaction).toHaveBeenCalledTimes(1)
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(first.objectStore().put).toHaveBeenCalledTimes(200)
  expect(onProgress).not.toHaveBeenCalled()

  firstCommit.resolve()
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(onProgress).toHaveBeenCalledWith(200)
  expect(db.transaction).toHaveBeenCalledTimes(2)
  expect(second.objectStore().put).toHaveBeenCalledTimes(5)
  expect(notifyProductDbChanged).not.toHaveBeenCalled()

  secondCommit.resolve()
  await saving
  expect(onProgress.mock.calls).toEqual([[200], [205]])
  expect(notifyProductDbChanged).toHaveBeenCalledTimes(1)
})

test('reports only committed batches and notifies once when a later batch fails', async () => {
  const failure = new Error('transaction failed')
  const db = {
    transaction: jest
      .fn()
      .mockImplementationOnce(() => makeTransaction(Promise.resolve()))
      .mockImplementationOnce(() =>
        makeTransaction(
          Promise.reject(failure),
          jest.fn().mockRejectedValue(failure),
        ),
      ),
  }
  const onProgress = jest.fn()
  const products = Array.from({ length: 201 }, (_, id) => ({ id: String(id) }))

  await expect(
    useProductDBStore(db).addProducts(products, onProgress),
  ).rejects.toThrow('transaction failed')
  expect(onProgress.mock.calls).toEqual([[200]])
  expect(notifyProductDbChanged).toHaveBeenCalledTimes(1)
})

test('aborts a batch if a put throws synchronously', async () => {
  const commit = deferred()
  const tx = makeTransaction(
    commit.promise,
    jest.fn().mockImplementationOnce(() => {
      throw new Error('invalid product')
    }),
  )
  tx.abort.mockImplementation(() => commit.reject(new Error('aborted')))

  await expect(
    useProductDBStore({ transaction: () => tx }).addProducts([{ id: 'bad' }]),
  ).rejects.toThrow('invalid product')
  expect(tx.abort).toHaveBeenCalledTimes(1)
  expect(notifyProductDbChanged).not.toHaveBeenCalled()
})

test('does not open a transaction or notify for an empty list', async () => {
  const db = { transaction: jest.fn() }
  await useProductDBStore(db).addProducts([])
  expect(db.transaction).not.toHaveBeenCalled()
  expect(notifyProductDbChanged).not.toHaveBeenCalled()
})

describe('product search', () => {
  const product = {
    id: 'id-764',
    article: 'АВ-123',
    title: 'Привод',
    price: '30000',
    category: 'Электроприводы',
    parentCategory: 'Страйкбол',
    path: '/catalog/rifles',
    image: 'https://example.com/photo.webp',
    details: [{ name: 'Материал', value: 'Титан' }],
    createdAt: '2022-01-02T03:04:05Z',
    updatedAt: '2023-02-03T04:05:06Z',
    deletedAt: '2024-03-04T05:06:07Z',
    deletionHistory: ['2021-04-05T06:07:08Z'],
    deleted: true,
  }
  const other = { id: 'other', title: 'Другой товар' }
  const db = {
    transaction: () => ({
      objectStore: () => ({
        getAll: async () => [product, other],
      }),
    }),
  }

  test.each([
    'id-764',
    'ав-123',
    'привод',
    '30000',
    'электроприводы',
    'страйкбол',
    '/catalog/rifles',
    'photo.webp',
    'материал',
    'титан',
    '2022-01-02',
    '2023-02-03',
    '2024-03-04',
    '2021-04-05',
    'true',
  ])('finds a product by field value %s', async (query) => {
    expect(await useProductDBStore(db).findAllBySearchTerm(query)).toEqual([
      product,
    ])
  })

  test('matches all query words across fields, not property names', async () => {
    const { findAllBySearchTerm } = useProductDBStore(db)
    expect(await findAllBySearchTerm(' ТИТАН   ав-123 ')).toEqual([product])
    expect(await findAllBySearchTerm('титан отсутствует')).toEqual([])
    expect(await findAllBySearchTerm('deletionHistory')).toEqual([])
  })
})
