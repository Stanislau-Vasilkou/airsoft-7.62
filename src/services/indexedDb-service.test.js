/* eslint-env jest */
import 'core-js/stable/structured-clone'
import 'fake-indexeddb/auto'
import { deleteDB, openDB } from 'idb'
import { getDb } from './indexedDb-service'

test('upgrades an existing database without losing products or categories', async () => {
  const oldDb = await openDB('main', 1, {
    upgrade(db) {
      db.createObjectStore('products', { keyPath: 'id' })
      db.createObjectStore('categories', { keyPath: 'id' })
    },
  })
  await oldDb.put('products', { id: 'product' })
  await oldDb.put('categories', { id: 'category' })
  oldDb.close()

  const db = await getDb()
  expect(db.version).toBe(2)
  expect(await db.getAll('products')).toEqual([{ id: 'product' }])
  expect(await db.getAll('categories')).toEqual([{ id: 'category' }])
  expect(await db.getAll('excel')).toEqual([])
  db.close()
  await deleteDB('main')
})
