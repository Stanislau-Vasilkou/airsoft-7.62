import {
  Alert,
  Button,
  Flex,
  message,
  Modal,
  Table,
  TableColumnsType,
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
import { formatProductDate } from '../utils/product-lifecycle'
import { BreadcrumbsWrapper } from './Breadcrumbs/BreadcrumbsWrapper'
import { PriceHistoryModal } from './PriceHistoryModal'
import { ProductCard, ProductCardRef } from './ProductCard'

export const ProductsTable: FC = () => {
  const [messageApi, contextHolder] = message.useMessage()
  const [loading, setLoading] = useState(false)
  const db = useContext(IndexedDbContext)
  const [products, setProducts] = useState<Product[]>([])
  const [editedProduct, setEditedProduct] = useState<Product>({} as Product)
  const [historyProduct, setHistoryProduct] = useState<Product | null>(null)
  const [missingProductFields, setMissingProductFields] = useState<string[]>([])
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
    onHistory: setHistoryProduct,
    onDelete: handleDeleteProductClick,
    onRepair: handleRepairProductClick,
    searchTerm,
  })
  const deletedColumns = useMemo<TableColumnsType<Product>>(
    () => [
      columns[0],
      {
        title: 'Дата удаления',
        dataIndex: 'deletedAt',
        render: formatProductDate,
        width: 120,
      },
      ...columns.slice(1),
    ],
    [columns],
  )

  const handleCloseProductModal = () => {
    if (!productCardRef.current) {
      messageApi.error('Не удалось проверить обязательные поля товара')
      return
    }

    const missingFields = productCardRef.current.validateRequiredFields()
    if (missingFields.length) {
      setMissingProductFields(missingFields)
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

  const getTableCommonProps: (
    products: Product[],
    deleted?: boolean,
  ) => TableProps<Product> = useCallback(
    (products, deleted = false) => ({
      columns: deleted ? deletedColumns : columns,
      dataSource: products,
      loading,
      scroll: {
        x: deleted ? 1250 : 1130,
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
    [columns, deletedColumns, loading, pathname],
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
          <Table<Product> {...getTableCommonProps(deletedProducts, true)} />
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
      {historyProduct && (
        <PriceHistoryModal
          product={historyProduct}
          onClose={() => setHistoryProduct(null)}
        />
      )}
      <Modal
        title={editedProduct?.title}
        height="calc(100vh - 48px)"
        width="80vw"
        centered
        styles={{
          container: {
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
          },
          body: {
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            overflowX: 'hidden',
          },
        }}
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
      <Modal
        title="Не заполнены обязательные поля"
        open={missingProductFields.length > 0}
        onCancel={() => setMissingProductFields([])}
        onOk={() => {
          setMissingProductFields([])
          setEditedProduct({} as Product)
        }}
        okText="Всё равно закрыть"
        cancelText="Исправить"
        okButtonProps={{ danger: true }}
      >
        <p>Заполните следующие поля:</p>
        <ul>
          {missingProductFields.map((field) => (
            <li key={field}>{field}</li>
          ))}
        </ul>
        <p>При закрытии изменения не будут сохранены.</p>
      </Modal>
    </Flex>
  )
}
