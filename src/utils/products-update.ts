import { Product } from '../models/types'
import type { ProductsPageResult } from '../services/api/page-loaders-service'

export const prepareProductsUpdate = (
  storedProducts: Product[],
  paths: string[],
  results: ProductsPageResult[],
) => {
  const storedById = new Map(
    storedProducts.map((product) => [product.id, product]),
  )
  const parsedById = new Map(
    results.flatMap(({ products }) =>
      products.map((product) => [product.id, product] as const),
    ),
  )
  const failedPaths = new Set(
    paths.filter((_, index) => results[index].failedPage !== undefined),
  )
  const updatedProducts: Product[] = []
  const newProducts: Product[] = []

  for (const product of parsedById.values()) {
    const stored = storedById.get(product.id)
    const withoutPrice = !product.price?.trim()

    if (stored) {
      updatedProducts.push({
        ...stored,
        price: product.price,
        ...(withoutPrice ? { deleted: true } : {}),
      })
    } else {
      newProducts.push({
        ...product,
        ...(withoutPrice ? { deleted: true } : {}),
      })
    }
  }

  const deletedProducts = storedProducts
    .filter(
      (product) =>
        !product.deleted &&
        !parsedById.has(product.id) &&
        !failedPaths.has(product.path),
    )
    .map((product) => ({ ...product, deleted: true }))

  return { updatedProducts, newProducts, deletedProducts, failedPaths }
}
