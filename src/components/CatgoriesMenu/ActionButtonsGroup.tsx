import { Button, Flex, message, Typography } from 'antd'
import React, { FC, useContext } from 'react'
import * as XLSX from 'xlsx'
import { MIME_TYPES } from '../../constansts'
import { useCategoryDBStore } from '../../hooks/db/useCategoryDBStore'
import { useProductDBStore } from '../../hooks/db/useProductDBStore'
import { useDownloadProductsInCategory } from '../../hooks/useDownloadProductsInCategory'
import { Product } from '../../models/types'
import { IndexedDbContext } from '../../providers/IndexedDbProvider'
import { UserConfigContext } from '../../providers/UserConfigProvider'
import {
  createDriveFolder,
  updateFileInDrive,
} from '../../services/api/google-drive-service'
import {
  getCategoriesFromPage,
  getProductDetailsFromPage,
} from '../../services/api/page-loaders-service'
import { createProductsExcelFile } from '../../utils'

type Props = {
  selectedCategories: string[]
  onChangeDbData: () => void
}

export const ActionButtonsGroup: FC<Props> = ({
  selectedCategories,
  onChangeDbData,
}) => {
  const [messageApi, messageContext] = message.useMessage()
  const userConfig = useContext(UserConfigContext)

  const db = useContext(IndexedDbContext)

  const { addCategory } = useCategoryDBStore(db)

  const {
    getAllProducts,
    addProduct,
    getProduct,
    deleteProduct,
    findAllByCategoryPath,
  } = useProductDBStore(db)

  const { getProductsListByCategories } = useDownloadProductsInCategory()

  const getActiveProducts = async () => {
    const data: Product[] = []
    for (const category of selectedCategories) {
      const products = await findAllByCategoryPath(category)
      data.push(...products.filter(({ deleted }) => !deleted))
    }
    return data
  }

  const handleUploadToGoogleDrive = async () => {
    const key = 'updloading'
    try {
      messageApi.open({
        key,
        type: 'loading',
        content: 'Загрузка файла в папку...',
        duration: 0,
      })
      const data = await getActiveProducts()
      const workbook = createProductsExcelFile(data, userConfig)
      const wbout = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })
      const blob = new Blob([wbout], {
        type: MIME_TYPES.xlsx,
      })
      await updateFileInDrive(
        `${userConfig.excelFileId}`,
        blob,
        MIME_TYPES.xlsx,
      )
      messageApi.open({
        key,
        type: 'success',
        content: 'Файл успешно загружен',
        duration: 5,
      })
    } catch (err) {
      messageApi.error('Ошибка загрузки файла')
    } finally {
      messageApi.destroy(key)
    }
  }

  const handleUpdatePrices = async () => {
    const storedProducts = await getAllProducts()

    if (!storedProducts.length) {
      messageApi.info(`У Вас нет сохраненных записей`)
      return
    }
    const key = 'updloading'

    messageApi.open({
      key,
      type: 'loading',
      content: 'Обновляем цены...',
      duration: 0,
    })
    try {
      const categories = new Set(storedProducts.map(({ path }) => path))

      let addedRecordsCount = 0
      let deletedRecordsCount = 0
      let updatedRecordsCount = 0

      const productsList = await getProductsListByCategories(
        Array.from(categories),
      )
      const products = productsList.flat()
      const productIds = products.map(({ id }) => id)

      for (const storedProduct of storedProducts) {
        if (!productIds.includes(storedProduct.id)) {
          await deleteProduct(storedProduct.id)
          deletedRecordsCount += 1
        }
      }

      for (const product of products) {
        const storedProduct = await getProduct(product.id)

        if (storedProduct?.id) {
          const updatedProduct: Product = {
            ...storedProduct,
            price: product.price,
          }
          await addProduct(updatedProduct)
          updatedRecordsCount += 1
        } else {
          const productDetails = await getProductDetailsFromPage(product.id)
          const createdProduct: Product = {
            ...product,
            ...productDetails,
          }
          await addProduct(createdProduct)
          addedRecordsCount += 1
        }
      }
      messageApi.open({
        key,
        type: 'success',
        content: (
          <Flex vertical>
            <Typography.Text>{`Обновлено ${updatedRecordsCount} записей`}</Typography.Text>
            <Typography.Text>{`Добавлено ${addedRecordsCount} новых записей`}</Typography.Text>
            <Typography.Text>{`Удалено ${deletedRecordsCount} записей`}</Typography.Text>
          </Flex>
        ),
        duration: 8,
      })
    } catch (err) {
      messageApi.error('Ошибка обновления деталей по продуктам')
    }
  }

  const handleExportDataToExcelFile = async () => {
    const data = await getActiveProducts()

    const workbook = createProductsExcelFile(data, userConfig)

    XLSX.writeFile(workbook, userConfig.excelFileName)
    messageApi.info(
      `📊 Экспортировано ${data.length} товаров в ${userConfig.excelFileName}`,
    )
  }

  const handleGetCategoriesFromPage = async () => {
    const parsedCategories = (await getCategoriesFromPage()) || []

    for (const category of parsedCategories) {
      await addCategory(category)
    }

    onChangeDbData()

    messageApi.info('Список категорий успешно обновлен')
  }

  const handleUploadToGoogleDriveClick = async () => {
    await handleUploadToGoogleDrive()
  }

  return (
    <Flex vertical gap={10} style={{ width: '100%' }}>
      {messageContext}
      <Button
        onClick={handleGetCategoriesFromPage}
        type="primary"
        block
        size="large"
      >
        Получить/Обновить список категорий
      </Button>
      <Button
        onClick={() => createDriveFolder('backup', userConfig.googleFolderId)}
        type="primary"
        block
        size="large"
      >
        Папка
      </Button>

      {selectedCategories.length > 0 && (
        <>
          <Button
            onClick={handleUpdatePrices}
            type="primary"
            block
            size="large"
          >
            Обновить товары и цены
          </Button>
          <Button
            onClick={handleUploadToGoogleDriveClick}
            block
            type="primary"
            size="large"
            style={{ marginTop: 16 }}
          >
            Выгрузить в Google Drive
          </Button>

          <Button
            onClick={handleExportDataToExcelFile}
            type="primary"
            block
            size="large"
          >
            Экспортировать в Excel файл
          </Button>
        </>
      )}
    </Flex>
  )
}
