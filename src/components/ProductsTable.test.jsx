/* eslint-env jest */
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { ProductsTable } from './ProductsTable'

const mockGetAllProducts = jest.fn()
const mockFindAllByCategoryPath = jest.fn()
const mockFindAllBySearchTerm = jest.fn()
const mockAddProduct = jest.fn()
const mockValidateRequiredFields = jest.fn()
let mockPathname = '/products/invalid'
let mockSearch = ''

jest.mock('react-router', () => ({
  useLocation: () => ({ pathname: mockPathname }),
}))
jest.mock(
  'react-router-dom',
  () => ({
    useSearchParams: () => [new URLSearchParams(mockSearch)],
  }),
  { virtual: true },
)
jest.mock('antd', () => {
  const React = jest.requireActual('react')
  const Container = ({ children }) => React.createElement('div', null, children)
  return {
    Alert: ({ message, description }) =>
      React.createElement('div', { role: 'alert' }, message, description),
    Button: Container,
    Flex: Container,
    message: { useMessage: () => [{}, null] },
    Modal: ({ open, title, children, onCancel, onOk, okText, cancelText }) =>
      open
        ? React.createElement(
            'div',
            { role: 'dialog', 'aria-label': title },
            children,
            React.createElement(
              'button',
              { onClick: onCancel },
              cancelText || 'Закрыть',
            ),
            onOk && React.createElement('button', { onClick: onOk }, okText),
          )
        : null,
    Table: ({ dataSource, scroll, columns }) =>
      React.createElement(
        'div',
        { 'data-table': true, 'data-scroll-y': scroll?.y },
        dataSource.map((product) =>
          React.createElement(
            'div',
            { key: product.id },
            product.title,
            columns
              .filter((column) => column.dataIndex === 'deletedAt')
              .map((column) =>
                React.createElement(
                  'span',
                  { key: 'deletedAt', 'data-deleted-date': true },
                  column.render(product.deletedAt, product, 0),
                ),
              ),
            React.createElement(
              'button',
              { onClick: columns[0].onView(product) },
              'Открыть товар',
            ),
            React.createElement(
              'button',
              { onClick: () => columns[0].onHistory(product) },
              `История ${product.title}`,
            ),
          ),
        ),
      ),
    Tabs: ({ items }) =>
      React.createElement(
        'div',
        null,
        items.map(({ key, children }) =>
          React.createElement('div', { key }, children),
        ),
      ),
  }
})
jest.mock('../hooks/db/useProductDBStore', () => ({
  useProductDBStore: () => ({
    getAllProducts: mockGetAllProducts,
    findAllByCategoryPath: mockFindAllByCategoryPath,
    findAllBySearchTerm: mockFindAllBySearchTerm,
    addProduct: mockAddProduct,
  }),
}))
jest.mock('../hooks/useProductTableColumns', () => ({
  useProductTableColumns: ({ onView, onHistory }) => [{ onView, onHistory }],
}))
jest.mock('../providers/IndexedDbProvider', () => ({
  IndexedDbContext: jest.requireActual('react').createContext(null),
}))
jest.mock('./Breadcrumbs/BreadcrumbsWrapper', () => ({
  BreadcrumbsWrapper: () => null,
}))
jest.mock('./PriceHistoryModal', () => ({
  PriceHistoryModal: ({ product, onClose }) => (
    <div role="dialog" aria-label={`История цен: ${product.title}`}>
      <button onClick={onClose}>Закрыть историю</button>
    </div>
  ),
}))
jest.mock('./ProductCard', () => {
  const React = jest.requireActual('react')
  const MockProductCard = React.forwardRef((_props, ref) => {
    React.useImperativeHandle(ref, () => ({
      validateRequiredFields: mockValidateRequiredFields,
    }))
    return React.createElement('div', null, 'Форма товара')
  })
  MockProductCard.displayName = 'MockProductCard'
  return { ProductCard: MockProductCard }
})

let container
let root

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  mockPathname = '/products/invalid'
  mockSearch = ''
  mockGetAllProducts.mockResolvedValue([])
  mockFindAllByCategoryPath.mockResolvedValue([])
  mockFindAllBySearchTerm.mockResolvedValue([])
  mockValidateRequiredFields.mockReturnValue([])
  container = document.createElement('div')
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

test('shows the banner above invalid products and clarifies price-only errors', async () => {
  mockGetAllProducts.mockResolvedValue([
    { id: '1', title: 'Без артикула', article: '', price: '10' },
    { id: '2', title: 'Без цены', article: 'A', price: '' },
    { id: '3', title: 'Корректный', article: 'B', price: '20' },
  ])
  await act(async () => root.render(<ProductsTable />))

  const alert = container.querySelector('[role="alert"]')
  expect(alert.textContent).toContain(
    'Здесь выведены записи, в которых отсутствует артикул. Заполните артикулы товаров, чтобы продолжить работу',
  )
  expect(alert.textContent).toContain('Также здесь показаны записи без цены.')
  expect(
    alert.compareDocumentPosition(container.querySelector('[data-table]')),
  ).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  expect(container.querySelector('[data-table]').dataset.scrollY).toBe('335')
  expect(container.textContent).toContain('Без артикула')
  expect(container.textContent).toContain('Без цены')
  expect(container.textContent).not.toContain('Корректный')
})

test('does not mention price-only errors when all records lack an article', async () => {
  mockGetAllProducts.mockResolvedValue([
    { id: '1', title: 'Без артикула', article: ' ', price: '' },
  ])
  await act(async () => root.render(<ProductsTable />))

  expect(container.querySelector('[role="alert"]').textContent).not.toContain(
    'Также здесь показаны записи без цены.',
  )
})

