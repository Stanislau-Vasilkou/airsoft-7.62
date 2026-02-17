import {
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
  useState,
} from 'react'
import { useLocation } from 'react-router'
import { useProductDBStore } from '../hooks/db/useProductDBStore'
import { useProductTableColumns } from '../hooks/useProductTableColumns'
import { Product } from '../models/types'
import { IndexedDbContext } from '../providers/IndexedDbProvider'
import { ProductCard } from './ProductCard'

export const ProductsTable: FC = () => {
  const [messageApi, contextHolder] = message.useMessage()
  const [loading, setLoading] = useState(false)
  const db = useContext(IndexedDbContext)
  const [products, setProducts] = useState<Product[]>([])
  const [editedProduct, setEditedProduct] = useState<Product>({} as Product)

  const { pathname } = useLocation()

  const { findAllByCategoryPath, addProduct, getProduct } =
    useProductDBStore(db)

  const loadProducts = async () => {
    setLoading(true)
    const storedProduct = await findAllByCategoryPath(pathname)
    setProducts(storedProduct)
    setLoading(false)
  }

  useEffect(() => {
    loadProducts()
  }, [pathname])

  const handleViewProductClick = (product: Product) => () => {
    setEditedProduct(product)
  }

  const handleSaveEditedProduct = async (data: {
    details: Required<Product>['details']
  }) => {
    setLoading(true)
    await addProduct({ ...editedProduct, details: data.details })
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
  })

  const handleCloseProductModal = () => {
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
        style: { width: '100%', height: '100%' },
        pagination:
          products.length > 10
            ? {
                pageSize: 10,
                total: products?.length,
                placement: ['topStart'],
                showTotal: (total) => `Всего ${total} ед.`,
              }
            : false,
      }),
      [columns, loading],
    )

  const items: TabsProps['items'] = useMemo(
    () => [
      {
        key: 'active',
        label: 'Активные',
        disabled: !activeProducts.length,
        children: <Table<Product> {...getTableCommonProps(activeProducts)} />,
      },
      {
        key: 'deleted',
        label: 'Удаленные',
        disabled: !deletedProducts.length,
        children: (
          <Flex vertical>
            <Button onClick={handleRestoreDeletedProducts}>
              Восстановить удаленные
            </Button>
            <Table<Product> {...getTableCommonProps(deletedProducts)} />
          </Flex>
        ),
      },
    ],
    [
      activeProducts,
      deletedProducts,
      getTableCommonProps,
      handleRestoreDeletedProducts,
    ],
  )

  return (
    <>
      {contextHolder}
      <Tabs defaultActiveKey="active" items={items} key={pathname} />
      <Modal
        title={editedProduct?.title}
        width={1000}
        open={Boolean(editedProduct.id)}
        closable
        onCancel={handleCloseProductModal}
        footer={null}
        destroyOnHidden
      >
        <ProductCard
          product={editedProduct}
          onSubmit={handleSaveEditedProduct}
        />
      </Modal>
    </>
  )
}
