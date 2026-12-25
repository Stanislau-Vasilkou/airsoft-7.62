/* eslint-env jest */
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { IndexedDbContext } from '../../providers/IndexedDbProvider'
import { UserConfigContext } from '../../providers/UserConfigProvider'
import { ActionButtonsGroup } from './ActionButtonsGroup'

const mockGetAllProducts = jest.fn()
const mockGetProductsListByCategories = jest.fn()
const mockGetProductsDetailsList = jest.fn()
const mockAddProducts = jest.fn()
const mockAddCategories = jest.fn()
const mockGetCategoriesFromPage = jest.fn()
const mockResetCategories = jest.fn()
const mockResetDetails = jest.fn()
const mockMessageOpen = jest.fn()
const mockRestoreFromBackup = jest.fn()
const mockGetLastModifiedFileInFolder = jest.fn()
const mockGetDriveFileById = jest.fn()
const mockFindAllByCategoryPath = jest.fn()
const mockGetExcelColumns = jest.fn()
const mockGetCategoryMappings = jest.fn()
const mockCreateProductsExcelFile = jest.fn()
const mockCreateBackupFile = jest.fn()
const mockUpdateFileInDrive = jest.fn()
const mockUploadFileToDrive = jest.fn()
const mockInvalidateBackupList = jest.fn()
const mockWriteExcel = jest.fn()
const mockWriteExcelFile = jest.fn()
const mockValidateExport = jest.fn()
const mockLoadExportPriceBaseline = jest.fn()
const mockMessageError = jest.fn()

jest.mock('../../utils/export-risk-validation', () => ({
  validateExport: (...args) => mockValidateExport(...args),
}))
jest.mock('../../services/export-price-history', () => ({
  loadExportPriceBaseline: (...args) => mockLoadExportPriceBaseline(...args),
}))
jest.mock('../../services/price-history-cache', () => ({
  invalidateBackupList: (...args) => mockInvalidateBackupList(...args),
  invalidateBackupFile: jest.fn(),
}))
jest.mock('xlsx', () => ({
  write: (...args) => mockWriteExcel(...args),
  writeFile: (...args) => mockWriteExcelFile(...args),
}))
jest.mock('../../utils', () => ({
  createProductsExcelFile: (...args) => mockCreateProductsExcelFile(...args),
}))
jest.mock('../../utils/excel-config', () => ({
  getExcelConfig: async (...args) => ({
    id: 'config',
    columns: await mockGetExcelColumns(...args),
    categoryMappings: mockGetCategoryMappings() ?? [
      { path: '/category', value: 'custom-category' },
    ],
  }),
}))