test('does not show the banner in a category table', async () => {
  mockPathname = '/category/example'
  await act(async () => root.render(<ProductsTable />))

  expect(container.querySelector('[role="alert"]')).toBeNull()
})

test('searches all fields even with an old article-only URL parameter', async () => {
  mockPathname = '/'
  mockSearch = 'search=prive&searchByArticle=true'
  mockFindAllBySearchTerm.mockResolvedValue([{ id: '1', title: 'Привод' }])
  await act(async () => root.render(<ProductsTable />))

  expect(mockFindAllBySearchTerm).toHaveBeenCalledWith('prive')
  expect(container.textContent).toContain('Привод')
})

test('refreshes invalid products when the category filter changes', async () => {
  mockGetAllProducts.mockResolvedValue([
    { id: '1', title: 'Первая', path: '/first', article: '', price: '10' },
    { id: '2', title: 'Вторая', path: '/second', article: '', price: '10' },
  ])
  mockSearch = 'categories=%2Ffirst'
  await act(async () => root.render(<ProductsTable />))
  expect(container.textContent).toContain('Первая')
  expect(container.textContent).not.toContain('Вторая')

  mockSearch = 'categories=%2Fsecond'
  await act(async () => root.render(<ProductsTable />))
  expect(container.textContent).not.toContain('Первая')
  expect(container.textContent).toContain('Вторая')
})

test('allows correcting missing fields or closing without saving', async () => {
  mockGetAllProducts.mockResolvedValue([
    { id: '1', title: 'Товар', article: '', price: '10' },
  ])
  mockValidateRequiredFields.mockReturnValue(['Артикул'])
  await act(async () => root.render(<ProductsTable />))

  const clickButton = async (label) => {
    const button = Array.from(container.querySelectorAll('button')).find(
      (item) => item.textContent === label,
    )
    expect(button).toBeDefined()
    await act(async () => button.click())
  }
  await clickButton('Открыть товар')
  await clickButton('Закрыть')
  const warning = container.querySelector(
    '[aria-label="Не заполнены обязательные поля"]',
  )
  expect(warning.textContent).toContain('Артикул')
  expect(warning.textContent).toContain('изменения не будут сохранены')
  await clickButton('Исправить')
  expect(
    container.querySelector('[aria-label="Не заполнены обязательные поля"]'),
  ).toBeNull()
  expect(container.querySelector('[aria-label="Товар"]')).not.toBeNull()

  mockValidateRequiredFields.mockReturnValue([])
  await clickButton('Закрыть')
  expect(container.querySelector('[aria-label="Товар"]')).toBeNull()
  expect(
    container.querySelector('[aria-label="Не заполнены обязательные поля"]'),
  ).toBeNull()

  mockValidateRequiredFields.mockReturnValue(['Артикул'])
  await clickButton('Открыть товар')
  await clickButton('Закрыть')
  await clickButton('Всё равно закрыть')
  expect(container.querySelector('[aria-label="Товар"]')).toBeNull()
  expect(
    container.querySelector('[aria-label="Не заполнены обязательные поля"]'),
  ).toBeNull()
  expect(mockAddProduct).not.toHaveBeenCalled()
})

test('closes a valid product without a warning', async () => {
  mockGetAllProducts.mockResolvedValue([
    { id: '1', title: 'Товар', article: '', price: '10' },
  ])
  await act(async () => root.render(<ProductsTable />))
  const openButton = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent === 'Открыть товар',
  )
  await act(async () => openButton.click())
  const closeButton = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent === 'Закрыть',
  )
  await act(async () => closeButton.click())
  expect(container.querySelector('[aria-label="Товар"]')).toBeNull()
  expect(
    container.querySelector('[aria-label="Не заполнены обязательные поля"]'),
  ).toBeNull()
})

test('opens and closes price history for active and deleted products', async () => {
  mockPathname = '/category/example'
  mockFindAllByCategoryPath.mockResolvedValue([
    { id: '1', title: 'Активный' },
    { id: '2', title: 'Удалённый', deleted: true },
  ])
  await act(async () => root.render(<ProductsTable />))

  for (const title of ['Активный', 'Удалённый']) {
    const button = Array.from(container.querySelectorAll('button')).find(
      (item) => item.textContent === `История ${title}`,
    )
    await act(async () => button.click())
    expect(
      container.querySelector(`[aria-label="История цен: ${title}"]`),
    ).not.toBeNull()
    const close = Array.from(container.querySelectorAll('button')).find(
      (item) => item.textContent === 'Закрыть историю',
    )
    await act(async () => close.click())
    expect(
      container.querySelector(`[aria-label="История цен: ${title}"]`),
    ).toBeNull()
  }
})

test('shows deletion dates only in the deleted products table', async () => {
  mockPathname = '/category/example'
  mockFindAllByCategoryPath.mockResolvedValue([
    { id: '1', title: 'Активный' },
    {
      id: '2',
      title: 'Удалённый',
      deleted: true,
      deletedAt: '2025-01-02T12:00:00',
    },
    { id: '3', title: 'Старая запись', deleted: true },
  ])
  await act(async () => root.render(<ProductsTable />))

  const [activeTable, deletedTable] = container.querySelectorAll('[data-table]')
  expect(activeTable.querySelector('[data-deleted-date]')).toBeNull()
  expect(
    Array.from(deletedTable.querySelectorAll('[data-deleted-date]')).map(
      (item) => item.textContent,
    ),
  ).toEqual(['02.01.2025', '—'])
})
