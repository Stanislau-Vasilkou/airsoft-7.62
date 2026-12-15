import { Card, Empty, Flex, Image, Spin, Typography } from 'antd'
import React, { FC, useContext, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useCategoryDBStore } from '../hooks/db/useCategoryDBStore'
import { useProductDBStore } from '../hooks/db/useProductDBStore'
import { Category, Product } from '../models/types'
import { IndexedDbContext } from '../providers/IndexedDbProvider'
import { getAllProductsLeafsPaths } from '../utils'
import { ProductsTable } from './ProductsTable'

type CategoryPreview = {
  category: Category
  products: Product[]
}

const findCategoryByPath = (
  categories: Category[],
  path: string,
): Category | undefined => {
  for (const category of categories) {
    if (category.path === path) {
      return category
    }

    const nestedCategory = findCategoryByPath(category.subCategories, path)
    if (nestedCategory) {
      return nestedCategory
    }
  }

  return undefined
}

const getProductsInCategory = (
  category: Category,
  products: Product[],
): Product[] => {
  const categoryPaths = new Set(getAllProductsLeafsPaths(category))
  return products.filter((product) => categoryPaths.has(product.path))
}

export const CategoryBrowser: FC = () => {
  const [loading, setLoading] = useState(true)
  const [category, setCategory] = useState<Category>()
  const [previews, setPreviews] = useState<CategoryPreview[]>([])
  const db = useContext(IndexedDbContext)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const categoryStore = useCategoryDBStore(db)
  const productStore = useProductDBStore(db)
  const categoryStoreRef = useRef(categoryStore)
  const productStoreRef = useRef(productStore)

  useEffect(() => {
    categoryStoreRef.current = categoryStore
    productStoreRef.current = productStore
  }, [categoryStore, productStore])

  useEffect(() => {
    let isMounted = true

    const loadCategory = async () => {
      setLoading(true)
      const [categories, products] = await Promise.all([
        categoryStoreRef.current.getAllCategories(),
        productStoreRef.current.getAllProducts(),
      ])
      const currentCategory = findCategoryByPath(categories, pathname)

      if (!isMounted) {
        return
      }

      setCategory(currentCategory)
      setPreviews(
        (currentCategory?.subCategories ?? []).map((childCategory) => ({
          category: childCategory,
          products: getProductsInCategory(childCategory, products),
        })),
      )
      setLoading(false)
    }

    void loadCategory()

    return () => {
      isMounted = false
    }
  }, [pathname])

  if (loading) {
    return (
      <Flex align="center" justify="center" style={{ height: '100%' }}>
        <Spin />
      </Flex>
    )
  }

  if (!category) {
    return <Empty description="Категория не найдена" />
  }

  if (!category.subCategories.length) {
    return <ProductsTable />
  }

  return (
    <Flex vertical gap={16} style={{ height: '100%', minHeight: 0 }}>
      <Typography.Title level={3} style={{ margin: 0 }}>
        {category.title}
      </Typography.Title>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
          gap: 16,
          overflowY: 'auto',
          padding: '4px 4px 16px',
        }}
      >
        {previews.map(({ category: childCategory, products }) => {
          const previewImages = products
            .filter(({ deleted, image }) => !deleted && image)
            .slice(0, 4)

          return (
            <Card
              key={childCategory.path}
              hoverable
              onClick={() => navigate(childCategory.path, { replace: true })}
              cover={
                <div style={{ height: 160, padding: 4, overflow: 'hidden' }}>
                  {previewImages.length ? (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(2, 1fr)',
                        gridTemplateRows: 'repeat(2, 1fr)',
                        gap: 4,
                        height: '100%',
                        minWidth: 0,
                        minHeight: 0,
                      }}
                    >
                      {previewImages.map((product) => (
                        <div
                          key={product.id}
                          style={{
                            minWidth: 0,
                            minHeight: 0,
                            overflow: 'hidden',
                          }}
                        >
                          <Image
                            preview
                            src={product.image}
                            alt={product.title}
                            style={{
                              display: 'block',
                              width: '100%',
                              height: '100%',
                              objectFit: 'cover',
                            }}
                            onClick={(event) => event.stopPropagation()}
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <Flex
                      align="center"
                      justify="center"
                      style={{ width: '100%' }}
                    >
                      <Typography.Text type="secondary">
                        Нет изображений
                      </Typography.Text>
                    </Flex>
                  )}
                </div>
              }
            >
              <Card.Meta
                title={childCategory.title}
                description={`Записей: ${products.length.toLocaleString('ru-RU')}`}
              />
            </Card>
          )
        })}
      </div>
    </Flex>
  )
}
