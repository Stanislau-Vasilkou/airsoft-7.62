import pLimit from 'p-limit'
import { useState } from 'react'
import {
  getAllPaginatedProductsDataFromPage,
  ProductsPageResult,
} from '../services/api/page-loaders-service'

const throwIfAborted = (signal?: AbortSignal) => {
  if (signal?.aborted) {
    const error = new Error('Загрузка отменена')
    error.name = 'AbortError'
    throw error
  }
}

export const useDownloadProductsInCategory = () => {
  const [isLoading, setIsLoading] = useState(false)
  const [count, setCount] = useState(0)
  const [countExecuted, setCountExecuted] = useState(0)
  const [failedRequestsCount, setFailedRequestsCount] = useState(0)
  const [failedRequestsExecuted, setFailedRequestsExecuted] = useState(0)

  const getProductsListByCategories = async (
    paths: string[],
    limitCount = 10,
    signal?: AbortSignal,
  ): Promise<ProductsPageResult[]> => {
    const limit = pLimit(Math.max(1, Math.floor(limitCount)))
    setIsLoading(true)
    setCount(paths.length)
    setCountExecuted(0)
    setFailedRequestsCount(0)
    setFailedRequestsExecuted(0)

    try {
      const results = await Promise.all(
        paths.map((path) =>
          limit(async () => {
            throwIfAborted(signal)
            const result = signal
              ? await getAllPaginatedProductsDataFromPage(path, 1, [], signal)
              : await getAllPaginatedProductsDataFromPage(path)
            throwIfAborted(signal)
            setCountExecuted((prev) => prev + 1)
            return result
          }),
        ),
      )
      throwIfAborted(signal)

      const failedRequests = results
        .map((result, index) => ({ result, index }))
        .filter(({ result }) => result.failedPage !== undefined)
      setFailedRequestsCount(failedRequests.length)

      await Promise.all(
        failedRequests.map(({ result, index }) =>
          limit(async () => {
            throwIfAborted(signal)
            results[index] = signal
              ? await getAllPaginatedProductsDataFromPage(
                  paths[index],
                  result.failedPage,
                  result.products,
                  signal,
                )
              : await getAllPaginatedProductsDataFromPage(
                  paths[index],
                  result.failedPage,
                  result.products,
                )
            throwIfAborted(signal)
            setFailedRequestsExecuted((prev) => prev + 1)
          }),
        ),
      )
      throwIfAborted(signal)
      return results
    } finally {
      setIsLoading(false)
    }
  }

  const resetData = () => {
    setCount(0)
    setCountExecuted(0)
    setFailedRequestsCount(0)
    setFailedRequestsExecuted(0)
  }

  return {
    getProductsListByCategories,
    isLoading,
    count,
    countExecuted,
    failedRequestsCount,
    failedRequestsExecuted,
    resetData,
  }
}
