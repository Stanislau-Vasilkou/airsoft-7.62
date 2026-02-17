import { IDBPDatabase } from 'idb'
import { Product } from '../../models/types'
import {
  AppDatabase,
  PRODUCTS_STORE_INDEXES,
  PRODUCTS_STORE_NAME,
} from '../../services/indexedDb-service'

export function useProductDBStore(db: IDBPDatabase<AppDatabase>) {
  const addProduct = async (product: Product) => {
    const tx = db.transaction(PRODUCTS_STORE_NAME, 'readwrite')
    const store = tx.objectStore(PRODUCTS_STORE_NAME)
    return await store.put(product)
  }

  const getProduct = async (id: string) => {
    const tx = db.transaction(PRODUCTS_STORE_NAME, 'readonly')
    const store = tx.objectStore(PRODUCTS_STORE_NAME)
    return await store.get(id)
  }

  const deleteProduct = async (id: string) => {
    const tx = db.transaction(PRODUCTS_STORE_NAME, 'readwrite')
    const store = tx.objectStore(PRODUCTS_STORE_NAME)
    return await store.delete(id)
  }

  const getAllProducts = async (): Promise<Product[]> => {
    const tx = db.transaction(PRODUCTS_STORE_NAME, 'readonly')
    const store = tx.objectStore(PRODUCTS_STORE_NAME)
    return await store.getAll()
  }

  const findAllByCategoryPath = async (
    category: string,
  ): Promise<Product[]> => {
    const tx = db.transaction(PRODUCTS_STORE_NAME, 'readonly')
    const index = tx
      .objectStore(PRODUCTS_STORE_NAME)
      .index(PRODUCTS_STORE_INDEXES.PATH_INDEX)
    return await index.getAll(category)
  }

  const findAllByParentCategory = async (
    category: string,
  ): Promise<Product[]> => {
    const tx = db.transaction(PRODUCTS_STORE_NAME, 'readonly')
    const index = tx
      .objectStore(PRODUCTS_STORE_NAME)
      .index(PRODUCTS_STORE_INDEXES.PARENT_CATEGORY_INDEX)
    return await index.getAll(category)
  }

  const countProductsByIndex = async (
    indexValue: PRODUCTS_STORE_INDEXES,
    keyValue: string,
  ): Promise<number> => {
    const tx = db.transaction(PRODUCTS_STORE_NAME, 'readonly')
    const index = tx.objectStore(PRODUCTS_STORE_NAME).index(indexValue)
    return await index.count(keyValue)
  }

  const countProducts = async (): Promise<number> => {
    const tx = db.transaction(PRODUCTS_STORE_NAME, 'readonly')
    const objectStore = tx.objectStore(PRODUCTS_STORE_NAME)
    return await objectStore.count()
  }

  const getAllIndexesKeys = async (
    indexValue: PRODUCTS_STORE_INDEXES,
  ): Promise<IDBValidKey[]> => {
    const tx = db.transaction(PRODUCTS_STORE_NAME, 'readonly')
    const index = tx.objectStore(PRODUCTS_STORE_NAME).index(indexValue)
    return await index.getAllKeys()
  }

  const clearProductsStore = async (): Promise<void> => {
    const tx = db.transaction(PRODUCTS_STORE_NAME, 'readwrite')
    const store = tx.objectStore(PRODUCTS_STORE_NAME)
    store.clear()
  }

  return {
    addProduct,
    clearProductsStore,
    countProducts,
    countProductsByIndex,
    deleteProduct,
    findAllByCategoryPath,
    findAllByParentCategory,
    getAllIndexesKeys,
    getAllProducts,
    getProduct,
  }
}
