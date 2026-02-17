import { DeleteOutlined, DownloadOutlined } from '@ant-design/icons'
import { Button, Flex, Popconfirm, Typography } from 'antd'
import React, { FC, memo, MouseEvent, useContext, useState } from 'react'
import { useProductDBStore } from '../../hooks/db/useProductDBStore'
import { useDownloadProductsDetails } from '../../hooks/useDownloadProductsDetails'
import { useDownloadProductsInCategory } from '../../hooks/useDownloadProductsInCategory'
import { Category } from '../../models/types'
import { IndexedDbContext } from '../../providers/IndexedDbProvider'
import { getAllProductsLeafsPaths } from '../../utils'
import { ParseProductsProgressModal } from '../ParseProductsProgressModal'

type Props = {
  category: Category
  onChangeDbData: () => void
}

const { Text } = Typography

const CategoryActionButtons: FC<Props> = ({ category, onChangeDbData }) => {
  const [isSaveDbLoading, setIsSaveDbLoading] = useState(false)

  const { count, title } = category
  const db = useContext(IndexedDbContext)

  const { addProduct, getAllProducts } = useProductDBStore(db)

  const {
    isLoading: isCategoriesLoading,
    count: categoriesCount,
    countExecuted: categoriesCountEx,
    getProductsListByCategories,
    resetData: resetCategoriesCounter,
  } = useDownloadProductsInCategory()

  const {
    isLoading: isProductDetailsLoading,
    count: productDetailsCount,
    countExecuted: productDetailsCountEx,
    getProductsDetailsList,
    resetData: resetProductDetailsCounter,
  } = useDownloadProductsDetails()

  const handleDownloadProducts = async (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    const products = await getProductsListByCategories(
      getAllProductsLeafsPaths(category),
    )

    const productsDetailsList = await getProductsDetailsList(products.flat())

    setIsSaveDbLoading(true)
    for (const product of productsDetailsList) {
      await addProduct(product)
    }
    onChangeDbData()
    setIsSaveDbLoading(false)
    resetCategoriesCounter()
    resetProductDetailsCounter()
  }

  const handleDeleteProductsInCategory = async () => {
    const products = await getAllProducts()

    const deletedProducts = products.filter(({ path }) =>
      path.includes(category.path),
    )

    for (const product of deletedProducts) {
      await addProduct({
        ...product,
        deleted: true,
      })
    }

    onChangeDbData()
  }

  return (
    <>
      <Flex justify="space-between" gap={8}>
        <Button
          onClick={handleDownloadProducts}
          size="small"
          icon={<DownloadOutlined />}
          title="Загрузить/обновить информацию по всем продуктам раздела"
        ></Button>
        {Boolean(count) && (
          <Popconfirm
            icon={null}
            title="Удалить?"
            description="Все товары в данной категории будут перемещены в 'удаленные'"
            onConfirm={handleDeleteProductsInCategory}
            okText="Удалить"
            cancelText="Отмена"
          >
            <Button
              size="small"
              onClick={(e) => e.stopPropagation()}
              icon={<DeleteOutlined />}
              title="Удалить раздел"
            ></Button>
          </Popconfirm>
        )}
        <Text type={count ? undefined : 'secondary'} strong={Boolean(count)}>
          {title} ({count || 'Пусто'})
        </Text>
      </Flex>

      <ParseProductsProgressModal
        show={isCategoriesLoading || isProductDetailsLoading || isSaveDbLoading}
        categoriesCount={categoriesCount}
        categoriesCountEx={categoriesCountEx}
        productDetailsCount={productDetailsCount}
        productDetailsCountEx={productDetailsCountEx}
        isSaveDbLoading={isSaveDbLoading}
      />
    </>
  )
}

export default memo(CategoryActionButtons)
