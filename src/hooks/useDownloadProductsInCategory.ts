import pLimit from 'p-limit'
import { useState } from 'react'
import {
  getAllPaginatedProductsDataFromPage,
  ProductsPageResult,
} from '../services/api/page-loaders-service'

export const useDownloadProductsInCategory = () => {
  const [isLoading, setIsLoading] = useState(false)
  const [count, setCount] = useState(0)
  const [countExecuted, setCountExecuted] = useState(0)
  const [failedRequestsCount, setFailedRequestsCount] = useState(0)
  const [failedRequestsExecuted, setFailedRequestsExecuted] = useState(0)

  const getProductsListByCategories = async (
    paths: string[],
    limitCount = 10,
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
            const result = await getAllPaginatedProductsDataFromPage(path)
            setCountExecuted((prev) => prev + 1)
            return result
          }),
        ),
      )

      const failedRequests = results
        .map((result, index) => ({ result, index }))
        .filter(({ result }) => result.failedPage !== undefined)
      setFailedRequestsCount(failedRequests.length)

      await Promise.all(
        failedRequests.map(({ result, index }) =>
          limit(async () => {
            results[index] = await getAllPaginatedProductsDataFromPage(
              paths[index],
              result.failedPage,
              result.products,
            )
            setFailedRequestsExecuted((prev) => prev + 1)
          }),
        ),
      )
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
