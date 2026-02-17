import pLimit from 'p-limit'
import { useState } from 'react'
import { Product } from '../models/types'
import { getAllPaginatedProductsDataFromPage } from '../services/api/page-loaders-service'

export const useDownloadProductsInCategory = () => {
  const [isLoading, setIsLoading] = useState(false)
  const [count, setCount] = useState(0)
  const [countExecuted, setCountExecuted] = useState(0)

  const getProductsListByCategories = async (
    paths: string[],
    limitCount = 20,
  ): Promise<Product[][]> => {
    const limit = pLimit(limitCount)
    setIsLoading(true)

    setCount(paths.length)
    const productsPromises = paths.map(async (path) => {
      return limit(async () => {
        const products = await getAllPaginatedProductsDataFromPage(path)
        setCountExecuted((prev) => prev + 1)
        return products
      })
    })

    const products = await Promise.all(productsPromises)
    setIsLoading(false)
    return products
  }

  const resetData = () => {
    setCount(0)
    setCountExecuted(0)
  }

  return {
    getProductsListByCategories,
    isLoading,
    count,
    countExecuted,
    resetData,
  }
}
