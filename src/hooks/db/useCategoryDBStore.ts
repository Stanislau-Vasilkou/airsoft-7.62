import { IDBPDatabase } from 'idb'
import { Category } from '../../models/types'
import {
  AppDatabase,
  CATEGORIES_STORE_NAME,
} from '../../services/indexedDb-service'

export function useCategoryDBStore(db: IDBPDatabase<AppDatabase>) {
  const addCategory = async (category: Category) => {
    const tx = db.transaction(CATEGORIES_STORE_NAME, 'readwrite')
    const store = tx.objectStore(CATEGORIES_STORE_NAME)
    return await store.put(category)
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
    clearCategoriesStore,
    getCategory,
    deleteCategory,
    getAllCategories,
  }
}
