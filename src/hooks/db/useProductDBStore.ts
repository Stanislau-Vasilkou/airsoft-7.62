import { IDBPDatabase } from 'idb'
import { Product } from '../../models/types'
import {
  AppDatabase,
  PRODUCTS_STORE_INDEXES,
  PRODUCTS_STORE_NAME,
} from '../../services/indexedDb-service'
import { notifyProductDbChanged } from '../../services/product-db-events'
import { readDeletionDates } from '../../utils/product-lifecycle'

const PRODUCTS_BATCH_SIZE = 200

const equalProductData = (left: unknown, right: unknown): boolean => {
  if (left === right) {
    return true
  }
  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((value, index) => equalProductData(value, right[index]))
    )
  }
  if (
    !left ||
    !right ||
    typeof left !== 'object' ||
    typeof right !== 'object'
  ) {
    return false
  }
  const leftRecord = left as Record<string, unknown>
  const rightRecord = right as Record<string, unknown>
  const keys = new Set([
    ...Object.keys(leftRecord),
    ...Object.keys(rightRecord),
  ])
  return Array.from(keys).every((key) =>
    equalProductData(leftRecord[key], rightRecord[key]),
  )
}

const withoutLifecycleFields = (product: Product) => {
  const data = { ...product }
  delete data.createdAt
  delete data.updatedAt
  delete data.deletedAt
  delete data.deleted
  delete data.deletionHistory
  return data
}

const prepareProductForStorage = (
  product: Product,
  stored: Product | undefined,
  now: string,
): Product => {
  const result = { ...product }
  delete result.createdAt
  delete result.updatedAt
  delete result.deletedAt
  delete result.deletionHistory

  const deletionHistory = stored
    ? readDeletionDates(stored)
    : { dates: [], errors: [] }
  if (deletionHistory.errors.length) {
    throw new Error(deletionHistory.errors.join('; '))
  }

  if (!stored) {
    result.createdAt = now
  } else {
    if (stored.createdAt !== undefined) {
      result.createdAt = stored.createdAt
    }
    const updatedAt = equalProductData(
      withoutLifecycleFields(stored),
      withoutLifecycleFields(product),
    )
      ? stored.updatedAt
      : now
    if (updatedAt !== undefined) {
      result.updatedAt = updatedAt
    }
  }

  if (product.deleted) {
    const deletedAt = stored?.deleted ? stored.deletedAt : now
    if (deletedAt !== undefined) {
      result.deletedAt = deletedAt
      if (
        !stored?.deleted &&
        !deletionHistory.dates.some(
          (date) => Date.parse(date) === Date.parse(deletedAt),
        )
      ) {
        deletionHistory.dates.push(deletedAt)
      }
    }
  }
  if (deletionHistory.dates.length) {
    result.deletionHistory = deletionHistory.dates
  }
  return result
}

export function useProductDBStore(db: IDBPDatabase<AppDatabase>) {
  const addProduct = async (product: Product) => {
    const tx = db.transaction(PRODUCTS_STORE_NAME, 'readwrite')
    const store = tx.objectStore(PRODUCTS_STORE_NAME)
    const stored = await store.get(product.id)
    const result = await store.put(
      prepareProductForStorage(product, stored, new Date().toISOString()),
    )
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
        const reads: Promise<Product | undefined>[] = []

        try {
          for (const product of batch) {
            reads.push(store.get(product.id))
          }
        } catch (error) {
          tx.abort()
          await Promise.allSettled([...requests, ...reads])
          throw error
        }

        let storedProducts: (Product | undefined)[]
        try {
          storedProducts = await Promise.all(reads)
        } catch (error) {
          await Promise.allSettled(requests)
          throw error
        }

        try {
          const currentProducts = new Map<string, Product | undefined>()
          const now = new Date().toISOString()
          batch.forEach((product, index) => {
            const stored = currentProducts.has(product.id)
              ? currentProducts.get(product.id)
              : storedProducts[index]
            const next = prepareProductForStorage(product, stored, now)
            currentProducts.set(product.id, next)
            requests.push(store.put(next))
          })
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
