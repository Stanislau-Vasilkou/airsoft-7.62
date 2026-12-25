/* eslint-env jest */
import 'core-js/stable/structured-clone'
import 'fake-indexeddb/auto'
import { deleteDB, openDB } from 'idb'
import { initialConfigState } from '../../constansts'
import { userConfigService } from '../../services/localStorage-service'
import { notifyProductDbChanged } from '../../services/product-db-events'
import { useDbBackup } from './useDbBackup'

jest.mock('../../services/product-db-events', () => ({
  notifyProductDbChanged: jest.fn(),
}))

let db
let dbName
let counter = 0

beforeEach(async () => {
  localStorage.clear()
  dbName = `backup-test-${counter++}`
  db = await openDB(dbName, 1, {
    upgrade(database) {
      const products = database.createObjectStore('products', { keyPath: 'id' })
      products.createIndex('unique-title', 'title', { unique: true })
      database.createObjectStore('categories', { keyPath: 'id' })
      database.createObjectStore('excel', { keyPath: 'id' })
    },
  })
})

afterEach(async () => {
  db.close()
  await deleteDB(dbName)
})

const readAll = async () => ({
  categories: await db.getAll('categories'),
  products: await db.getAll('products'),
  excel: await db.getAll('excel'),
})

const initialData = {
  categories: [{ id: 'old-category', title: 'Старая категория' }],
  products: [{ id: 'old-product', title: 'Старый товар' }],
  excel: [],
}

const seed = async (data) => {
  const tx = db.transaction(['categories', 'products', 'excel'], 'readwrite')
  data.categories.forEach((item) => tx.objectStore('categories').add(item))
  data.products.forEach((item) => tx.objectStore('products').add(item))
  data.excel?.forEach((item) => tx.objectStore('excel').add(item))
  await tx.done
}

test('rejects invalid product lifecycle dates without changing the database', async () => {
  await seed(initialData)
  await expect(
    useDbBackup(db).restoreFromBackup({
      categories: [],
      products: [{ id: 'product', deletionHistory: ['invalid'] }],
    }),
  ).rejects.toThrow('Некорректный резервный файл')
  expect(await readAll()).toEqual(initialData)
})

test('backs up and restores all records and fields, including deleted products', async () => {
  const parserConfig = {
    parserConcurrency: 3,
    requestIntervalMin: 1,
    requestIntervalMax: 4,
  }
  const savedConfig = {
    ...initialConfigState,
    ...parserConfig,
    exchangeRate: 7.5,
    deliveryRate: 8,
    excelFileId: 'excel-id',
    googleFolderId: 'parent-id',
    googleBackupFolderId: 'backup-id',
  }
  userConfigService.store(savedConfig)
  const data = {
    categories: [
      { id: 'category-1', subCategories: [{ id: 'child' }], selected: true },
      { id: 'category-2', title: 'Другая категория' },
    ],
    products: [
      {
        id: 'product-1',
        title: 'Товар',
        details: [{ value: 'значение' }],
        createdAt: '2025-01-01T10:00:00.000Z',
        updatedAt: '2025-01-02T10:00:00.000Z',
        deletionHistory: ['2024-12-01T10:00:00.000Z'],
      },
      {
        id: 'product-2',
        title: 'Удалённый товар',
        deleted: true,
        createdAt: '2025-01-01T10:00:00.000Z',
        deletedAt: '2025-01-03T10:00:00.000Z',
        deletionHistory: ['2025-01-03T10:00:00.000Z'],
      },
    ],
    excel: [
      {
        id: 'config',
        columns: [
          { name: 'Товар', field: 'title', width: 3 },
          { name: 'Код', field: 'id', width: 2 },
        ],
        categoryMappings: [
          { path: '/category/pistols/gas', value: 'pistols-gas' },
        ],
      },
    ],
  }
  await seed(data)
  const backup = useDbBackup(db)
  const file = await backup.createBackupFile()
  expect(JSON.parse(file)).toEqual({
    ...data,
    parserConfig,
    exchangeRate: 7.5,
    userConfig: savedConfig,
  })

  userConfigService.store({
    ...initialConfigState,
    parserConcurrency: 8,
    requestIntervalMin: 0,
    requestIntervalMax: 0,
  })
  await db.clear('products')
  await db.clear('categories')
  await db.clear('excel')
  await seed(initialData)
  await backup.restoreFromBackup(file)

  expect(await readAll()).toEqual(data)
  expect(userConfigService.obtain()).toEqual(savedConfig)
  expect(notifyProductDbChanged).toHaveBeenCalledTimes(1)
})

test('reads products and categories from the same database snapshot', async () => {
  await seed(initialData)
  const backup = useDbBackup(db).createBackupFile()
  const tx = db.transaction(['categories', 'products', 'excel'], 'readwrite')
  tx.objectStore('categories').put({ id: 'new-category' })
  tx.objectStore('products').put({ id: 'new-product' })
  tx.objectStore('excel').put({
    id: 'config',
    columns: [{ name: 'new', field: 'title', width: 2 }],
  })
  await tx.done

  expect(JSON.parse(await backup)).toEqual({
    ...initialData,
    parserConfig: {
      parserConcurrency: 10,
      requestIntervalMin: 0,
      requestIntervalMax: 0,
    },
    exchangeRate: initialConfigState.exchangeRate,
    userConfig: initialConfigState,
  })
})