jest.mock('react-router', () => ({ useNavigate: () => jest.fn() }), {
  virtual: true,
})
jest.mock('@ant-design/icons', () => ({
  DownOutlined: () => null,
  InfoCircleOutlined: () => null,
}))
jest.mock('antd', () => {
  const React = jest.requireActual('react')
  const Container = ({ children }) => React.createElement('div', null, children)
  return {
    Button: ({ children, onClick, disabled }) =>
      React.createElement('button', { onClick, disabled }, children),
    Checkbox: ({ children, checked, onChange }) =>
      React.createElement(
        'label',
        null,
        React.createElement('input', {
          type: 'checkbox',
          checked,
          onChange,
        }),
        children,
      ),
    Dropdown: ({ children, menu }) =>
      React.createElement(
        'div',
        { 'data-dropdown': true },
        children,
        menu.items.map(({ key, label, onClick }) =>
          React.createElement('div', { key, onClick }, label),
        ),
      ),
    Flex: Container,
    message: {
      useMessage: () => [
        { open: mockMessageOpen, info: jest.fn(), error: mockMessageError },
        null,
      ],
    },
    Modal: ({ children, open, footer }) =>
      open ? React.createElement('div', null, children, footer) : null,
    Tooltip: Container,
    Typography: { Text: Container },
  }
})
jest.mock('../../hooks/db/useCategoryDBStore', () => ({
  useCategoryDBStore: () => ({ addCategories: mockAddCategories }),
}))
jest.mock('../../hooks/db/useDbBackup', () => ({
  useDbBackup: () => ({
    restoreFromBackup: mockRestoreFromBackup,
    createBackupFile: mockCreateBackupFile,
  }),
}))
jest.mock('../../hooks/db/useProductDBStore', () => ({
  useProductDBStore: () => ({
    getAllProducts: mockGetAllProducts,
    addProducts: mockAddProducts,
    findAllByCategoryPath: mockFindAllByCategoryPath,
  }),
}))
jest.mock('../../hooks/useDownloadProductsInCategory', () => ({
  useDownloadProductsInCategory: () => ({
    getProductsListByCategories: mockGetProductsListByCategories,
    resetData: mockResetCategories,
  }),
}))
jest.mock('../../hooks/useDownloadProductsDetails', () => ({
  useDownloadProductsDetails: () => ({
    getProductsDetailsList: mockGetProductsDetailsList,
    resetData: mockResetDetails,
  }),
}))
jest.mock('../../providers/IndexedDbProvider', () => ({
  IndexedDbContext: jest.requireActual('react').createContext(null),
}))
jest.mock('../../providers/UserConfigProvider', () => ({
  UserConfigContext: jest.requireActual('react').createContext({}),
}))
jest.mock('../../services/api/google-drive-service', () => ({
  getLastModifiedFileInFolder: (...args) =>
    mockGetLastModifiedFileInFolder(...args),
  getDriveFileById: (...args) => mockGetDriveFileById(...args),
  updateFileInDrive: (...args) => mockUpdateFileInDrive(...args),
  uploadFileToDrive: (...args) => mockUploadFileToDrive(...args),
}))
jest.mock('../../services/api/page-loaders-service', () => ({
  getCategoriesFromPage: (...args) => mockGetCategoriesFromPage(...args),
}))
jest.mock('../ParseProductsProgressModal', () => {
  const React = jest.requireActual('react')
  return {
    ParseProductsProgressModal: ({ canCancel, onCancel }) =>
      canCancel
        ? React.createElement(
            'button',
            { 'data-cancel-download': true, onClick: onCancel },
            'Отменить загрузку',
          )
        : null,
  }
})

test.each([[[]], [['/category/selected']]])(
  'updates all saved categories independently of selection %j',
  async (selectedCategories) => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    const container = document.createElement('div')
    const root = createRoot(container)
    const products = [
      { id: '1', path: '/category/selected', price: '10' },
      { id: '2', path: '/category/other', price: '20' },
    ]
    mockGetAllProducts.mockResolvedValue(products)
    mockGetProductsListByCategories.mockResolvedValue([
      { products: [products[0]] },
      { products: [products[1]] },
    ])
    mockGetProductsDetailsList.mockResolvedValue({
      products: [],
      failedIds: [],
    })
    mockAddProducts.mockResolvedValue()

    await act(async () => {
      root.render(
        <ActionButtonsGroup
          selectedCategories={selectedCategories}
          onChangeDbData={jest.fn()}
        />,
      )
    })

    const button = Array.from(container.querySelectorAll('button')).find(
      (item) => item.textContent.includes('Обновить товары и цены'),
    )
    expect(button).toBeDefined()
    const dropdown = container.querySelector('[data-dropdown]')
    if (selectedCategories.length) {
      expect(dropdown.textContent).not.toContain('Обновить товары и цены')
      expect(dropdown.textContent).toContain('Экспортировать в Excel файл')
    } else {
      expect(dropdown).toBeNull()
    }

    await act(async () => button.click())
    expect(mockGetProductsListByCategories).toHaveBeenCalledWith(
      ['/category/selected', '/category/other'],
      undefined,
      expect.any(AbortSignal),
    )

    await act(async () => root.unmount())
    delete globalThis.IS_REACT_ACT_ENVIRONMENT
  },
)

