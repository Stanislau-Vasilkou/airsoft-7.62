import React, {
  createContext,
  FC,
  PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import { useProductDBStore } from '../hooks/db/useProductDBStore'
import { subscribeToProductDbChanges } from '../services/product-db-events'
import { IndexedDbContext } from './IndexedDbProvider'

export type ProductsCount = {
  all: number
  active: number
}

type ProductStatsContextValue = {
  productsCount: ProductsCount
  refreshProductsCount: () => Promise<void>
}

const ProductStatsContext = createContext<ProductStatsContextValue | null>(null)

export const ProductStatsProvider: FC<PropsWithChildren> = ({ children }) => {
  const db = useContext(IndexedDbContext)
  const { getAllProducts } = useProductDBStore(db)
  const getAllProductsRef = useRef(getAllProducts)
  const [productsCount, setProductsCount] = useState<ProductsCount>({
    all: 0,
    active: 0,
  })

  useEffect(() => {
    getAllProductsRef.current = getAllProducts
  }, [getAllProducts])

  const refreshProductsCount = useCallback(async () => {
    const products = await getAllProductsRef.current()
    setProductsCount({
      all: products.length,
      active: products.filter(({ deleted }) => !deleted).length,
    })
  }, [])

  // @ts-ignore
  useEffect(() => {
    refreshProductsCount()
    return subscribeToProductDbChanges(() => {
      refreshProductsCount()
    })
  }, [refreshProductsCount])

  return (
    <ProductStatsContext.Provider
      value={{ productsCount, refreshProductsCount }}
    >
      {children}
    </ProductStatsContext.Provider>
  )
}

export const useProductStats = () => {
  const context = useContext(ProductStatsContext)

  if (!context) {
    throw new Error(
      'useProductStats must be used within a ProductStatsProvider',
    )
  }

  return context
}
