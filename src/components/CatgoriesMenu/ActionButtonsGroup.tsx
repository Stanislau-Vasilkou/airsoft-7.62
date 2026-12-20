import { DownOutlined, InfoCircleOutlined } from '@ant-design/icons'
import {
  Button,
  Dropdown,
  Flex,
  message,
  Modal,
  Tooltip,
  Typography,
} from 'antd'
import dayjs from 'dayjs'
import React, { FC, useContext, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import * as XLSX from 'xlsx'
import { MIME_TYPES, ROUTES } from '../../constansts'
import { useCategoryDBStore } from '../../hooks/db/useCategoryDBStore'
import { useDbBackup } from '../../hooks/db/useDbBackup'
import { useProductDBStore } from '../../hooks/db/useProductDBStore'
import { useDownloadProductsDetails } from '../../hooks/useDownloadProductsDetails'
import { useDownloadProductsInCategory } from '../../hooks/useDownloadProductsInCategory'
import { Product, QueryParams, UserConfig } from '../../models/types'
import { IndexedDbContext } from '../../providers/IndexedDbProvider'
import { UserConfigContext } from '../../providers/UserConfigProvider'
import {
  createDriveFolder,
  getDriveFileById,
  getLastModifiedFileInFolder,
  updateFileInDrive,
  uploadFileToDrive,
} from '../../services/api/google-drive-service'
import { getCategoriesFromPage } from '../../services/api/page-loaders-service'
import { queueBackupOperation } from '../../services/backup-settings-service'
import { userConfigService } from '../../services/localStorage-service'
import { createProductsExcelFile } from '../../utils'
import { getExcelColumns } from '../../utils/excel-config'
import { prepareProductsUpdate } from '../../utils/products-update'
import { ParseProductsProgressModal } from '../ParseProductsProgressModal'

type Props = {
  selectedCategories: string[]
  onChangeDbData: () => void
}

export const ActionButtonsGroup: FC<Props> = ({
  selectedCategories,
  onChangeDbData,
}) => {
  const [messageApi, messageContext] = message.useMessage()
  const [isInvalidProductsModalOpen, setIsInvalidProductsModalOpen] =
    useState(false)
  const [pendingExportAction, setPendingExportAction] = useState<
    'upload' | 'export' | null
  >(null)
  const [isUpdating, setIsUpdating] = useState(false)
  const [isCategoriesLoading, setIsCategoriesLoading] = useState(false)
  const [isSaveDbLoading, setIsSaveDbLoading] = useState(false)
  const [saveCount, setSaveCount] = useState(0)
  const [saveCountExecuted, setSaveCountExecuted] = useState(0)
  const updateInProgress = useRef(false)
  const updateAbortController = useRef<AbortController | null>(null)
  const categoriesAbortController = useRef<AbortController | null>(null)
  const userConfig = useContext(UserConfigContext)
  const navigate = useNavigate()

  const db = useContext(IndexedDbContext)

  const { addCategories } = useCategoryDBStore(db)

  const { getAllProducts, addProducts, findAllByCategoryPath } =
    useProductDBStore(db)

  const {
    getProductsListByCategories,
    count: categoriesCount,
    countExecuted: categoriesCountEx,
    failedRequestsCount: failedCategoriesCount,
    failedRequestsExecuted: failedCategoriesExecuted,
    resetData: resetCategoriesCounter,
  } = useDownloadProductsInCategory()
  const {
    getProductsDetailsList,
    count: productDetailsCount,
    countExecuted: productDetailsCountEx,
    initialFailedCount: productDetailsFailedCount,
    failedRequestsCount,
    failedRequestsExecuted,
    duplicateCount,
    resetData: resetProductDetailsCounter,
  } = useDownloadProductsDetails()

  const { createBackupFile, restoreFromBackup } = useDbBackup(db)

  const getActiveProducts = async () => {
    const data: Product[] = []
    for (const category of selectedCategories) {
      const products = await findAllByCategoryPath(category)
      data.push(...products.filter(({ deleted }) => !deleted))
    }
    return data
  }

  const hasInvalidExportData = async () => {
    const products = await getActiveProducts()
    return products.some(
      ({ article, price }) => !article?.trim() || !price?.trim(),
    )
  }

  const createBackupFolderInGoogleDrive = async () => {
    const key = 'folder'
    const { googleFolderId, googleBackupFolderId } =
      userConfigService.obtain() || userConfig
    let backupFolderId = googleBackupFolderId
    try {
      messageApi.open({
        key,
        type: 'loading',
        content: 'Создаем резервную версию списка товаров...',
      })
      if (!backupFolderId) {
        const resp = await createDriveFolder('backup', googleFolderId)
        if (resp?.id) {
          userConfigService.store({
            ...(userConfigService.obtain() as UserConfig),
            googleBackupFolderId: resp.id,
          })
          backupFolderId = resp?.id
        }
      }
      if (!backupFolderId) {
        throw new Error('Не создана резервная папка в Google Drive')
      }
    } catch (e) {
      messageApi.open({
        key,
        type: 'error',
        content: 'Ошибка создания резервной папки',
      })
      throw e
    }
    return backupFolderId
  }

  const handleUploadBackupToGoogleDrive = async () => {
    const key = 'backup'
    messageApi.open({
      key,
      type: 'loading',
      content: 'Сохраняем файл в Google Drive...',
    })
    try {
      await queueBackupOperation(async () => {
        const backupFolderId = await createBackupFolderInGoogleDrive()
        const backup = await createBackupFile()

        const blob = new Blob([backup], {
          type: MIME_TYPES.json,
        })
        await uploadFileToDrive(
          blob,
          backupFolderId,
          `${dayjs().format('DD-MM-YYYY-HH-mm')}.json`,
        )
      })
      messageApi.open({
        key,
        type: 'success',
        content: 'Резервный файл успешно загружен',
        duration: 5,
      })
    } catch (err) {
      messageApi.open({
        key,
        type: 'error',
        content: 'Ошибка загрузки резервного файла',
      })
    }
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
      const columns = await getExcelColumns(db)
      const workbook = createProductsExcelFile(data, userConfig, columns)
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
      await handleUploadBackupToGoogleDrive()
    } catch (err) {
      messageApi.open({
        key,
        type: 'error',
        content: 'Ошибка загрузки файла',
      })
    }
  }

  const handleUpdatePrices = async () => {
    if (updateInProgress.current || categoriesAbortController.current) {
      return
    }
    updateInProgress.current = true
    const abortController = new AbortController()
    updateAbortController.current = abortController
    setIsUpdating(true)
    let hasChanges = false
    let savedCount = 0
    let totalCount = 0
    try {
      const storedProducts = await getAllProducts()
      if (!storedProducts.length) {
        messageApi.info('У Вас нет сохраненных записей')
        return
      }

      const paths = Array.from(new Set(storedProducts.map(({ path }) => path)))
      const results = await getProductsListByCategories(
        paths,
        userConfig.parserConcurrency,
        abortController.signal,
      )
      const { updatedProducts, newProducts, deletedProducts, failedPaths } =
        prepareProductsUpdate(storedProducts, paths, results)
      const detailsResult = await getProductsDetailsList(
        newProducts,
        userConfig.parserConcurrency,
        abortController.signal,
      )
      if (abortController.signal.aborted) {
        return
      }

      const productsToSave = [
        ...updatedProducts,
        ...detailsResult.products,
        ...deletedProducts,
      ]
      totalCount = productsToSave.length
      setSaveCount(totalCount)
      setSaveCountExecuted(0)
      setIsSaveDbLoading(true)
      await addProducts(productsToSave, (count) => {
        savedCount = count
        hasChanges = true
        setSaveCountExecuted(count)
      })

      messageApi.open({
        type:
          failedPaths.size || detailsResult.failedIds.length
            ? 'warning'
            : 'success',
        content: (
          <Flex vertical>
            <Typography.Text>{`Обновлено ${updatedProducts.length} записей`}</Typography.Text>
            <Typography.Text>{`Добавлено ${detailsResult.products.length} новых записей`}</Typography.Text>
            <Typography.Text>{`Удалено ${deletedProducts.length} записей`}</Typography.Text>
            {failedPaths.size > 0 && (
              <Typography.Text>
                {`Не полностью загружено категорий: ${failedPaths.size}. Отсутствующие товары в них не удалены.`}
              </Typography.Text>
            )}
            {detailsResult.failedIds.length > 0 && (
              <Typography.Text>
                {`Не удалось загрузить детали новых товаров: ${detailsResult.failedIds.length}.`}
              </Typography.Text>
            )}
          </Flex>
        ),
        duration: 8,
      })
    } catch (err) {
      if (abortController.signal.aborted) {
        messageApi.info('Загрузка отменена. Данные не сохранены.')
      } else {
        console.error(err)
        messageApi.error(
          savedCount
            ? `Ошибка обновления товаров и цен. Сохранено ${savedCount} из ${totalCount}.`
            : 'Ошибка обновления товаров и цен',
        )
      }
    } finally {
      if (hasChanges) {
        onChangeDbData()
      }
      setIsSaveDbLoading(false)
      setSaveCount(0)
      setSaveCountExecuted(0)
      setIsUpdating(false)
      resetCategoriesCounter()
      resetProductDetailsCounter()
      updateAbortController.current = null
      updateInProgress.current = false
    }
  }

  const handleExportDataToExcelFile = async () => {
    try {
      const data = await getActiveProducts()
      const columns = await getExcelColumns(db)
      const workbook = createProductsExcelFile(data, userConfig, columns)
      XLSX.writeFile(workbook, userConfig.excelFileName + '.xlsx', {
        type: 'array',
        bookType: 'xlsx',
      })
      messageApi.info(
        `📊 Экспортировано ${data.length} товаров в ${userConfig.excelFileName}`,
      )
    } catch (error) {
      console.error(error)
      messageApi.error('Ошибка экспорта Excel файла')
    }
  }

  const handleGetCategoriesFromPage = async () => {
    if (categoriesAbortController.current || updateInProgress.current) {
      return
    }
    const abortController = new AbortController()
    categoriesAbortController.current = abortController
    setIsCategoriesLoading(true)
    try {
      const parsedCategories =
        (await getCategoriesFromPage(abortController.signal)) || []
      if (abortController.signal.aborted) {
        messageApi.info('Загрузка отменена. Данные не сохранены.')
        return
      }

      setIsCategoriesLoading(false)
      await addCategories(parsedCategories)
      onChangeDbData()

      messageApi.info('Список категорий успешно обновлен')
    } catch (err) {
      if (abortController.signal.aborted) {
        messageApi.info('Загрузка отменена. Данные не сохранены.')
      } else {
        console.error(err)
        messageApi.error('Ошибка обновления списка категорий')
      }
    } finally {
      categoriesAbortController.current = null
      setIsCategoriesLoading(false)
    }
  }

  const handleUploadToGoogleDriveClick = async () => {
    if (await hasInvalidExportData()) {
      setPendingExportAction('upload')
      setIsInvalidProductsModalOpen(true)
      return
    }

    await handleUploadToGoogleDrive()
  }

  const handleExportDataToExcelFileClick = async () => {
    if (await hasInvalidExportData()) {
      setPendingExportAction('export')
      setIsInvalidProductsModalOpen(true)
      return
    }

    await handleExportDataToExcelFile()
  }

  const handleContinueInvalidExport = async () => {
    const action = pendingExportAction
    setPendingExportAction(null)
    setIsInvalidProductsModalOpen(false)

    if (action === 'upload') {
      await handleUploadToGoogleDrive()
    }

    if (action === 'export') {
      await handleExportDataToExcelFile()
    }
  }

  const handleFixInvalidProducts = () => {
    const params = new URLSearchParams()
    selectedCategories.forEach((category) => {
      params.append(QueryParams.CATEGORIES, category)
    })
    setPendingExportAction(null)
    setIsInvalidProductsModalOpen(false)
    navigate(`${ROUTES.invalidProducts}?${params.toString()}`)
  }

  const handleUpdateDbFromGoogleDriveState = async () => {
    const key = 'backup_restore'
    try {
      messageApi.open({
        key,
        type: 'loading',
        content: 'Поиск резервного файла',
      })
      const fileId = await getLastModifiedFileInFolder(
        (userConfigService.obtain() || userConfig).googleBackupFolderId,
      )
      if (fileId) {
        const backup = await getDriveFileById(fileId)
        await restoreFromBackup(backup)
        messageApi.open({
          key,
          type: 'info',
          content: 'Получены данные о товарах из резервного файла',
        })
        location.reload()
      } else {
        messageApi.open({
          key,
          type: 'warning',
          content: 'Резервный файл не обнаружен',
        })
      }
    } catch (err) {
      messageApi.open({
        key,
        type: 'error',
        content: 'Ошибка при получении резервного файла',
      })
    }
  }

  const handleValidateProducts = () => {
    navigate(ROUTES.invalidProducts)
  }

  const selectedCategoriesMenuItems = [
    {
      key: 'upload-to-google-drive',
      label: (
        <Tooltip title="Формирует Excel-файл из активных товаров выбранных категорий, заменяет им настроенный файл в Google Drive и создает резервную копию данных.">
          Выгрузить в Google Drive
        </Tooltip>
      ),
      onClick: handleUploadToGoogleDriveClick,
    },
    {
      key: 'export-to-excel',
      label: (
        <Tooltip title="Формирует и скачивает Excel-файл только с активными товарами выбранных категорий. Удаленные товары и товары из других категорий в экспорт не попадают.">
          Экспортировать в Excel файл
        </Tooltip>
      ),
      onClick: handleExportDataToExcelFileClick,
    },
  ]

  return (
    <Flex vertical gap={10} style={{ width: '100%' }}>
      {messageContext}
      <ParseProductsProgressModal
        show={isUpdating || isCategoriesLoading}
        categoriesCount={isCategoriesLoading ? 1 : categoriesCount}
        categoriesCountEx={isCategoriesLoading ? 0 : categoriesCountEx}
        failedCategoriesCount={failedCategoriesCount}
        failedCategoriesExecuted={failedCategoriesExecuted}
        productDetailsCount={productDetailsCount}
        productDetailsCountEx={productDetailsCountEx}
        productDetailsFailedCount={productDetailsFailedCount}
        duplicateProductsCount={duplicateCount}
        productDetailsLabel="Загрузка информации о новых товарах"
        failedRequestsCount={failedRequestsCount}
        failedRequestsExecuted={failedRequestsExecuted}
        isSaveDbLoading={isSaveDbLoading}
        saveCount={saveCount}
        saveCountExecuted={saveCountExecuted}
        canCancel={isCategoriesLoading || (isUpdating && !isSaveDbLoading)}
        onCancel={() => {
          categoriesAbortController.current?.abort()
          updateAbortController.current?.abort()
        }}
      />
      <Button
        onClick={handleGetCategoriesFromPage}
        type="primary"
        block
        size="large"
      >
        <Flex align="center" justify="space-between" gap={8}>
          Получить/Обновить список категорий с 7.62
          <Tooltip title="Загружает актуальный список категорий с сайта 7.62, сохраняет его в локальной базе и обновляет дерево категорий в приложении.">
            <InfoCircleOutlined />
          </Tooltip>
        </Flex>
      </Button>
      <Button
        onClick={handleUpdateDbFromGoogleDriveState}
        type="primary"
        block
        size="large"
      >
        <Flex align="center" justify="space-between" gap={8}>
          Восстановить из backup (Google Drive)
          <Tooltip title="Находит последний резервный файл в Google Drive, восстанавливает из него товары, категории и сохранённые настройки, а затем перезагружает приложение.">
            <InfoCircleOutlined />
          </Tooltip>
        </Flex>
      </Button>
      <Button onClick={handleUpdatePrices} type="primary" block size="large">
        <Flex align="center" justify="space-between" gap={8}>
          Обновить товары и цены
          <Tooltip title="Повторно загружает товары из всех сохраненных категорий: обновляет цены, добавляет новые товары с подробностями и удаляет товары, которых больше нет на сайте.">
            <InfoCircleOutlined />
          </Tooltip>
        </Flex>
      </Button>
      <Button
        onClick={handleValidateProducts}
        type="primary"
        block
        size="large"
      >
        <Flex align="center" justify="space-between" gap={8}>
          Проверить правильность заполнения
          <Tooltip title="Показывает товары, у которых отсутствует цена или артикул.">
            <InfoCircleOutlined />
          </Tooltip>
        </Flex>
      </Button>

      <Modal
        open={isInvalidProductsModalOpen}
        title="Нужно исправить данные"
        onCancel={() => {
          setPendingExportAction(null)
          setIsInvalidProductsModalOpen(false)
        }}
        footer={[
          <Button
            key="cancel"
            onClick={() => {
              setPendingExportAction(null)
              setIsInvalidProductsModalOpen(false)
            }}
          >
            Отмена
          </Button>,
          <Button
            key="fix"
            type="primary"
            onClick={() => {
              handleFixInvalidProducts()
            }}
          >
            Исправить
          </Button>,
          <Button key="continue" onClick={handleContinueInvalidExport}>
            Все равно экспортировать
          </Button>,
        ]}
      >
        <Typography.Text>
          В таблице экспорта есть записи без артикула или цены. Исправьте их
          перед выгрузкой данных.
        </Typography.Text>
      </Modal>

      {selectedCategories.length > 0 && (
        <Dropdown menu={{ items: selectedCategoriesMenuItems }}>
          <Button type="primary" block size="large">
            <Flex align="center" justify="space-between" gap={8}>
              Действия с выбранными категориями
              <DownOutlined />
            </Flex>
          </Button>
        </Dropdown>
      )}
    </Flex>
  )
}