test('cancels a category listing download without saving partial products', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.createElement('div')
  const root = createRoot(container)
  mockGetAllProducts.mockResolvedValue([
    { id: 'existing', path: '/category/a', price: '10' },
  ])
  mockGetProductsListByCategories.mockImplementation(
    (paths, limit, signal) =>
      new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => {
          const error = new Error('aborted')
          error.name = 'AbortError'
          reject(error)
        })
      }),
  )

  await act(async () => {
    root.render(
      <ActionButtonsGroup selectedCategories={[]} onChangeDbData={jest.fn()} />,
    )
  })

  const updateButton = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent.includes('Обновить товары и цены'),
  )
  await act(async () => {
    updateButton.click()
    await Promise.resolve()
    await Promise.resolve()
  })
  const cancelButton = container.querySelector('[data-cancel-download]')
  expect(cancelButton).toBeDefined()

  await act(async () => {
    cancelButton.click()
    await Promise.resolve()
  })
  expect(mockAddProducts).not.toHaveBeenCalled()

  await act(async () => root.unmount())
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

test('rejects confirmation if a product changes after the review', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  let product = { id: '1', title: 'Товар', article: 'A', price: '10' }
  mockFindAllByCategoryPath.mockImplementation(async () => [product])
  mockGetExcelColumns.mockResolvedValue([])
  mockCreateProductsExcelFile.mockReturnValue({})
  mockLoadExportPriceBaseline.mockResolvedValue(null)
  mockValidateExport.mockReturnValue({
    risks: [
      {
        product,
        previousPrice: 100,
        previousDate: '2026-01-01',
        reason: 'Цена снизилась',
      },
    ],
    uncomparedCount: 0,
  })

  mockWriteExcel.mockReturnValue(new Uint8Array())
  const errorSpy = jest
    .spyOn(console, 'error')
    .mockImplementation(() => undefined)
  const container = document.createElement('div')
  const root = createRoot(container)
  await act(async () => {
    root.render(
      <UserConfigContext.Provider value={{ excelFileId: 'file' }}>
        <ActionButtonsGroup
          selectedCategories={['/category']}
          onChangeDbData={jest.fn()}
        />
      </UserConfigContext.Provider>,
    )
  })
  const item = Array.from(
    container.querySelectorAll('[data-dropdown] > div'),
  ).find((element) => element.textContent.includes('Выгрузить в Google Drive'))
  await act(async () => item.click())
  const checkbox = container.querySelector('input[type="checkbox"]')
  expect(checkbox).not.toBeNull()
  await act(async () => checkbox.click())
  product = { ...product, price: '1' }
  const upload = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent.includes('Повторно проверить и загрузить'),
  )
  await act(async () => upload.click())

  expect(mockUpdateFileInDrive).not.toHaveBeenCalled()
  expect(mockMessageError).toHaveBeenCalledWith(
    expect.stringContaining('Данные или настройки изменились'),
  )
  await act(async () => root.unmount())
  errorSpy.mockRestore()
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

