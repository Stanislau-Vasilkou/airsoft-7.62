import { IDBPDatabase } from 'idb'
import { Category } from '../../models/types'
import {
  AppDatabase,
  CATEGORIES_STORE_NAME,
} from '../../services/indexedDb-service'

const CATEGORIES_BATCH_SIZE = 200

export function useCategoryDBStore(db: IDBPDatabase<AppDatabase>) {
  const addCategory = async (category: Category) => {
    const tx = db.transaction(CATEGORIES_STORE_NAME, 'readwrite')
    const store = tx.objectStore(CATEGORIES_STORE_NAME)
    return await store.put(category)
  }

  const addCategories = async (categories: Category[]): Promise<void> => {
    for (
      let offset = 0;
      offset < categories.length;
      offset += CATEGORIES_BATCH_SIZE
    ) {
      const batch = categories.slice(offset, offset + CATEGORIES_BATCH_SIZE)
      const tx = db.transaction(CATEGORIES_STORE_NAME, 'readwrite')
      const store = tx.objectStore(CATEGORIES_STORE_NAME)
      const requests: Promise<unknown>[] = [tx.done]

      try {
        for (const category of batch) {
          requests.push(store.put(category))
        }
      } catch (error) {
        tx.abort()
        await Promise.allSettled(requests)
        throw error
      }

      await Promise.all(requests)
    }
  }

  const getCategory = async (id: string) => {
    const tx = db.transaction(CATEGORIES_STORE_NAME, 'readonly')
    const store = tx.objectStore(CATEGORIES_STORE_NAME)
    return await store.get(id)
  }

  const deleteCategory = async (id: string) => {
    const tx = db.transaction(CATEGORIES_STORE_NAME, 'readwrite')
    const store = tx.objectStore(CATEGORIES_STORE_NAME)
    return await store.delete(id)
  }

  const getAllCategories = async (): Promise<Category[]> => {
    const tx = db.transaction(CATEGORIES_STORE_NAME, 'readonly')
    const store = tx.objectStore(CATEGORIES_STORE_NAME)
    return await store.getAll()
  }

  const clearCategoriesStore = async (): Promise<void> => {
    const tx = db.transaction(CATEGORIES_STORE_NAME, 'readwrite')
    const store = tx.objectStore(CATEGORIES_STORE_NAME)
    store.clear()
  }

  return {
    addCategory,
    addCategories,
    clearCategoriesStore,
    getCategory,
    deleteCategory,
    getAllCategories,
  }
}
