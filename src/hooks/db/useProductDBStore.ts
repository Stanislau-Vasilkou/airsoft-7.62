import { IDBPDatabase } from 'idb'
import { Product } from '../../models/types'
import {
  AppDatabase,
  PRODUCTS_STORE_INDEXES,
  PRODUCTS_STORE_NAME,
} from '../../services/indexedDb-service'
import { notifyProductDbChanged } from '../../services/product-db-events'

const PRODUCTS_BATCH_SIZE = 200

export function useProductDBStore(db: IDBPDatabase<AppDatabase>) {
  const addProduct = async (product: Product) => {
    const tx = db.transaction(PRODUCTS_STORE_NAME, 'readwrite')
    const store = tx.objectStore(PRODUCTS_STORE_NAME)
    const result = await store.put(product)
    await tx.done
    notifyProductDbChanged()
    return result
  }

  const addProducts = async (
    products: Product[],
    onProgress?: (savedCount: number) => void,
  ): Promise<void> => {
    let savedCount = 0

    try {
      for (
        let offset = 0;
        offset < products.length;
        offset += PRODUCTS_BATCH_SIZE
      ) {
        const batch = products.slice(offset, offset + PRODUCTS_BATCH_SIZE)
        const tx = db.transaction(PRODUCTS_STORE_NAME, 'readwrite')
        const store = tx.objectStore(PRODUCTS_STORE_NAME)
        const requests: Promise<unknown>[] = [tx.done]

        try {
          for (const product of batch) {
            requests.push(store.put(product))
          }
        } catch (error) {
          tx.abort()
          await Promise.allSettled(requests)
          throw error
        }

        await Promise.all(requests)
        savedCount += batch.length
        onProgress?.(savedCount)
      }
    } finally {
      if (savedCount > 0) {
        notifyProductDbChanged()
      }
    }
  }

  const getProduct = async (id: string) => {
    const tx = db.transaction(PRODUCTS_STORE_NAME, 'readonly')
    const store = tx.objectStore(PRODUCTS_STORE_NAME)
    return await store.get(id)
  }

  const deleteProduct = async (id: string) => {
    const tx = db.transaction(PRODUCTS_STORE_NAME, 'readwrite')
    const store = tx.objectStore(PRODUCTS_STORE_NAME)
    const result = await store.delete(id)
    await tx.done
    notifyProductDbChanged()
    return result
  }

  const getAllProducts = async (): Promise<Product[]> => {
    const tx = db.transaction(PRODUCTS_STORE_NAME, 'readonly')
    const store = tx.objectStore(PRODUCTS_STORE_NAME)
    return await store.getAll()
  }

  const findAllBySearchTerm = async (
    searchTerm: string,
    searchByArticle = false,
  ): Promise<Product[]> => {
    const products = await getAllProducts()
    const searchTerms = searchTerm
      .toLocaleLowerCase()
      .trim()
      .split(/\s+/)
      .filter(Boolean)

    return products.filter((product) => {
      if (searchByArticle) {
        const article = product.article?.toLocaleLowerCase() || ''
        return searchTerms.every((term) => article.includes(term))
      }

      const searchableText = [
        product.id,
        product.image,
        product.title,
        product.price,
        product.details,
      ]
        .map((field) =>
          (typeof field === 'string'
            ? field
            : JSON.stringify(field) || ''
          ).toLocaleLowerCase(),
        )
        .join(' ')

      return searchTerms.every((term) => searchableText.includes(term))
    })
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
    await store.clear()
    await tx.done
    notifyProductDbChanged()
  }

  return {
    addProduct,
    addProducts,
    clearProductsStore,
    countProducts,
    countProductsByIndex,
    deleteProduct,
    findAllByCategoryPath,
    findAllByParentCategory,
    getAllIndexesKeys,
    getAllProducts,
    getProduct,
    findAllBySearchTerm,
  }
}