test('rejects confirmation if category mappings change after review', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const product = { id: '1', title: 'Товар', article: 'A', price: '10' }
  mockFindAllByCategoryPath.mockResolvedValue([product])
  mockGetExcelColumns.mockResolvedValue([])
  mockGetCategoryMappings
    .mockReturnValueOnce([{ path: '/category', value: 'first' }])
    .mockReturnValue([{ path: '/category', value: 'changed' }])
  mockCreateProductsExcelFile.mockReturnValue({})
  mockLoadExportPriceBaseline.mockResolvedValue(null)
  mockValidateExport.mockReturnValue({
    risks: [
      {
        product,
        previousPrice: 100,
        previousDate: '2026-01-01',
        reason: 'Цена снизилась',
      },
    ],
    uncomparedCount: 0,
  })
  mockWriteExcel.mockReturnValue(new Uint8Array())
  const errorSpy = jest
    .spyOn(console, 'error')
    .mockImplementation(() => undefined)
  const container = document.createElement('div')
  const root = createRoot(container)
  await act(async () => {
    root.render(
      <UserConfigContext.Provider value={{ excelFileId: 'file' }}>
        <ActionButtonsGroup
          selectedCategories={['/category']}
          onChangeDbData={jest.fn()}
        />
      </UserConfigContext.Provider>,
    )
  })
  const item = Array.from(
    container.querySelectorAll('[data-dropdown] > div'),
  ).find((element) => element.textContent.includes('Выгрузить в Google Drive'))
  await act(async () => item.click())
  await act(async () =>
    container.querySelector('input[type="checkbox"]').click(),
  )
  const upload = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent.includes('Повторно проверить и загрузить'),
  )
  await act(async () => upload.click())
  expect(mockUpdateFileInDrive).not.toHaveBeenCalled()
  expect(mockMessageError).toHaveBeenCalledWith(
    expect.stringContaining('Данные или настройки изменились'),
  )
  await act(async () => root.unmount())
  errorSpy.mockRestore()
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

test('uploads the reviewed workbook only after the risk is confirmed', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const product = { id: '1', title: 'Товар', article: 'A', price: '10' }
  const workbook = {}
  mockFindAllByCategoryPath.mockResolvedValue([product])
  mockGetExcelColumns.mockResolvedValue([])
  mockCreateProductsExcelFile.mockReturnValue(workbook)
  mockLoadExportPriceBaseline.mockResolvedValue(null)
  mockValidateExport.mockReturnValue({
    risks: [
      {
        product,
        previousPrice: 100,
        previousDate: '2026-01-01',
        reason: 'Цена снизилась',
      },
    ],
    uncomparedCount: 0,
  })
  mockWriteExcel.mockReturnValue(new Uint8Array([1, 2, 3]))
  mockUpdateFileInDrive.mockResolvedValue()
  mockCreateBackupFile.mockResolvedValue('{}')
  mockUploadFileToDrive.mockResolvedValue()
  const container = document.createElement('div')
  const root = createRoot(container)
  await act(async () => {
    root.render(
      <UserConfigContext.Provider
        value={{ excelFileId: 'file', googleBackupFolderId: 'backup' }}
      >
        <ActionButtonsGroup
          selectedCategories={['/category']}
          onChangeDbData={jest.fn()}
        />
      </UserConfigContext.Provider>,
    )
  })
  const item = Array.from(
    container.querySelectorAll('[data-dropdown] > div'),
  ).find((element) => element.textContent.includes('Выгрузить в Google Drive'))
  await act(async () => item.click())
  const upload = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent.includes('Повторно проверить и загрузить'),
  )
  expect(upload.disabled).toBe(true)
  await act(async () =>
    container.querySelector('input[type="checkbox"]').click(),
  )
  expect(upload.disabled).toBe(false)
  await act(async () => upload.click())
  expect(mockCreateProductsExcelFile).toHaveBeenCalledTimes(1)
  expect(mockWriteExcel).toHaveBeenCalledWith(workbook, expect.any(Object))
  expect(mockUpdateFileInDrive).toHaveBeenCalledWith(
    'file',
    expect.any(Blob),
    expect.any(String),
  )
  await act(async () => root.unmount())
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

