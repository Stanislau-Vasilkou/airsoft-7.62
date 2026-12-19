import {
  Alert,
  Button,
  Flex,
  message,
  Modal,
  Table,
  TableProps,
  Tabs,
  TabsProps,
} from 'antd'
import React, {
  FC,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useLocation } from 'react-router'
import { useSearchParams } from 'react-router-dom'
import { ROUTES } from '../constansts'
import { useProductDBStore } from '../hooks/db/useProductDBStore'
import { useProductTableColumns } from '../hooks/useProductTableColumns'
import { Product, QueryParams } from '../models/types'
import { IndexedDbContext } from '../providers/IndexedDbProvider'
import { BreadcrumbsWrapper } from './Breadcrumbs/BreadcrumbsWrapper'
import { ProductCard, ProductCardRef } from './ProductCard'

export const ProductsTable: FC = () => {
  const [messageApi, contextHolder] = message.useMessage()
  const [loading, setLoading] = useState(false)
  const db = useContext(IndexedDbContext)
  const [products, setProducts] = useState<Product[]>([])
  const [editedProduct, setEditedProduct] = useState<Product>({} as Product)
  const productCardRef = useRef<ProductCardRef>(null)
  const [searchParams] = useSearchParams()
  const searchTerm = searchParams.get(QueryParams.SEARCH)?.trim() || ''
  const searchByArticle =
    searchParams.get(QueryParams.SEARCH_BY_ARTICLE) === 'true'
  const searchParamsString = searchParams.toString()
  const invalidCategoryPaths = useMemo(
    () =>
      new URLSearchParams(searchParamsString).getAll(QueryParams.CATEGORIES),
    [searchParamsString],
  )

  const { pathname } = useLocation()

  const {
    findAllByCategoryPath,
    addProduct,
    getProduct,
    getAllProducts,
    findAllBySearchTerm,
  } = useProductDBStore(db)
  const searchStoreRef = useRef({
    findAllByCategoryPath,
    findAllBySearchTerm,
    getAllProducts,
  })

  useEffect(() => {
    searchStoreRef.current = {
      findAllByCategoryPath,
      findAllBySearchTerm,
      getAllProducts,
    }
  }, [findAllByCategoryPath, findAllBySearchTerm, getAllProducts])

  const loadProducts = useCallback(async () => {
    setLoading(true)
    const { findAllByCategoryPath, findAllBySearchTerm, getAllProducts } =
      searchStoreRef.current
    const storedProduct =
      pathname === ROUTES.invalidProducts
        ? (await getAllProducts()).filter(
            ({ article, path, price }) =>
              (!invalidCategoryPaths.length ||
                invalidCategoryPaths.includes(path)) &&
              (!article?.trim() || !price?.trim()),
          )
        : searchTerm.length
          ? await findAllBySearchTerm(searchTerm, searchByArticle)
          : await findAllByCategoryPath(pathname)
    setProducts(storedProduct)
    setLoading(false)
  }, [pathname, searchTerm, searchByArticle, invalidCategoryPaths])

  useEffect(() => {
    loadProducts()
  }, [loadProducts, db])

  const handleViewProductClick = (product: Product) => () => {
    setEditedProduct(product)
  }

  const handleSaveEditedProduct = async (data: {
    article: string
    price: string
    details: Required<Product>['details']
  }) => {
    setLoading(true)
    await addProduct({
      ...editedProduct,
      article: data.article.trim(),
      price: data.price,
      details: data.details,
    })
    await loadProducts()
    message.info('Данные по продукту обновлены')
    setEditedProduct({} as Product)
    setLoading(false)
  }

  const handleRepairProductClick = (id: string) => async () => {
    setLoading(true)
    const product = await getProduct(id)
    if (product) {
      await addProduct({ ...product, deleted: false })
      await loadProducts()
    }
    message.info('Продукт перемещен в "Активные"')
    setLoading(false)
  }

  const handleDeleteProductClick = (id: string) => async () => {
    setLoading(true)
    const product = await getProduct(id)
    if (product) {
      await addProduct({ ...product, deleted: true })
      await loadProducts()
    }
    message.info('Продукт перемещен в "Удаленные"')
    setLoading(false)
  }

  const handleRestoreDeletedProducts = async () => {
    for (const product of deletedProducts) {
      await addProduct({ ...product, deleted: false })
    }
    messageApi.info(`Восстановлено ${deletedProducts.length} записей`)
    await loadProducts()
  }

  const columns = useProductTableColumns({
    onView: handleViewProductClick,
    onDelete: handleDeleteProductClick,
    onRepair: handleRepairProductClick,
    searchTerm,
  })

  const handleCloseProductModal = () => {
    if (!productCardRef.current?.validateArticle()) {
      messageApi.warning('Заполните артикул перед закрытием')
      return
    }

    setEditedProduct({} as Product)
  }

  const { deletedProducts, activeProducts } = useMemo(() => {
    return {
      deletedProducts: products.filter(({ deleted }) => deleted),
      activeProducts: products.filter(({ deleted }) => !deleted),
    }
  }, [products])

  const getTableCommonProps: (products: Product[]) => TableProps<Product> =
    useCallback(
      (products) => ({
        columns: columns,
        dataSource: products,
        loading,
        scroll: {
          y: pathname === ROUTES.invalidProducts ? 335 : 'calc(100vh - 400px)',
        },
        style: { width: '100%', height: '100%' },
        pagination:
          products.length > 10
            ? {
                pageSize: 10,
                total: products?.length,
                placement: ['bottomEnd'],
                showTotal: (total) => `Всего ${total} ед.`,
              }
            : false,
      }),
      [columns, loading, pathname],
    )

  const items: TabsProps['items'] = [
    {
      key: 'active',
      label: 'Активные',
      disabled: !activeProducts.length,
      children: (
        <Flex vertical style={{ height: '100%', minHeight: 0 }}>
          <Table<Product> {...getTableCommonProps(activeProducts)} />
        </Flex>
      ),
    },
    {
      key: 'deleted',
      label: 'Удаленные',
      disabled: !deletedProducts.length,
      children: (
        <Flex vertical style={{ height: '100%', minHeight: 0 }}>
          <Button onClick={handleRestoreDeletedProducts}>
            Восстановить все записи
          </Button>
          <Table<Product> {...getTableCommonProps(deletedProducts)} />
        </Flex>
      ),
    },
  ]

  return (
    <Flex vertical style={{ height: '100%', minHeight: 0, overflow: 'hidden' }}>
      <BreadcrumbsWrapper />
      {contextHolder}
      {pathname === ROUTES.invalidProducts && (
        <Alert
          type="warning"
          showIcon
          message="Здесь выведены записи, в которых отсутствует артикул. Заполните артикулы товаров, чтобы продолжить работу"
          description={
            products.some(
              ({ article, price }) => article?.trim() && !price?.trim(),
            )
              ? 'Также здесь показаны записи без цены.'
              : undefined
          }
          style={{ marginBottom: 16 }}
        />
      )}
      <Tabs
        defaultActiveKey="active"
        items={items}
        key={pathname}
        style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}
      />
      <Modal
        title={editedProduct?.title}
        height="100vh"
        width={1200}
        open={Boolean(editedProduct.id)}
        closable
        onCancel={handleCloseProductModal}
        footer={null}
        destroyOnHidden
      >
        <ProductCard
          ref={productCardRef}
          product={editedProduct}
          onSubmit={handleSaveEditedProduct}
        />
      </Modal>
    </Flex>
  )
}
