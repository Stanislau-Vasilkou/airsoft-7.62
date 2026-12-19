/* eslint-env jest */
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { ProductsTable } from './ProductsTable'

const mockGetAllProducts = jest.fn()
const mockFindAllByCategoryPath = jest.fn()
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
    Modal: () => null,
    Table: ({ dataSource, scroll }) =>
      React.createElement(
        'div',
        { 'data-table': true, 'data-scroll-y': scroll?.y },
        dataSource.map(({ id, title }) =>
          React.createElement('div', { key: id }, title),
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
  }),
}))
jest.mock('../hooks/useProductTableColumns', () => ({
  useProductTableColumns: () => [],
}))
jest.mock('../providers/IndexedDbProvider', () => ({
  IndexedDbContext: jest.requireActual('react').createContext(null),
}))
jest.mock('./Breadcrumbs/BreadcrumbsWrapper', () => ({
  BreadcrumbsWrapper: () => null,
}))
jest.mock('./ProductCard', () => ({ ProductCard: () => null }))

let container
let root

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  mockPathname = '/products/invalid'
  mockSearch = ''
  mockGetAllProducts.mockResolvedValue([])
  mockFindAllByCategoryPath.mockResolvedValue([])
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
