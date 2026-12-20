import { DeleteOutlined, DownloadOutlined } from '@ant-design/icons'
import { Button, Flex, Popconfirm, Tooltip, Typography } from 'antd'
import React, {
  FC,
  memo,
  MouseEvent,
  useContext,
  useRef,
  useState,
} from 'react'
import { useProductDBStore } from '../../hooks/db/useProductDBStore'
import { useDownloadProductsDetails } from '../../hooks/useDownloadProductsDetails'
import { useDownloadProductsInCategory } from '../../hooks/useDownloadProductsInCategory'
import { Category } from '../../models/types'
import { IndexedDbContext } from '../../providers/IndexedDbProvider'
import { UserConfigContext } from '../../providers/UserConfigProvider'
import { messageApi } from '../../services/antd-message-service'
import { getAllProductsLeafsPaths } from '../../utils'
import { ParseProductsProgressModal } from '../ParseProductsProgressModal'

type Props = {
  category: Category
  onChangeDbData: () => void
}

const { Text } = Typography

const CategoryActionButtons: FC<Props> = ({ category, onChangeDbData }) => {
  const [isSaveDbLoading, setIsSaveDbLoading] = useState(false)
  const [saveCount, setSaveCount] = useState(0)
  const [saveCountExecuted, setSaveCountExecuted] = useState(0)
  const abortController = useRef<AbortController | null>(null)

  const { counts, title } = category
  const db = useContext(IndexedDbContext)
  const userConfig = useContext(UserConfigContext)

  const { addProduct, addProducts, getAllProducts } = useProductDBStore(db)

  const {
    isLoading: isCategoriesLoading,
    count: categoriesCount,
    countExecuted: categoriesCountEx,
    failedRequestsCount: failedCategoriesCount,
    failedRequestsExecuted: failedCategoriesExecuted,
    getProductsListByCategories,
    resetData: resetCategoriesCounter,
  } = useDownloadProductsInCategory()

  const {
    isLoading: isProductDetailsLoading,
    count: productDetailsCount,
    countExecuted: productDetailsCountEx,
    initialFailedCount: productDetailsFailedCount,
    failedRequestsCount,
    failedRequestsExecuted,
    duplicateCount,
    getProductsDetailsList,
    resetData: resetProductDetailsCounter,
  } = useDownloadProductsDetails()

  const handleDownloadProducts = async (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    if (abortController.current) {
      return
    }
    const controller = new AbortController()
    abortController.current = controller
    let savedCount = 0
    let totalCount = 0
    let refreshNeeded = false
    try {
      const products = await getProductsListByCategories(
        getAllProductsLeafsPaths(category),
        userConfig.parserConcurrency,
        controller.signal,
      )

      const detailsResult = await getProductsDetailsList(
        products.flatMap((result) => result.products),
        userConfig.parserConcurrency,
        controller.signal,
      )
      if (controller.signal.aborted) {
        messageApi.info('Загрузка отменена. Данные не сохранены.')
        return
      }

      totalCount = detailsResult.products.length
      setSaveCount(totalCount)
      setSaveCountExecuted(0)
      setIsSaveDbLoading(true)
      await addProducts(detailsResult.products, (count) => {
        savedCount = count
        refreshNeeded = true
        setSaveCountExecuted(count)
      })
      refreshNeeded = true
      if (products.some(({ failedPage }) => failedPage !== undefined)) {
        messageApi.warning('Не удалось полностью загрузить некоторые категории')
      }
      if (detailsResult.failedIds.length) {
        messageApi.warning(
          `Не удалось загрузить детали товаров: ${detailsResult.failedIds.length}`,
        )
      }
      if (detailsResult.duplicateCount) {
        messageApi.warning(
          `Найдено повторных карточек с одинаковым ID: ${detailsResult.duplicateCount}. Каждый товар сохранён один раз.`,
        )
      }
    } catch (err) {
      if (controller.signal.aborted) {
        messageApi.info('Загрузка отменена. Данные не сохранены.')
      } else {
        console.error(err)
        messageApi.error(
          savedCount
            ? `Ошибка загрузки или сохранения товаров. Сохранено ${savedCount} из ${totalCount}.`
            : 'Ошибка загрузки или сохранения товаров',
        )
      }
    } finally {
      if (refreshNeeded) {
        onChangeDbData()
      }
      setIsSaveDbLoading(false)
      setSaveCount(0)
      setSaveCountExecuted(0)
      resetCategoriesCounter()
      resetProductDetailsCounter()
      abortController.current = null
    }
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
      <Flex
        justify="space-between"
        gap={8}
        style={{ minWidth: 0, width: '100%' }}
      >
        <Button
          onClick={handleDownloadProducts}
          size="small"
          icon={<DownloadOutlined />}
          title="Загрузить/обновить информацию по всем продуктам раздела"
        ></Button>
        {Boolean(counts?.all) && (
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
        <Flex align="center" gap={4} style={{ minWidth: 0, flex: 1 }}>
          <Tooltip title={title}>
            <Text
              type={counts?.all ? undefined : 'secondary'}
              strong={Boolean(counts?.all)}
              ellipsis
              style={{ minWidth: 0, flex: 1 }}
            >
              {title}
            </Text>
          </Tooltip>
          <Text style={{ flexShrink: 0 }}>
            (
            <Tooltip title="Всего записей">
              <Text>{counts?.all ?? 0}</Text>
            </Tooltip>{' '}
            |{' '}
            <Tooltip title="Активные записи">
              <Text type="success">{counts?.active ?? 0}</Text>
            </Tooltip>{' '}
            |{' '}
            <Tooltip title="Удалённые записи">
              <Text type="danger">{counts?.deleted ?? 0}</Text>
            </Tooltip>
            )
          </Text>
        </Flex>
      </Flex>

      <ParseProductsProgressModal
        show={isCategoriesLoading || isProductDetailsLoading || isSaveDbLoading}
        categoriesCount={categoriesCount}
        categoriesCountEx={categoriesCountEx}
        failedCategoriesCount={failedCategoriesCount}
        failedCategoriesExecuted={failedCategoriesExecuted}
        productDetailsCount={productDetailsCount}
        productDetailsCountEx={productDetailsCountEx}
        productDetailsFailedCount={productDetailsFailedCount}
        duplicateProductsCount={duplicateCount}
        failedRequestsCount={failedRequestsCount}
        failedRequestsExecuted={failedRequestsExecuted}
        isSaveDbLoading={isSaveDbLoading}
        saveCount={saveCount}
        saveCountExecuted={saveCountExecuted}
        canCancel={isCategoriesLoading || isProductDetailsLoading}
        onCancel={() => abortController.current?.abort()}
      />
    </>
  )
}

export default memo(CategoryActionButtons)