test.each([
  ['invalid JSON', '{'],
  ['missing categories', { products: [] }],
  ['invalid products', { categories: [], products: null }],
  ['missing id', { categories: [{ title: 'missing' }], products: [] }],
  [
    'duplicate product ids',
    { categories: [], products: [{ id: '1' }, { id: '1' }] },
  ],
  [
    'duplicate category ids',
    { categories: [{ id: '1' }, { id: '1' }], products: [] },
  ],
  [
    'invalid Excel config',
    {
      categories: [],
      products: [],
      excel: [
        { id: 'config', columns: [{ name: 'x', field: 'title', width: 11 }] },
      ],
    },
  ],
  [
    'duplicate category mappings',
    {
      categories: [],
      products: [],
      excel: [
        {
          id: 'config',
          columns: [{ name: 'x', field: 'title', width: 2 }],
          categoryMappings: [
            { path: '/a', value: 'one' },
            { path: '/a', value: 'two' },
          ],
        },
      ],
    },
  ],
  ['invalid Excel store', { categories: [], products: [], excel: null }],
  ['invalid exchange rate', { categories: [], products: [], exchangeRate: -1 }],
  [
    'invalid user config',
    { categories: [], products: [], userConfig: { exchangeRate: -1 } },
  ],
  [
    'invalid parser config',
    {
      categories: [],
      products: [],
      parserConfig: {
        parserConcurrency: 0,
        requestIntervalMin: 2,
        requestIntervalMax: 1,
      },
    },
  ],
])('rejects %s without changing existing data', async (_label, data) => {
  await seed(initialData)

  await expect(useDbBackup(db).restoreFromBackup(data)).rejects.toThrow()
  expect(await readAll()).toEqual(initialData)
  expect(notifyProductDbChanged).not.toHaveBeenCalled()
})

test('rolls back both stores if a write fails asynchronously', async () => {
  const original = {
    ...initialData,
    excel: [
      { id: 'config', columns: [{ name: 'Код', field: 'id', width: 3 }] },
    ],
  }
  await seed(original)
  const data = {
    categories: [{ id: 'new-category' }],
    products: [
      { id: 'first', title: 'duplicate' },
      { id: 'second', title: 'duplicate' },
    ],
    excel: [
      {
        id: 'config',
        columns: [{ name: 'Название', field: 'title', width: 5 }],
      },
    ],
  }

  await expect(useDbBackup(db).restoreFromBackup(data)).rejects.toThrow()
  expect(await readAll()).toEqual(original)
  expect(notifyProductDbChanged).not.toHaveBeenCalled()
})

test('rolls back both stores if a write throws synchronously', async () => {
  await seed(initialData)
  const data = {
    categories: [{ id: 'new-category' }],
    products: [{ id: 'new-product', invalid: () => 'not cloneable' }],
  }

  await expect(useDbBackup(db).restoreFromBackup(data)).rejects.toThrow()
  expect(await readAll()).toEqual(initialData)
  expect(notifyProductDbChanged).not.toHaveBeenCalled()
})

test('restores a valid empty backup', async () => {
  await seed(initialData)
  await useDbBackup(db).restoreFromBackup({ categories: [], products: [] })
  expect(await readAll()).toEqual({ categories: [], products: [], excel: [] })
  expect(notifyProductDbChanged).toHaveBeenCalledTimes(1)
})

test('preserves Excel settings when restoring a legacy backup without them', async () => {
  const config = {
    id: 'config',
    columns: [{ name: 'Артикул', field: 'article', width: 4 }],
  }
  await db.put('excel', config)
  await useDbBackup(db).restoreFromBackup({ categories: [], products: [] })
  expect(await db.getAll('excel')).toEqual([config])
})

test('preserves parser settings when restoring a legacy backup without them', async () => {
  const parserConfig = {
    parserConcurrency: 4,
    requestIntervalMin: 2,
    requestIntervalMax: 5,
  }
  userConfigService.store({ ...initialConfigState, ...parserConfig })

  await useDbBackup(db).restoreFromBackup({ categories: [], products: [] })

  expect(userConfigService.obtain()).toMatchObject(parserConfig)
})

test('does not restore the historical exchange rate from a legacy backup', async () => {
  userConfigService.store({ ...initialConfigState, exchangeRate: 9 })
  await useDbBackup(db).restoreFromBackup({
    categories: [],
    products: [],
    exchangeRate: 4,
  })
  expect(userConfigService.obtain().exchangeRate).toBe(9)
})

test('clears Excel settings when restoring a backup with an empty Excel store', async () => {
  await db.put('excel', {
    id: 'config',
    columns: [{ name: 'Артикул', field: 'article', width: 4 }],
  })
  await useDbBackup(db).restoreFromBackup({
    categories: [],
    products: [],
    excel: [],
  })
  expect(await db.getAll('excel')).toEqual([])
})
