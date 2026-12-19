/* eslint-env jest */
import { useCategoryDBStore } from './useCategoryDBStore'

test('saves categories in committed batches of 200', async () => {
  const createTransaction = () => ({
    done: Promise.resolve(),
    objectStore: jest.fn().mockReturnValue({
      put: jest.fn().mockResolvedValue('id'),
    }),
    abort: jest.fn(),
  })
  const first = createTransaction()
  const second = createTransaction()
  const db = {
    transaction: jest
      .fn()
      .mockReturnValueOnce(first)
      .mockReturnValueOnce(second),
  }
  const categories = Array.from({ length: 205 }, (_, id) => ({
    id: String(id),
  }))

  await useCategoryDBStore(db).addCategories(categories)

  expect(db.transaction).toHaveBeenCalledTimes(2)
  expect(first.objectStore().put).toHaveBeenCalledTimes(200)
  expect(second.objectStore().put).toHaveBeenCalledTimes(5)
})
