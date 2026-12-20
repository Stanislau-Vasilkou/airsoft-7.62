import pLimit from 'p-limit'
import { useState } from 'react'
import { Product } from '../models/types'
import { getProductDetailsFromPage } from '../services/api/page-loaders-service'

const throwIfAborted = (signal?: AbortSignal) => {
  if (signal?.aborted) {
    const error = new Error('Загрузка отменена')
    error.name = 'AbortError'
    throw error
  }
}

export const useDownloadProductsDetails = () => {
  const [isLoading, setIsLoading] = useState(false)
  const [count, setCount] = useState(0)
  const [countExecuted, setCountExecuted] = useState(0)
  const [initialFailedCount, setInitialFailedCount] = useState(0)
  const [failedRequestsCount, setFailedRequestsCount] = useState(0)
  const [failedRequestsExecuted, setFailedRequestsExecuted] = useState(0)
  const [duplicateCount, setDuplicateCount] = useState(0)

  const getProductsDetailsList = async (
    products: Product[],
    limitCount = 10,
    signal?: AbortSignal,
  ): Promise<{
    products: Product[]
    failedIds: string[]
    duplicateCount: number
  }> => {
    const limit = pLimit(Math.max(1, Math.floor(limitCount)))
    const uniqueProducts = Array.from(
      new Map(products.map((product) => [product.id, product])).values(),
    )
    const duplicates = products.length - uniqueProducts.length
    setIsLoading(true)
    setCount(uniqueProducts.length)
    setCountExecuted(0)
    setInitialFailedCount(0)
    setFailedRequestsCount(0)
    setFailedRequestsExecuted(0)
    setDuplicateCount(duplicates)
    try {
      const productsWithDetails = new Map<string, Product>()
      const failedProducts = await Promise.all(
        uniqueProducts.map((product) =>
          limit(async () => {
            throwIfAborted(signal)
            const productDetails = signal
              ? await getProductDetailsFromPage(product.id, signal)
              : await getProductDetailsFromPage(product.id)
            throwIfAborted(signal)
            productsWithDetails.set(product.id, {
              ...product,
              ...productDetails,
            })
            setCountExecuted((prev) => prev + 1)
            if (productDetails) {
              return null
            }
            setInitialFailedCount((prev) => prev + 1)
            return product
          }),
        ),
      )
      throwIfAborted(signal)
      const retryProducts = Array.from(
        new Map(
          failedProducts
            .filter((product): product is Product => product !== null)
            .map((product) => [product.id, product]),
        ).values(),
      )
      setFailedRequestsCount(retryProducts.length)

      const retryResults = await Promise.all(
        retryProducts.map((product) =>
          limit(async () => {
            throwIfAborted(signal)
            const productDetails = signal
              ? await getProductDetailsFromPage(product.id, signal)
              : await getProductDetailsFromPage(product.id)
            throwIfAborted(signal)
            setFailedRequestsExecuted((prev) => prev + 1)
            if (productDetails) {
              productsWithDetails.set(product.id, {
                ...product,
                ...productDetails,
              })
              return null
            }
            return product.id
          }),
        ),
      )
      throwIfAborted(signal)

      return {
        products: uniqueProducts.map(
          (product) => productsWithDetails.get(product.id) || product,
        ),
        failedIds: retryResults.filter((id): id is string => id !== null),
        duplicateCount: duplicates,
      }
    } finally {
      setIsLoading(false)
    }
  }

  const resetData = () => {
    setCount(0)
    setCountExecuted(0)
    setInitialFailedCount(0)
    setFailedRequestsCount(0)
    setFailedRequestsExecuted(0)
    setDuplicateCount(0)
  }

  return {
    getProductsDetailsList,
    isLoading,
    count,
    countExecuted,
    initialFailedCount,
    failedRequestsCount,
    failedRequestsExecuted,
    duplicateCount,
    resetData,
  }
}
