/* eslint-env jest */
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { TestRouter, useNavigate } from 'react-router'
import { CategoryBrowser } from './CategoryBrowser'

const mockGetAllCategories = jest.fn()
const mockGetAllProducts = jest.fn()

jest.mock(
  'react-router',
  () => {
    const React = jest.requireActual('react')
    const RouterContext = React.createContext(null)
    return {
      TestRouter: ({ initialPath, children }) => {
        const [pathname, navigate] = React.useState(initialPath)
        return React.createElement(
          RouterContext.Provider,
          { value: { pathname, navigate } },
          children,
        )
      },
      useLocation: () => ({
        pathname: React.useContext(RouterContext).pathname,
      }),
      useNavigate: () => React.useContext(RouterContext).navigate,
    }
  },
  { virtual: true },
)
jest.mock('../hooks/db/useCategoryDBStore', () => ({
  useCategoryDBStore: () => ({ getAllCategories: mockGetAllCategories }),
}))
jest.mock('../hooks/db/useProductDBStore', () => ({
  useProductDBStore: () => ({ getAllProducts: mockGetAllProducts }),
}))
jest.mock('../providers/IndexedDbProvider', () => ({
  IndexedDbContext: jest.requireActual('react').createContext(null),
}))
jest.mock('./ProductsTable', () => ({
  ProductsTable: () => {
    const React = jest.requireActual('react')
    const { useLocation } = jest.requireMock('react-router')
    return React.createElement(
      'div',
      null,
      `Products: ${useLocation().pathname}`,
    )
  },
}))
jest.mock('antd', () => {
  const React = jest.requireActual('react')
  const Container = ({ children }) => React.createElement('div', null, children)
  const Card = ({ children, onClick }) =>
    React.createElement('button', { onClick }, children)
  const Meta = ({ title, description }) =>
    React.createElement('span', null, title, description)
  Card.Meta = Meta
  return {
    Card,
    Empty: ({ description }) => React.createElement('div', null, description),
    Flex: Container,
    Image: () => null,
    Spin: () => React.createElement('div', null, 'Loading'),
    Typography: { Title: Container, Text: Container },
  }
})

const categories = [
  {
    id: 'airsoft',
    path: '/category/airsoft',
    title: 'Страйкбол',
    subCategories: [
      {
        id: 'grenades',
        path: '/category/airsoft/grenades',
        title: 'Гранаты',
        subCategories: [],
      },
      {
        id: 'pirotyekhnika',
        path: '/category/airsoft/pirotyekhnika',
        title: 'Пиротехника',
        subCategories: [],
      },
    ],
  },
  {
    id: 'standalone',
    path: '/category/standalone',
    title: 'Отдельная категория',
    subCategories: [],
  },
]

const MissingCategoryButton = () => {
  const navigate = useNavigate()
  return (
    <button onClick={() => navigate('/category/airsoft/missing')}>
      Missing
    </button>
  )
}

let container
let root

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  mockGetAllCategories.mockResolvedValue(categories)
  mockGetAllProducts.mockResolvedValue([])
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

const renderAt = async (path) => {
  await act(async () => {
    root.render(
      <TestRouter initialPath={path}>
        <MissingCategoryButton />
        <CategoryBrowser />
      </TestRouter>,
    )
  })
}

test.each([
  '/category/airsoft/grenades',
  '/category/airsoft/pirotyekhnika',
  '/category/standalone',
])('opens the product table for the leaf category %s', async (path) => {
  await renderAt(path)
  expect(container.textContent).toContain(`Products: ${path}`)
})

test('opens a leaf from its parent and clears stale results for an unknown category', async () => {
  await renderAt('/category/airsoft')
  expect(container.textContent).toContain('Страйкбол')
  expect(container.textContent).toContain('Гранаты')
  expect(container.textContent).toContain('Пиротехника')

  await act(async () => {
    container
      .querySelectorAll('button')[1]
      .dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
  expect(container.textContent).toContain(
    'Products: /category/airsoft/grenades',
  )

  await act(async () => {
    container
      .querySelector('button')
      .dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0 }))
  })
  expect(container.textContent).toContain('Категория не найдена')
  expect(container.textContent).not.toContain('Products:')
})