test.each([false, true])(
  'warns about uncompared products and allows upload when backup failure is %s',
  async (backupFails) => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    const product = { id: '1', title: 'Товар', article: 'A', price: '10' }
    mockFindAllByCategoryPath.mockResolvedValue([product])
    mockGetExcelColumns.mockResolvedValue([])
    mockCreateProductsExcelFile.mockReturnValue({})
    if (backupFails) {
      mockLoadExportPriceBaseline.mockRejectedValue(new Error('Ошибка Drive'))
    } else {
      mockLoadExportPriceBaseline.mockResolvedValue(null)
    }
    mockValidateExport.mockReturnValue({ risks: [], uncomparedCount: 1 })
    mockWriteExcel.mockReturnValue(new Uint8Array())
    mockUpdateFileInDrive.mockResolvedValue()
    mockCreateBackupFile.mockResolvedValue('{}')
    mockUploadFileToDrive.mockResolvedValue()
    const errorSpy = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined)
    const container = document.createElement('div')
    const root = createRoot(container)
    await act(async () => {
      root.render(
        <UserConfigContext.Provider
          value={{ excelFileId: 'file', googleBackupFolderId: 'backup' }}
        >
          <ActionButtonsGroup
            selectedCategories={['/category']}
            onChangeDbData={jest.fn()}
          />
        </UserConfigContext.Provider>,
      )
    })
    const item = Array.from(
      container.querySelectorAll('[data-dropdown] > div'),
    ).find((element) =>
      element.textContent.includes('Выгрузить в Google Drive'),
    )
    await act(async () => item.click())
    expect(container.textContent).toContain('Не удалось сравнить цены для 1')
    if (backupFails) {
      expect(container.textContent).toContain('Не удалось прочитать историю')
    }
    expect(mockUpdateFileInDrive).not.toHaveBeenCalled()
    const upload = Array.from(container.querySelectorAll('button')).find(
      (button) => button.textContent.includes('Повторно проверить и загрузить'),
    )
    expect(upload.disabled).toBe(false)
    await act(async () => upload.click())
    expect(mockUpdateFileInDrive).toHaveBeenCalled()
    await act(async () => root.unmount())
    errorSpy.mockRestore()
    delete globalThis.IS_REACT_ACT_ENVIRONMENT
  },
)

test('saves categories only after the catalog request completes', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.createElement('div')
  const root = createRoot(container)
  const categories = [{ id: 'category-a' }]
  mockGetCategoriesFromPage.mockResolvedValue(categories)
  mockAddCategories.mockResolvedValue()
  const onChangeDbData = jest.fn()

  await act(async () => {
    root.render(
      <ActionButtonsGroup
        selectedCategories={[]}
        onChangeDbData={onChangeDbData}
      />,
    )
  })

  const loadButton = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent.includes('Обновить список категорий с 7.62'),
  )
  await act(async () => loadButton.click())

  expect(mockGetCategoriesFromPage).toHaveBeenCalledWith(
    expect.any(AbortSignal),
  )
  expect(mockAddCategories).toHaveBeenCalledWith(categories)
  expect(onChangeDbData).toHaveBeenCalledTimes(1)

  await act(async () => root.unmount())
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

test('cancels the catalog request without saving categories', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.createElement('div')
  const root = createRoot(container)
  mockGetCategoriesFromPage.mockImplementation(
    (signal) =>
      new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => {
          const error = new Error('aborted')
          error.name = 'AbortError'
          reject(error)
        })
      }),
  )

  await act(async () => {
    root.render(
      <ActionButtonsGroup selectedCategories={[]} onChangeDbData={jest.fn()} />,
    )
  })

  const loadButton = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent.includes('Обновить список категорий с 7.62'),
  )
  await act(async () => {
    loadButton.click()
    await Promise.resolve()
  })
  const cancelButton = container.querySelector('[data-cancel-download]')
  expect(cancelButton).toBeDefined()

  await act(async () => {
    cancelButton.click()
    await Promise.resolve()
  })
  expect(mockAddCategories).not.toHaveBeenCalled()

  await act(async () => root.unmount())
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

