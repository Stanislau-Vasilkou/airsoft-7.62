import pLimit from 'p-limit'
import { useState } from 'react'
import { Product } from '../models/types'
import { getProductDetailsFromPage } from '../services/api/page-loaders-service'

export const useDownloadProductsDetails = () => {
  const [isLoading, setIsLoading] = useState(false)
  const [count, setCount] = useState(0)
  const [countExecuted, setCountExecuted] = useState(0)

  const getProductsDetailsList = async (
    products: Product[],
    limitCount = 20,
  ): Promise<Product[]> => {
    const limit = pLimit(limitCount)
    setIsLoading(true)
    setCount(products.length)

    const requests = products.map(async (product) => {
      return limit(async () => {
        const productDetails = await getProductDetailsFromPage(product.id)
        setCountExecuted((prev) => prev + 1)
        return {
          ...product,
          ...productDetails,
        }
      })
    }, [])

    const productsDetailsList = await Promise.all(requests)
    setIsLoading(false)
    return productsDetailsList
  }

  const resetData = () => {
    setCount(0)
    setCountExecuted(0)
  }

  return {
    getProductsDetailsList,
    isLoading,
    count,
    countExecuted,
    resetData,
  }
}