test('uses the saved backup folder and reports a restore failure', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  localStorage.setItem(
    'user-config',
    JSON.stringify({ googleBackupFolderId: 'new-folder' }),
  )
  mockGetLastModifiedFileInFolder.mockResolvedValue('backup-file')
  mockGetDriveFileById.mockResolvedValue({ categories: [], products: [] })
  mockRestoreFromBackup.mockRejectedValue(new Error('restore failed'))
  const container = document.createElement('div')
  const root = createRoot(container)

  await act(async () => {
    root.render(
      <ActionButtonsGroup selectedCategories={[]} onChangeDbData={jest.fn()} />,
    )
  })
  const button = Array.from(container.querySelectorAll('button')).find((item) =>
    item.textContent.includes('Восстановить из backup'),
  )
  await act(async () => button.click())

  expect(mockGetLastModifiedFileInFolder).toHaveBeenCalledWith('new-folder')
  expect(mockRestoreFromBackup).toHaveBeenCalledWith({
    categories: [],
    products: [],
  })
  expect(mockMessageOpen).toHaveBeenLastCalledWith({
    key: 'backup_restore',
    type: 'error',
    content: 'Ошибка при получении резервного файла',
  })

  await act(async () => root.unmount())
  localStorage.removeItem('user-config')
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

test.each([
  ['Экспортировать в Excel файл', 'local'],
  ['Выгрузить в Google Drive', 'drive'],
])('uses saved columns for %s', async (label, destination) => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const db = { id: 'database' }
  const userConfig = {
    excelFileId: 'file',
    excelFileName: 'products',
    googleBackupFolderId: 'folder',
  }
  const product = { id: '1', article: 'A', price: '10' }
  const columns = [{ name: 'Код', field: 'id', width: 4 }]
  const workbook = { sheets: [] }
  mockFindAllByCategoryPath.mockResolvedValue([
    product,
    { ...product, id: 'deleted', deleted: true },
  ])
  mockGetExcelColumns.mockResolvedValue(columns)
  mockCreateProductsExcelFile.mockReturnValue(workbook)
  mockWriteExcel.mockReturnValue(new Uint8Array())
  mockValidateExport.mockReturnValue({ risks: [], uncomparedCount: 0 })
  mockLoadExportPriceBaseline.mockResolvedValue(null)
  mockCreateBackupFile.mockResolvedValue(
    '{"products":[],"categories":[],"excel":[]}',
  )
  mockUpdateFileInDrive.mockResolvedValue()
  mockUploadFileToDrive.mockResolvedValue()
  const container = document.createElement('div')
  const root = createRoot(container)

  await act(async () => {
    root.render(
      <IndexedDbContext.Provider value={db}>
        <UserConfigContext.Provider value={userConfig}>
          <ActionButtonsGroup
            selectedCategories={['/category']}
            onChangeDbData={jest.fn()}
          />
        </UserConfigContext.Provider>
      </IndexedDbContext.Provider>,
    )
  })
  const item = Array.from(
    container.querySelectorAll('[data-dropdown] > div'),
  ).find((element) => element.textContent.includes(label))
  expect(item).toBeDefined()
  await act(async () => item.click())

  expect(mockGetExcelColumns).toHaveBeenCalledWith(db)
  expect(mockCreateProductsExcelFile).toHaveBeenCalledWith(
    [product],
    userConfig,
    columns,
    [{ path: '/category', value: 'custom-category' }],
  )
  if (destination === 'local') {
    expect(mockWriteExcelFile).toHaveBeenCalledWith(
      workbook,
      'products.xlsx',
      expect.any(Object),
    )
  } else {
    expect(mockWriteExcel).toHaveBeenCalledWith(workbook, expect.any(Object))
    expect(mockUpdateFileInDrive).toHaveBeenCalled()
    expect(mockUploadFileToDrive).toHaveBeenCalled()
    expect(mockInvalidateBackupList).toHaveBeenCalledWith('folder')
    expect(mockUploadFileToDrive.mock.invocationCallOrder[0]).toBeLessThan(
      mockInvalidateBackupList.mock.invocationCallOrder[0],
    )
  }
  await act(async () => root.unmount())
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})
